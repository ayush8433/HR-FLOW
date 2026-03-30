const Attendance = require('../models/Attendance');
const Payroll = require('../models/Payroll');
const User = require('../models/User');
const PayrollConfiguration = require('../models/PayrollConfiguration');
const moment = require('moment');
require('dotenv').config(); // Ensure environment variables are loaded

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
        const payrollConfig = await PayrollConfiguration.getCurrentConfiguration();
        payroll.calculateFromAttendance(attendanceData, employee, payrollConfig);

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
      const payrollConfig = await PayrollConfiguration.getCurrentConfiguration();
      payroll.calculateFromAttendance(attendanceData, payroll.employee, payrollConfig);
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

  // Calculate working days for a period (excluding Sundays if configured)
  static async calculateWorkingDays(startDate, endDate, config = null) {
    try {
      let payrollConfig = config;
      
      // If no config provided, try to get it, but don't fail if it doesn't exist
      if (!payrollConfig) {
        try {
          payrollConfig = await PayrollConfiguration.getCurrentConfiguration();
        } catch (error) {
          // If configuration doesn't exist, use default settings
          console.log('No payroll configuration found, using defaults');
          payrollConfig = {
            sundayExclusion: { enabled: true },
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
            holidays: []
          };
        }
      }
      
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      let workingDays = 0;
      let excludedDays = [];
      
      for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
        const dayOfWeek = date.getDay();
        
        let isExcluded = false;
        let exclusionReason = '';
        
        // Check Sunday exclusion
        if (payrollConfig.sundayExclusion.enabled && dayOfWeek === 0) {
          isExcluded = true;
          exclusionReason = 'Sunday';
        }
        // Check weekend exclusion
        else if (payrollConfig.workingDayRules.excludeWeekends && (dayOfWeek === 0 || dayOfWeek === 6)) {
          isExcluded = true;
          exclusionReason = 'Weekend';
        }
        // Check custom working days
        else {
          const customDay = payrollConfig.workingDayRules.customWorkingDays.find(
            day => day.day === dayOfWeek
          );
          if (customDay && !customDay.isWorkingDay) {
            isExcluded = true;
            exclusionReason = 'Non-working day';
          }
        }
        
        // Check holidays
        if (!isExcluded && payrollConfig.workingDayRules.excludeHolidays) {
          const isHoliday = payrollConfig.holidays.some(holiday => {
            const holidayDate = new Date(holiday.date);
            if (holiday.isRecurring) {
              return holidayDate.getDate() === date.getDate() && 
                     holidayDate.getMonth() === date.getMonth();
            } else {
              return holidayDate.toDateString() === date.toDateString();
            }
          });
          
          if (isHoliday) {
            isExcluded = true;
            exclusionReason = 'Holiday';
          }
        }
        
        if (!isExcluded) {
          workingDays++;
        } else {
          excludedDays.push({
            date: new Date(date),
            reason: exclusionReason
          });
        }
      }
      
      return {
        success: true,
        workingDays,
        excludedDays,
        totalDays: Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1,
        period: { start, end }
      };
    } catch (error) {
      console.error('Error calculating working days:', error);
      return {
        success: false,
        message: 'Failed to calculate working days',
        error: error.message
      };
    }
  }

  // Generate end-of-month payroll for all employees
  static async generateEndOfMonthPayroll(year, month, autoApprove = false, options = {}) {
    try {
      const startDate = moment([year, month - 1, 1]).startOf('month').toDate();
      const endDate = moment([year, month - 1, 1]).endOf('month').toDate();
      
      console.log(`Generating end-of-month payroll for ${year}-${month}`);
      
      // Enhanced validation
      const validationResult = await this.validatePayrollGeneration(startDate, endDate);
      if (!validationResult.isValid) {
        return {
          success: false,
          message: 'Validation failed',
          errors: validationResult.errors
        };
      }

      // Get payroll configuration with fallback to defaults
      let payrollConfig;
      try {
        payrollConfig = await PayrollConfiguration.getCurrentConfiguration();
      } catch (error) {
        console.log('No payroll configuration found, using defaults');
        payrollConfig = this.getDefaultPayrollConfiguration();
      }

      // Get all active employees
      const employees = await User.find({ 
        'employment.status': 'active',
        'employment.salary': { $exists: true, $gt: 0 }
      }).populate('employment');

      console.log(`Processing ${employees.length} employees for payroll generation`);

      const payrollResults = [];
      const processingStartTime = Date.now();
      
      for (let i = 0; i < employees.length; i++) {
        const employee = employees[i];
        if (!employee || !employee.employment) {
          payrollResults.push({
            employee: employee?._id,
            employeeName: employee ? `${employee.profile?.firstName} ${employee.profile?.lastName}` : 'Unknown',
            status: 'error',
            message: 'Invalid employee data or employment information'
          });
          continue;
        }

        try {
          // Progress tracking
          const progress = Math.round((i / employees.length) * 100);
          console.log(`Processing employee ${i + 1}/${employees.length} (${progress}%) - ${employee.profile.firstName} ${employee.profile.lastName}`);

          // Check if payroll already exists for this period
          const existingPayroll = await Payroll.findOne({
            employee: employee._id,
            'payPeriod.startDate': startDate,
            'payPeriod.endDate': endDate
          });

          if (existingPayroll && !options.regenerateExisting) {
            payrollResults.push({
              employee: employee._id,
              employeeName: `${employee.profile.firstName} ${employee.profile.lastName}`,
              status: 'exists',
              payroll: existingPayroll,
              message: 'Payroll already exists for this period',
              progress
            });
            continue;
          }

          // Get attendance data for the period
          const attendanceData = await Attendance.find({
            employee: employee._id,
            date: { $gte: startDate, $lte: endDate }
          }).sort({ date: 1 });

          // Validate attendance data
          const attendanceValidation = this.validateAttendanceData(attendanceData, startDate, endDate);
          if (!attendanceValidation.isValid) {
            payrollResults.push({
              employee: employee._id,
              employeeName: `${employee.profile.firstName} ${employee.profile.lastName}`,
              status: 'warning',
              message: attendanceValidation.message,
              missingDays: attendanceValidation.missingDays,
              progress
            });
          }

          // Create or update payroll record
          let payroll;
          if (existingPayroll && options.regenerateExisting) {
            payroll = existingPayroll;
            payroll.status = 'draft'; // Reset to draft for recalculation
          } else {
            payroll = new Payroll({
              employee: employee._id,
              payPeriod: {
                startDate,
                endDate,
                type: 'monthly'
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
          }

          // Calculate payroll with enhanced attendance processing
          payroll.calculateFromAttendance(attendanceData, employee, payrollConfig);

          // Auto-approve if configured
          if (autoApprove || payrollConfig.automatedProcessing?.autoApprove) {
            payroll.status = 'approved';
            payroll.approvedAt = new Date();
            // Note: In a real system, you might want to set a system user as approver
          } else {
            payroll.status = 'calculated';
          }

          await payroll.save();

          payrollResults.push({
            employee: employee._id,
            employeeName: `${employee.profile.firstName} ${employee.profile.lastName}`,
            status: autoApprove || payrollConfig.automatedProcessing?.autoApprove ? 'approved' : 'calculated',
            payroll: payroll,
            workingDays: payroll.attendance.workingDays,
            presentDays: payroll.attendance.presentDays,
            basicSalary: payroll.earnings.basicSalary,
            netPay: payroll.totals.netPay,
            progress,
            calculationMetadata: payroll.calculationMetadata
          });

        } catch (employeeError) {
          console.error(`Error processing employee ${employee._id}:`, employeeError);
          payrollResults.push({
            employee: employee._id,
            employeeName: `${employee.profile.firstName} ${employee.profile.lastName}`,
            status: 'error',
            message: employeeError.message,
            error: employeeError
          });
        }
      }

      const processingEndTime = Date.now();
      const processingTime = Math.round((processingEndTime - processingStartTime) / 1000);

      // Send notifications if configured
      if (payrollConfig.automatedProcessing?.notificationEmails?.length > 0) {
        // Here you would implement email notification logic
        console.log(`Payroll generation completed in ${processingTime} seconds. Notifications would be sent to: ${payrollConfig.automatedProcessing.notificationEmails.join(', ')}`);
      }

      const successful = payrollResults.filter(r => r.status !== 'error');
      const failed = payrollResults.filter(r => r.status === 'error');
      const warnings = payrollResults.filter(r => r.status === 'warning');

      return {
        success: true,
        message: `End-of-month payroll generation completed for ${year}-${month}`,
        summary: {
          totalEmployees: employees.length,
          successful: successful.length,
          failed: failed.length,
          warnings: warnings.length,
          existing: payrollResults.filter(r => r.status === 'exists').length,
          period: { startDate, endDate },
          processingTimeSeconds: processingTime,
          averageTimePerEmployee: Math.round(processingTime / employees.length * 100) / 100
        },
        results: payrollResults,
        metadata: {
          configuration: payrollConfig,
          validation: validationResult,
          generatedAt: new Date()
        }
      };

    } catch (error) {
      console.error('Error generating end-of-month payroll:', error);
      return {
        success: false,
        message: 'Failed to generate end-of-month payroll',
        error: error.message,
        timestamp: new Date()
      };
    }
  }

  // Get payroll configuration
  static async getPayrollConfiguration() {
    try {
      console.log('🔧 [DEBUG] Getting payroll configuration from database');
      const config = await PayrollConfiguration.getCurrentConfiguration();
      console.log('🔧 [DEBUG] Configuration retrieved successfully');
      return {
        success: true,
        configuration: config
      };
    } catch (error) {
      console.error('🔥 [ERROR] Error getting payroll configuration:', error);
      console.error('🔥 [ERROR] Stack trace:', error.stack);
      // Return default configuration as fallback instead of error
      console.log('🔧 [DEBUG] Returning default configuration due to error');
      return {
        success: true,
        configuration: this.getDefaultPayrollConfiguration(),
        fallback: true,
        error: error.message
      };
    }
  }

  // Update payroll configuration
  static async updatePayrollConfiguration(configData, updatedBy) {
    try {
      let currentConfig;
      try {
        currentConfig = await PayrollConfiguration.getCurrentConfiguration();
      } catch (error) {
        // If no configuration exists, create a new one
        console.log('No existing configuration found, creating new one');
        currentConfig = await PayrollConfiguration.createDefaultConfiguration();
      }
      
      // Update fields
      Object.keys(configData).forEach(key => {
        if (key !== '_id' && key !== 'createdAt' && key !== 'updatedAt') {
          currentConfig[key] = configData[key];
        }
      });
      
      if (updatedBy) {
        currentConfig.lastUpdatedBy = updatedBy;
      }
      
      // Validate configuration
      const validation = currentConfig.validateConfiguration();
      if (!validation.isValid) {
        return {
          success: false,
          message: 'Invalid configuration',
          errors: validation.errors
        };
      }
      
      await currentConfig.save();
      
      return {
        success: true,
        message: 'Payroll configuration updated successfully',
        configuration: currentConfig
      };
    } catch (error) {
      console.error('Error updating payroll configuration:', error);
      return {
        success: false,
        message: 'Failed to update payroll configuration',
        error: error.message
      };
    }
  }

  // Validate payroll generation parameters and data
  static async validatePayrollGeneration(startDate, endDate) {
    const errors = [];
    
    try {
      // Check date validity
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (isNaN(start.getTime())) {
        errors.push('Invalid start date');
      }
      
      if (isNaN(end.getTime())) {
        errors.push('Invalid end date');
      }
      
      if (start >= end) {
        errors.push('Start date must be before end date');
      }
      
      // Check if period is in the future
      const now = new Date();
      if (start > now) {
        errors.push('Cannot generate payroll for future periods');
      }
      
      // Check if there are active employees
      const activeEmployeesCount = await User.countDocuments({ 
        'employment.status': 'active',
        'employment.salary': { $exists: true, $gt: 0 }
      });
      
      if (activeEmployeesCount === 0) {
        errors.push('No active employees with salary information found');
      }
      
      return {
        isValid: errors.length === 0,
        errors,
        metadata: {
          activeEmployeesCount,
          periodDays: Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1
        }
      };
      
    } catch (error) {
      return {
        isValid: false,
        errors: [`Validation error: ${error.message}`]
      };
    }
  }

  // Validate attendance data completeness
  static validateAttendanceData(attendanceData, startDate, endDate) {
    const errors = [];
    const missingDays = [];
    
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const attendanceDates = attendanceData.map(record => new Date(record.date).toDateString());
      
      // Check for missing attendance records (excluding Sundays)
      for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
        if (date.getDay() !== 0) { // Skip Sundays
          if (!attendanceDates.includes(date.toDateString())) {
            missingDays.push(new Date(date));
          }
        }
      }
      
      // If more than 20% of working days are missing, flag as warning
      const totalWorkingDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1 - Math.floor((end - start) / (1000 * 60 * 60 * 24 * 7)); // Approximate working days
      const missingPercentage = (missingDays.length / totalWorkingDays) * 100;
      
      if (missingDays.length > 0) {
        if (missingPercentage > 20) {
          errors.push(`${missingDays.length} working days missing attendance data (${Math.round(missingPercentage)}%)`);
        }
      }
      
      return {
        isValid: errors.length === 0,
        message: errors.length > 0 ? errors.join('; ') : `${attendanceData.length} attendance records found`,
        missingDays,
        metadata: {
          totalRecords: attendanceData.length,
          missingDaysCount: missingDays.length,
          missingPercentage: Math.round(missingPercentage)
        }
      };
      
    } catch (error) {
      return {
        isValid: false,
        message: `Attendance validation error: ${error.message}`,
        missingDays
      };
    }
  }

  // Get default payroll configuration
  static getDefaultPayrollConfiguration() {
    return {
      sundayExclusion: { enabled: true },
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
      salaryCalculation: {
        basis: 'working_days',
        overtimeRate: 1.5,
        includeAllowancesInCalculation: true
      },
      absenceDeductionRules: {
        deductForUnapprovedAbsences: true,
        deductForApprovedLeave: false,
        halfDayDeductionRate: 0.5,
        lateDeductionRate: 0
      },
      automatedProcessing: {
        autoApprove: false
      }
    };
  }

  // Generate attendance summary for payroll preview
  static async generateAttendanceSummary(startDate, endDate, employeeId = null) {
    try {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      let employeeFilter = {};
      if (employeeId) {
        employeeFilter._id = employeeId;
      }
      
      // Get employees
      const employees = await User.find(employeeFilter)
        .select('profile.firstName profile.lastName employment.department employment.salary')
        .populate('employment');
      
      const summary = [];
      
      for (const employee of employees) {
        const attendanceData = await Attendance.find({
          employee: employee._id,
          date: { $gte: start, $lte: end }
        }).sort({ date: 1 });
        
        // Calculate working days (excluding Sundays)
        const workingDaysResult = await this.calculateWorkingDays(startDate, endDate);
        const eligibleWorkingDays = workingDaysResult.success ? workingDaysResult.workingDays : 0;
        
        // Count attendance types
        let presentDays = 0;
        let absentDays = 0;
        let lateDays = 0;
        let halfDays = 0;
        let leaveDays = 0;
        let totalOvertimeHours = 0;
        
        attendanceData.forEach(record => {
          const recordDate = new Date(record.date);
          const dayOfWeek = recordDate.getDay();
          
          // Skip Sundays
          if (dayOfWeek === 0) return;
          
          switch (record.status) {
            case 'present':
              presentDays++;
              break;
            case 'absent':
              absentDays++;
              break;
            case 'late':
              lateDays++;
              presentDays++;
              break;
            case 'half-day':
              halfDays++;
              presentDays += 0.5;
              break;
            case 'leave':
              leaveDays++;
              break;
          }
          
          totalOvertimeHours += record.overtimeHours || 0;
        });
        
        summary.push({
          employee: employee._id,
          employeeName: `${employee.profile.firstName} ${employee.profile.lastName}`,
          department: employee.employment?.department,
          monthlySalary: employee.employment?.salary || 0,
          attendance: {
            workingDays: eligibleWorkingDays,
            presentDays: Math.round(presentDays * 10) / 10,
            absentDays,
            lateDays,
            halfDays,
            leaveDays,
            overtimeHours: Math.round(totalOvertimeHours * 100) / 100,
            attendanceRecordsCount: attendanceData.length
          },
          estimatedDailyRate: eligibleWorkingDays > 0 ? Math.round((employee.employment?.salary || 0) / eligibleWorkingDays) : 0
        });
      }
      
      return {
        success: true,
        summary,
        period: { startDate: start, endDate: end },
        metadata: {
          totalEmployees: summary.length,
          totalWorkingDays: eligibleWorkingDays,
          generatedAt: new Date()
        }
      };
      
    } catch (error) {
      console.error('Error generating attendance summary:', error);
      return {
        success: false,
        message: 'Failed to generate attendance summary',
        error: error.message
      };
    }
  }
}

module.exports = PayrollService;
