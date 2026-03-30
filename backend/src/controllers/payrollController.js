const Payroll = require('../models/Payroll');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const PayrollService = require('../services/payrollService');
const moment = require('moment');
require('dotenv').config(); // Ensure environment variables are loaded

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
    console.error('Get payroll stats error:', error);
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

// Trigger end-of-month payroll generation with enhanced features
const triggerEndOfMonthPayroll = async (req, res) => {
  try {
    const { year, month, autoApprove = false, regenerateExisting = false } = req.body;

    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Enhanced validation
    const currentYear = year || moment().year();
    const currentMonth = month || moment().month() + 1;
    
    // Validate year and month
    if (!currentYear || currentYear < 2020 || currentYear > 2030) {
      return res.status(400).json({ 
        message: 'Invalid year specified',
        details: 'Year must be between 2020 and 2030'
      });
    }
    
    if (!currentMonth || currentMonth < 1 || currentMonth > 12) {
      return res.status(400).json({ 
        message: 'Invalid month specified',
        details: 'Month must be between 1 and 12'
      });
    }

    console.log(`Starting payroll generation for ${currentYear}-${currentMonth} by user ${req.user.id}`);

    const result = await PayrollService.generateEndOfMonthPayroll(
      currentYear, 
      currentMonth, 
      autoApprove, 
      { regenerateExisting }
    );

    if (result.success) {
      res.status(201).json({
        ...result,
        metadata: {
          ...result.metadata,
          triggeredBy: req.user.id,
          triggeredAt: new Date(),
          requestParameters: {
            year: currentYear,
            month: currentMonth,
            autoApprove,
            regenerateExisting
          }
        }
      });
    } else {
      res.status(400).json({
        ...result,
        metadata: {
          triggeredBy: req.user.id,
          triggeredAt: new Date(),
          requestParameters: {
            year: currentYear,
            month: currentMonth,
            autoApprove,
            regenerateExisting
          }
        }
      });
    }
  } catch (error) {
    console.error('Trigger end-of-month payroll error:', error);
    res.status(500).json({ 
      message: 'Server error while triggering end-of-month payroll',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      timestamp: new Date(),
      requestId: req.id
    });
  }
};

// Calculate working days for a period
const calculateWorkingDays = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Start date and end date are required' });
    }

    const result = await PayrollService.calculateWorkingDays(startDate, endDate);

    if (result.success) {
      res.json(result);
    } else {
      res.status(400).json(result);
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Calculate working days error:', error);
    }
    res.status(500).json({ message: 'Server error while calculating working days' });
  }
};

// Get payroll configuration
const getPayrollConfiguration = async (req, res) => {
  try {
    console.log('🔧 [DEBUG] getPayrollConfiguration called by user:', req.user?.email, 'role:', req.user?.role);
    
    console.log('🔧 [DEBUG] Calling PayrollService.getPayrollConfiguration');
    const result = await PayrollService.getPayrollConfiguration();

    if (result.success) {
      console.log('🔧 [DEBUG] PayrollService returned success');
      res.json({
        ...result,
        metadata: {
          requestedBy: req.user?.id || 'anonymous',
          requestedAt: new Date()
        }
      });
    } else {
      console.log('🔧 [DEBUG] PayrollService returned failure:', result);
      res.status(400).json({
        ...result,
        metadata: {
          requestedBy: req.user?.id || 'anonymous',
          requestedAt: new Date()
        }
      });
    }
  } catch (error) {
    console.error('🔥 [ERROR] Get payroll configuration error:', error);
    console.error('🔥 [ERROR] Stack trace:', error.stack);
    // Return default configuration as fallback instead of 500 error
    console.log('🔧 [DEBUG] Returning fallback configuration due to error');
    res.json({
      success: true,
      configuration: {
        sundayExclusion: {
          enabled: true,
          description: 'Exclude Sundays from working day calculations'
        },
        workingDayRules: {
          excludeWeekends: false,
          excludeHolidays: true,
          customWorkingDays: [
            { day: 0, isWorkingDay: false }, // Sunday
            { day: 1, isWorkingDay: true },  // Monday
            { day: 2, isWorkingDay: true },  // Tuesday
            { day: 3, isWorkingDay: true },  // Wednesday
            { day: 4, isWorkingDay: true },  // Thursday
            { day: 5, isWorkingDay: true },  // Friday
            { day: 6, isWorkingDay: true }   // Saturday
          ]
        },
        absenceDeductionRules: {
          deductForUnapprovedAbsences: true,
          deductForApprovedLeave: false,
          halfDayDeductionRate: 0.5,
          lateDeductionRate: 0
        },
        automatedProcessing: {
          enabled: false,
          processingDay: 25,
          processingTime: '23:00',
          autoApprove: false,
          notificationEmails: []
        },
        salaryCalculation: {
          basis: 'working_days',
          overtimeRate: 1.5,
          includeAllowancesInCalculation: true
        },
        holidays: [],
        company: {
          name: 'Fallback Company',
          currency: 'USD',
          fiscalYearStart: 1
        }
      },
      metadata: {
        requestedBy: req.user?.id || 'anonymous',
        requestedAt: new Date(),
        fallback: true,
        error: error.message
      }
    });
  }
};

// Preview payroll calculations before final generation
const previewPayrollGeneration = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { year, month } = req.query;
    
    // Enhanced validation
    const currentYear = year ? parseInt(year) : moment().year();
    const currentMonth = month ? parseInt(month) : moment().month() + 1;
    
    if (!currentYear || currentYear < 2020 || currentYear > 2030) {
      return res.status(400).json({ 
        message: 'Invalid year specified',
        details: 'Year must be between 2020 and 2030'
      });
    }
    
    if (!currentMonth || currentMonth < 1 || currentMonth > 12) {
      return res.status(400).json({ 
        message: 'Invalid month specified',
        details: 'Month must be between 1 and 12'
      });
    }

    const startDate = moment([currentYear, currentMonth - 1, 1]).startOf('month').toDate();
    const endDate = moment([currentYear, currentMonth - 1, 1]).endOf('month').toDate();

    // Generate attendance summary for preview
    const attendanceSummaryResult = await PayrollService.generateAttendanceSummary(startDate, endDate);
    
    if (!attendanceSummaryResult.success) {
      return res.status(400).json(attendanceSummaryResult);
    }

    // Get payroll configuration
    const configResult = await PayrollService.getPayrollConfiguration();
    const payrollConfig = configResult.success ? configResult.configuration : PayrollService.getDefaultPayrollConfiguration();

    // Calculate working days for the period
    const workingDaysResult = await PayrollService.calculateWorkingDays(startDate, endDate);

    // Check for existing payroll records
    const existingPayrolls = await Payroll.find({
      'payPeriod.startDate': startDate,
      'payPeriod.endDate': endDate
    }).select('employee status payPeriod').populate('employee', 'profile.firstName profile.lastName');

    res.json({
      success: true,
      message: `Payroll preview generated for ${currentYear}-${currentMonth}`,
      preview: {
        period: {
          year: currentYear,
          month: currentMonth,
          startDate,
          endDate,
          monthName: moment(startDate).format('MMMM YYYY')
        },
        attendanceSummary: attendanceSummaryResult.summary,
        workingDays: workingDaysResult.success ? workingDaysResult : null,
        payrollConfiguration: payrollConfig,
        existingPayrolls: existingPayrolls.map(p => ({
          employeeId: p.employee._id,
          employeeName: p.employee.profile.firstName + ' ' + p.employee.profile.lastName,
          status: p.status
        })),
        statistics: {
          totalEmployees: attendanceSummaryResult.summary.length,
          totalWorkingDays: workingDaysResult.success ? workingDaysResult.workingDays : 0,
          existingPayrollCount: existingPayrolls.length,
          newPayrollCount: attendanceSummaryResult.summary.length - existingPayrolls.length
        }
      },
      metadata: {
        previewGeneratedBy: req.user.id,
        previewGeneratedAt: new Date(),
        requestParameters: { year: currentYear, month: currentMonth }
      }
    });

  } catch (error) {
    console.error('Preview payroll generation error:', error);
    res.status(500).json({ 
      message: 'Server error while generating payroll preview',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      timestamp: new Date()
    });
  }
};

// Get payroll generation status and progress
const getPayrollGenerationStatus = async (req, res) => {
  try {
    console.log('🔧 [DEBUG] getPayrollGenerationStatus called by user:', req.user?.email, 'role:', req.user?.role);
    
    // Enhanced role checking with null safety
    if (!req.user || !['admin', 'hr'].includes(req.user.role)) {
      console.log('🔧 [DEBUG] Access denied - user role:', req.user?.role);
      return res.status(403).json({ message: 'Access denied' });
    }

    const { year, month } = req.query;
    
    const currentYear = year ? parseInt(year) : moment().year();
    const currentMonth = month ? parseInt(month) : moment().month() + 1;

    console.log('🔧 [DEBUG] Query params - year:', year, 'month:', month, 'parsed to:', currentYear, currentMonth);

    console.log('🔧 [DEBUG] Processing database query');
    const startDate = moment([currentYear, currentMonth - 1, 1]).startOf('month').toDate();
    const endDate = moment([currentYear, currentMonth - 1, 1]).endOf('month').toDate();

    // Get all payroll records for period
    const payrollRecords = await Payroll.find({
      'payPeriod.startDate': startDate,
      'payPeriod.endDate': endDate
    }).populate('employee', 'profile.firstName profile.lastName employment.department')
      .sort({ createdAt: -1 });

    // Get all active employees for comparison
    const totalActiveEmployees = await User.countDocuments({ 
      'employment.status': 'active',
      'employment.salary': { $exists: true, $gt: 0 }
    });

    // Calculate status breakdown
    const statusBreakdown = payrollRecords.reduce((acc, payroll) => {
      acc[payroll.status] = (acc[payroll.status] || 0) + 1;
      return acc;
    }, {});

    // Calculate department breakdown
    const departmentBreakdown = payrollRecords.reduce((acc, payroll) => {
      const dept = payroll.employee?.employment?.department || 'Unassigned';
      acc[dept] = (acc[dept] || 0) + 1;
      return acc;
    }, {});

    // Calculate financial summary
    const financialSummary = payrollRecords.reduce((acc, payroll) => {
      acc.totalGrossEarnings += payroll.totals?.grossEarnings || 0;
      acc.totalNetPay += payroll.totals?.netPay || 0;
      acc.totalDeductions += payroll.totals?.totalDeductions || 0;
      return acc;
    }, { totalGrossEarnings: 0, totalNetPay: 0, totalDeductions: 0 });

    // Get recent activity
    const recentActivity = payrollRecords.slice(0, 5).map(payroll => ({
      employeeName: `${payroll.employee?.profile?.firstName || 'Unknown'} ${payroll.employee?.profile?.lastName || ''}`,
      department: payroll.employee?.employment?.department || 'Unassigned',
      status: payroll.status,
      netPay: payroll.totals?.netPay || 0,
      createdAt: payroll.createdAt
    }));

    const response = {
      success: true,
      status: {
        period: {
          year: currentYear,
          month: currentMonth,
          startDate,
          endDate
        },
        progress: {
          totalEmployees: totalActiveEmployees,
          processedEmployees: payrollRecords.length,
          completionPercentage: Math.round((payrollRecords.length / totalActiveEmployees) * 100),
          isComplete: payrollRecords.length === totalActiveEmployees
        },
        breakdown: {
          byStatus: statusBreakdown,
          byDepartment: departmentBreakdown
        },
        financial: financialSummary,
        recentActivity
      },
      metadata: {
        requestedBy: req.user?.id || 'anonymous',
        requestedAt: new Date()
      }
    };

    console.log('🔧 [DEBUG] Returning status');
    res.json(response);
  } catch (error) {
    console.error('🔥 [ERROR] Get payroll generation status error:', error);
    console.error('🔥 [ERROR] Stack trace:', error.stack);
    res.status(500).json({ 
      message: 'Server error while fetching payroll generation status',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      timestamp: new Date()
    });
  }
};

// Update payroll configuration
const updatePayrollConfiguration = async (req, res) => {
  try {
    console.log('🔧 [DEBUG] updatePayrollConfiguration called by user:', req.user?.email, 'role:', req.user?.role);
    
    if (!req.user || !['admin', 'hr'].includes(req.user.role)) {
      console.log('🔧 [DEBUG] Access denied - user role:', req.user?.role);
      return res.status(403).json({ message: 'Access denied' });
    }

    // Enhanced validation of configuration data
    const configData = req.body;
    const validationErrors = [];
    
    if (configData.salaryCalculation) {
      if (configData.salaryCalculation.basis && !['working_days', 'calendar_days', 'fixed_monthly'].includes(configData.salaryCalculation.basis)) {
        validationErrors.push('Invalid salary calculation basis');
      }
      if (configData.salaryCalculation.overtimeRate && (configData.salaryCalculation.overtimeRate < 1 || configData.salaryCalculation.overtimeRate > 3)) {
        validationErrors.push('Overtime rate must be between 1 and 3');
      }
    }
    
    if (configData.absenceDeductionRules) {
      if (configData.absenceDeductionRules.halfDayDeductionRate && (configData.absenceDeductionRules.halfDayDeductionRate < 0 || configData.absenceDeductionRules.halfDayDeductionRate > 1)) {
        validationErrors.push('Half day deduction rate must be between 0 and 1');
      }
      if (configData.absenceDeductionRules.lateDeductionRate && (configData.absenceDeductionRules.lateDeductionRate < 0 || configData.absenceDeductionRules.lateDeductionRate > 1)) {
        validationErrors.push('Late deduction rate must be between 0 and 1');
      }
    }
    
    if (validationErrors.length > 0) {
      console.log('🔧 [DEBUG] Validation failed:', validationErrors);
      return res.status(400).json({
        message: 'Validation failed',
        errors: validationErrors
      });
    }

    console.log('🔧 [DEBUG] Calling PayrollService.updatePayrollConfiguration');
    const result = await PayrollService.updatePayrollConfiguration(configData, req.user.id);

    if (result.success) {
      console.log('🔧 [DEBUG] PayrollService returned success');
      res.json({
        ...result,
        metadata: {
          updatedBy: req.user?.id || 'anonymous',
          updatedAt: new Date(),
          requestParameters: configData
        }
      });
    } else {
      console.log('🔧 [DEBUG] PayrollService returned failure:', result);
      res.status(400).json({
        ...result,
        metadata: {
          attemptedBy: req.user?.id || 'anonymous',
          attemptedAt: new Date()
        }
      });
    }
  } catch (error) {
    console.error('🔥 [ERROR] Update payroll configuration error:', error);
    console.error('🔥 [ERROR] Stack trace:', error.stack);
    res.status(500).json({ 
      message: 'Server error while updating payroll configuration',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      timestamp: new Date()
    });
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
  generateEnhancedPayslip,
  triggerEndOfMonthPayroll,
  calculateWorkingDays,
  getPayrollConfiguration,
  updatePayrollConfiguration,
  previewPayrollGeneration,
  getPayrollGenerationStatus
};
