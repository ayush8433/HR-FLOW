const Payroll = require('../models/Payroll');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const PayrollService = require('../services/payrollService');
const moment = require('moment');

const createPayroll = async (req, res) => {
  try {
    const {
      employee,
      payPeriod,
      earnings,
      deductions,
      payment,
      notes
    } = req.body;

    // Check if payroll already exists for this period
    const existingPayroll = await Payroll.findOne({
      employee,
      'payPeriod.startDate': payPeriod.startDate,
      'payPeriod.endDate': payPeriod.endDate
    });

    if (existingPayroll) {
      return res.status(400).json({ message: 'Payroll already exists for this period' });
    }

    // Get employee details
    const employeeData = await User.findById(employee);
    if (!employeeData) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Get attendance data for the period
    const attendanceData = await Attendance.find({
      employee,
      date: { $gte: payPeriod.startDate, $lte: payPeriod.endDate }
    });

    // Calculate attendance summary
    const workingDays = moment(payPeriod.endDate).diff(moment(payPeriod.startDate), 'days') + 1;
    const presentDays = attendanceData.filter(a => a.status === 'present').length;
    const absentDays = attendanceData.filter(a => a.status === 'absent').length;
    const lateDays = attendanceData.filter(a => a.status === 'late').length;
    const overtimeHours = attendanceData.reduce((sum, a) => sum + (a.overtimeHours || 0), 0);

    const payroll = new Payroll({
      employee,
      payPeriod,
      earnings: {
        basicSalary: earnings?.basicSalary || employeeData.employment.salary,
        overtime: earnings?.overtime || (overtimeHours * (employeeData.employment.salary / 160) * 1.5), // 1.5x overtime rate
        bonuses: earnings?.bonuses || 0,
        allowances: earnings?.allowances || {
          housing: 0,
          transport: 0,
          medical: 0,
          other: 0
        },
        commissions: earnings?.commissions || 0,
        otherEarnings: earnings?.otherEarnings || 0
      },
      deductions: deductions || {
        tax: 0,
        socialSecurity: 0,
        healthInsurance: 0,
        pension: 0,
        loan: 0,
        advances: 0,
        absences: 0,
        latePenalties: 0,
        otherDeductions: 0
      },
      attendance: {
        workingDays,
        presentDays,
        absentDays,
        lateDays,
        overtimeHours
      },
      payment: payment || {
        method: 'bank-transfer',
        bankAccount: {}
      },
      notes
    });

    // Calculate totals
    payroll.calculateTotals();

    await payroll.save();

    const populatedPayroll = await Payroll.findById(payroll._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approvedBy', 'profile.firstName profile.lastName');

    res.status(201).json({
      message: 'Payroll created successfully',
      payroll: populatedPayroll
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Create payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while creating payroll' });
  }
};

const getPayrolls = async (req, res) => {
  try {
    const { 
      page = 1,
      limit = 10,
      status,
      startDate,
      endDate,
      payPeriodType,
      employeeId
    } = req.query;

    // Build filter
    let filter = {};
    
    if (status) {
      filter.status = status;
    }

    // Build filter for production database
    
    if (employeeId) {
      // If not admin/HR, can only view own payroll
      if (!['admin', 'hr'].includes(req.user.role) && employeeId !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
      filter.employee = employeeId;
    } else {
      // Default to current user's payroll
      if (!['admin', 'hr'].includes(req.user.role)) {
        filter.employee = req.user.id;
      }
    }

    if (status) filter.status = status;
    if (payPeriodType) filter['payPeriod.type'] = payPeriodType;

    if (startDate && endDate) {
      filter['payPeriod.startDate'] = { $gte: moment(startDate).startOf('day').toDate() };
      filter['payPeriod.endDate'] = { $lte: moment(endDate).endOf('day').toDate() };
    }

    const payrolls = await Payroll.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approvedBy', 'profile.firstName profile.lastName')
      .sort({ 'payPeriod.startDate': -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Payroll.countDocuments(filter);

    res.json({
      message: 'Payrolls retrieved successfully',
      payrolls,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get payrolls error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching payrolls' });
  }
};

const getPayrollById = async (req, res) => {
  try {
    const payroll = await Payroll.findById(req.params.id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department')
      .populate('approvedBy', 'profile.firstName profile.lastName');

    if (!payroll) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    // Check permissions
    if (payroll.employee._id.toString() !== req.user.id && !['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({
      message: 'Payroll retrieved successfully',
      payroll
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching payroll' });
  }
};

const updatePayroll = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const payroll = await Payroll.findById(id);
    if (!payroll) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    // Can only update draft or calculated payroll
    if (!['draft', 'calculated'].includes(payroll.status)) {
      return res.status(400).json({ message: 'Cannot update approved or processed payroll' });
    }

    // Update fields
    Object.keys(updates).forEach(key => {
      if (key !== 'status' && key !== 'approvedBy' && key !== 'approvedAt') {
        payroll[key] = updates[key];
      }
    });

    // Recalculate totals if earnings or deductions changed
    if (updates.earnings || updates.deductions) {
      payroll.calculateTotals();
    }

    await payroll.save();

    const populatedPayroll = await Payroll.findById(payroll._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approvedBy', 'profile.firstName profile.lastName');

    res.json({
      message: 'Payroll updated successfully',
      payroll: populatedPayroll
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Update payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while updating payroll' });
  }
};

const approvePayroll = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const payroll = await Payroll.findById(id);
    if (!payroll) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    if (!['draft', 'calculated'].includes(payroll.status)) {
      return res.status(400).json({ message: 'Payroll cannot be approved' });
    }

    payroll.status = 'approved';
    payroll.approvedBy = req.user.id;
    payroll.approvedAt = new Date();
    if (notes) payroll.notes = notes;

    await payroll.save();

    const populatedPayroll = await Payroll.findById(payroll._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approvedBy', 'profile.firstName profile.lastName');

    res.json({
      message: 'Payroll approved successfully',
      payroll: populatedPayroll
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Approve payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while approving payroll' });
  }
};

const processPayroll = async (req, res) => {
  try {
    const { id } = req.params;
    const { paymentDetails } = req.body;

    const payroll = await Payroll.findById(id);
    if (!payroll) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    if (payroll.status !== 'approved') {
      return res.status(400).json({ message: 'Payroll must be approved before processing' });
    }

    payroll.status = 'processed';
    if (paymentDetails) {
      Object.assign(payroll.payment, paymentDetails);
      payroll.payment.paymentDate = new Date();
    }

    await payroll.save();

    const populatedPayroll = await Payroll.findById(payroll._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approvedBy', 'profile.firstName profile.lastName');

    res.json({
      message: 'Payroll processed successfully',
      payroll: populatedPayroll
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Process payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while processing payroll' });
  }
};

const generatePayslip = async (req, res) => {
  try {
    const { id } = req.params;
    const { format = 'json' } = req.query;

    const payroll = await Payroll.findById(id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department employment.position')
      .populate('approvedBy', 'profile.firstName profile.lastName');

    if (!payroll) {
      return res.status(404).json({ message: 'Payroll not found' });
    }

    // Check permissions
    if (payroll.employee._id.toString() !== req.user.id && !['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (format === 'pdf') {
      // Generate PDF payslip (would need PDFKit implementation)
      // For now, return JSON
      res.json({
        message: 'Payslip data retrieved successfully',
        payslip: payroll
      });
    } else {
      res.json({
        message: 'Payslip data retrieved successfully',
        payslip: payroll
      });
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Generate payslip error:', error);
    }
    res.status(500).json({ message: 'Server error while generating payslip' });
  }
};

const getPayrollStats = async (req, res) => {
  try {
    
    // Check if we're using demo database
    const isDemoMode = process.env.MONGODB_URI === 'demo' || !process.env.MONGODB_URI || process.env.NODE_ENV === 'demo';
    
    if (isDemoMode) {
      
      // Return demo stats with consistent structure
      const summary = {
        totalPayrolls: 12,
        totalGrossEarnings: 48000,
        totalNetPay: 42000,
        totalDeductions: 6000,
        byStatus: {
          draft: 2,
          calculated: 3,
          approved: 4,
          processed: 2,
          paid: 1
        }
      };
      
      res.json({
        message: 'Payroll statistics retrieved successfully',
        stats: summary,
        period: { 
          start: moment().startOf('month').toDate(),
          end: moment().endOf('month').toDate()
        }
      });
      return;
    }

    // Original mongoose code for production database
    const { startDate, endDate, department } = req.query;
    
    // Default to current month
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = {
      'payPeriod.startDate': { $gte: start },
      'payPeriod.endDate': { $lte: end }
    };

    // If department is specified, filter by department
    if (department && ['admin', 'hr'].includes(req.user.role)) {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    } else if (!['admin', 'hr'].includes(req.user.role)) {
      // Non-admin/HR can only see their own stats
      matchStage.employee = req.user.id;
    }

    const stats = await Payroll.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalGross: { $sum: '$totals.grossEarnings' },
          totalNet: { $sum: '$totals.netPay' },
          totalDeductions: { $sum: '$totals.totalDeductions' }
        }
      }
    ]);

    const summary = {
      totalPayrolls: 0,
      totalGrossEarnings: 0,
      totalNetPay: 0,
      totalDeductions: 0,
      byStatus: {
        draft: 0,
        calculated: 0,
        approved: 0,
        processed: 0,
        paid: 0
      }
    };

    stats.forEach(stat => {
      if (summary.byStatus[stat._id] !== undefined) {
        summary.byStatus[stat._id] = stat.count;
        summary.totalPayrolls += stat.count;
      }
      summary.totalGrossEarnings += stat.totalGross || 0;
      summary.totalNetPay += stat.totalNet || 0;
      summary.totalDeductions += stat.totalDeductions || 0;
    });

    res.json({
      message: 'Payroll statistics retrieved successfully',
      stats: summary,
      period: { start, end }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get payroll stats error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching payroll statistics' });
  }
};

// Generate payroll based on attendance data
const generateAttendanceBasedPayroll = async (req, res) => {
  try {
    const { startDate, endDate, employeeId } = req.body;

    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const result = await PayrollService.generatePayrollForPeriod(startDate, endDate, employeeId);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Generate attendance-based payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while generating payroll' });
  }
};

// Generate monthly payroll for all employees
const generateMonthlyPayroll = async (req, res) => {
  try {
    const { year, month } = req.body;

    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const currentYear = year || moment().year();
    const currentMonth = month || moment().month() + 1;

    const result = await PayrollService.generateMonthlyPayroll(currentYear, currentMonth);

    if (result.success) {
      res.status(201).json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Generate monthly payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while generating monthly payroll' });
  }
};

// Recalculate payroll based on updated attendance
const recalculatePayroll = async (req, res) => {
  try {
    const { id } = req.params;

    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const result = await PayrollService.recalculatePayroll(id);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Recalculate payroll error:', error);
    }
    res.status(500).json({ message: 'Server error while recalculating payroll' });
  }
};

// Get payroll summary for a period
const getPayrollSummary = async (req, res) => {
  try {
    const { startDate, endDate, department } = req.query;

    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    const result = await PayrollService.getPayrollSummary(start, end, department);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get payroll summary error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching payroll summary' });
  }
};

// Process bulk payments
const processBulkPayments = async (req, res) => {
  try {
    const { payrollIds } = req.body;

    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (!payrollIds || !Array.isArray(payrollIds)) {
      return res.status(400).json({ message: 'Payroll IDs array is required' });
    }

    const result = await PayrollService.processPayments(payrollIds);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Process bulk payments error:', error);
    }
    res.status(500).json({ message: 'Server error while processing payments' });
  }
};

// Generate payslip with enhanced data
const generateEnhancedPayslip = async (req, res) => {
  try {
    const { id } = req.params;
    const { format = 'json' } = req.query;

    const result = await PayrollService.generatePayslipPDF(id);

    if (result.success) {
      if (format === 'pdf') {
        // Here you would generate and return PDF
        res.json({
          message: 'Payslip data retrieved successfully',
          payslip: result.payslipData
        });
      } else {
        res.json(result);
      }
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Generate enhanced payslip error:', error);
    }
    res.status(500).json({ message: 'Server error while generating payslip' });
  }
};

module.exports = {
  createPayroll,
  getPayrolls,
  getPayrollById,
  updatePayroll,
  approvePayroll,
  processPayroll,
  generatePayslip,
  getPayrollStats,
  generateAttendanceBasedPayroll,
  generateMonthlyPayroll,
  recalculatePayroll,
  getPayrollSummary,
  processBulkPayments,
  generateEnhancedPayslip
};
