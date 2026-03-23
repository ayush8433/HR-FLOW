const Attendance = require('../models/Attendance');
const Payroll = require('../models/Payroll');
const User = require('../models/User');
const moment = require('moment');

class PayrollService {
  // Generate payroll for a specific period based on attendance
  static async generatePayrollForPeriod(startDate, endDate, employeeId = null) {
    try {
      const start = moment(startDate).startOf('day').toDate();
      const end = moment(endDate).endOf('day').toDate();

      // Get employees to process
      let employees;
      if (employeeId) {
        employees = await User.findById(employeeId).populate('employment');
      } else {
        employees = await User.find({ 
          'employment.status': 'active',
          'employment.salary': { $exists: true, $gt: 0 }
        }).populate('employment');
      }

      const payrollResults = [];

      // Process each employee
      const employeeArray = Array.isArray(employees) ? employees : [employees];
      
      for (const employee of employeeArray) {
        if (!employee || !employee.employment) continue;

        // Get attendance data for the period
        const attendanceData = await Attendance.find({
          employee: employee._id,
          date: { $gte: start, $lte: end }
        }).sort({ date: 1 });

        // Check if payroll already exists for this period
        const existingPayroll = await Payroll.findOne({
          employee: employee._id,
          'payPeriod.startDate': start,
          'payPeriod.endDate': end
        });

        if (existingPayroll) {
          payrollResults.push({
            employee: employee._id,
            status: 'exists',
            payroll: existingPayroll
          });
          continue;
        }

        // Create new payroll record
        const payroll = new Payroll({
          employee: employee._id,
          payPeriod: {
            startDate: start,
            endDate: end,
            type: 'monthly' // Default to monthly, can be made configurable
          },
          earnings: {
            basicSalary: employee.employment.salary,
            overtime: 0,
            bonuses: 0,
            allowances: {
              housing: employee.employment.allowances?.housing || 0,
              transport: employee.employment.allowances?.transport || 0,
              medical: employee.employment.allowances?.medical || 0,
              other: employee.employment.allowances?.other || 0
            },
            commissions: 0,
            otherEarnings: 0
          },
          deductions: {
            tax: 0,
            socialSecurity: 0,
            healthInsurance: employee.employment.deductions?.healthInsurance || 0,
            pension: employee.employment.deductions?.pension || 0,
            loan: 0,
            advances: 0,
            absences: 0,
            latePenalties: 0,
            otherDeductions: 0
          },
          attendance: {
            workingDays: 0,
            presentDays: 0,
            absentDays: 0,
            lateDays: 0,
            halfDays: 0,
            overtimeHours: 0,
            leaveDays: 0,
            holidayDays: 0,
            attendanceDetails: []
          },
          status: 'draft'
        });

        // Calculate payroll based on attendance
        payroll.calculateFromAttendance(attendanceData, employee);

        // Save payroll
        await payroll.save();

        payrollResults.push({
          employee: employee._id,
          status: 'created',
          payroll: payroll
        });
      }

      return {
        success: true,
        message: `Payroll generated for ${payrollResults.length} employees`,
        results: payrollResults
      };
    } catch (error) {
      console.error('Error generating payroll:', error);
      return {
        success: false,
        message: 'Failed to generate payroll',
        error: error.message
      };
    }
  }

  // Calculate monthly payroll for all employees
  static async generateMonthlyPayroll(year, month) {
    const startDate = moment([year, month - 1, 1]).startOf('month').toDate();
    const endDate = moment([year, month - 1, 1]).endOf('month').toDate();

    return await this.generatePayrollForPeriod(startDate, endDate);
  }

  // Recalculate payroll for a specific employee
  static async recalculatePayroll(payrollId) {
    try {
      const payroll = await Payroll.findById(payrollId).populate('employee');
      if (!payroll) {
        throw new Error('Payroll record not found');
      }

      // Get attendance data for the period
      const attendanceData = await Attendance.find({
        employee: payroll.employee._id,
        date: { 
          $gte: payroll.payPeriod.startDate, 
          $lte: payroll.payPeriod.endDate 
        }
      }).sort({ date: 1 });

      // Recalculate based on current attendance
      payroll.calculateFromAttendance(attendanceData, payroll.employee);
      payroll.status = 'calculated';

      await payroll.save();

      return {
        success: true,
        message: 'Payroll recalculated successfully',
        payroll
      };
    } catch (error) {
      console.error('Error recalculating payroll:', error);
      return {
        success: false,
        message: 'Failed to recalculate payroll',
        error: error.message
      };
    }
  }

  // Get payroll summary for a period
  static async getPayrollSummary(startDate, endDate, department = null) {
    try {
      let matchStage = {
        'payPeriod.startDate': { $gte: startDate },
        'payPeriod.endDate': { $lte: endDate }
      };

      // Filter by department if specified
      if (department) {
        const employees = await User.find({ 'employment.department': department }).select('_id');
        matchStage.employee = { $in: employees.map(e => e._id) };
      }

      const summary = await Payroll.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalEmployees: { $sum: 1 },
            totalGrossEarnings: { $sum: '$totals.grossEarnings' },
            totalNetPay: { $sum: '$totals.netPay' },
            totalOvertimeHours: { $sum: '$attendance.overtimeHours' },
            totalPresentDays: { $sum: '$attendance.presentDays' },
            totalAbsentDays: { $sum: '$attendance.absentDays' },
            totalLateDays: { $sum: '$attendance.lateDays' },
            totalDeductions: { $sum: '$totals.totalDeductions' }
          }
        }
      ]);

      return {
        success: true,
        summary: summary[0] || {
          totalEmployees: 0,
          totalGrossEarnings: 0,
          totalNetPay: 0,
          totalOvertimeHours: 0,
          totalPresentDays: 0,
          totalAbsentDays: 0,
          totalLateDays: 0,
          totalDeductions: 0
        }
      };
    } catch (error) {
      console.error('Error getting payroll summary:', error);
      return {
        success: false,
        message: 'Failed to get payroll summary',
        error: error.message
      };
    }
  }

  // Generate payslip PDF
  static async generatePayslipPDF(payrollId) {
    try {
      const payroll = await Payroll.findById(payrollId)
        .populate('employee', 'profile.firstName profile.lastName profile.email employment.employeeId')
        .populate('approvedBy', 'profile.firstName profile.lastName');

      if (!payroll) {
        throw new Error('Payroll record not found');
      }

      const payslipData = payroll.generatePayslip();

      // Here you would integrate with a PDF generation library like PDFKit
      // For now, return the data structure
      return {
        success: true,
        payslipData,
        message: 'Payslip data generated successfully'
      };
    } catch (error) {
      console.error('Error generating payslip:', error);
      return {
        success: false,
        message: 'Failed to generate payslip',
        error: error.message
      };
    }
  }

  // Process payroll payments
  static async processPayments(payrollIds) {
    try {
      const results = [];
      
      for (const payrollId of payrollIds) {
        const payroll = await Payroll.findById(payrollId);
        
        if (!payroll) {
          results.push({
            payrollId,
            success: false,
            message: 'Payroll record not found'
          });
          continue;
        }

        if (payroll.status !== 'approved') {
          results.push({
            payrollId,
            success: false,
            message: 'Payroll must be approved before processing'
          });
          continue;
        }

        // Update payroll status
        payroll.status = 'processed';
        payroll.payment.paymentDate = new Date();
        
        // Generate transaction ID
        payroll.payment.transactionId = `PAY_${Date.now()}_${payroll.employee._id}`;
        
        await payroll.save();

        results.push({
          payrollId,
          success: true,
          message: 'Payment processed successfully',
          transactionId: payroll.payment.transactionId
        });
      }

      return {
        success: true,
        message: 'Payment processing completed',
        results
      };
    } catch (error) {
      console.error('Error processing payments:', error);
      return {
        success: false,
        message: 'Failed to process payments',
        error: error.message
      };
    }
  }
}

module.exports = PayrollService;
