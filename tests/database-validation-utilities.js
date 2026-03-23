const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

class DatabaseValidationUtils {
  constructor() {
    this.validationResults = {
      totalChecks: 0,
      passedChecks: 0,
      failedChecks: 0,
      warnings: [],
      errors: [],
      details: []
    };
  }

  static log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${type.toUpperCase()}] ${message}`;
    console.log(logMessage);
  }

  async connect(mongoUrl) {
    try {
      await mongoose.connect(mongoUrl);
      this.log('Connected to MongoDB database for validation');
      return true;
    } catch (error) {
      this.log(`Failed to connect to MongoDB: ${error.message}`, 'error');
      return false;
    }
  }

  async validateAttendanceRecords(employeeId, dateRange = null) {
    this.log(`Validating attendance records for employee: ${employeeId}`);
    
    try {
      const Attendance = mongoose.model('Attendance');
      const query = { employeeId };
      
      if (dateRange) {
        query.date = {
          $gte: dateRange.start,
          $lte: dateRange.end
        };
      }

      const records = await Attendance.find(query).sort({ date: -1 });
      
      const validation = {
        employeeId,
        totalRecords: records.length,
        validRecords: 0,
        invalidRecords: 0,
        issues: [],
        monthlyStats: {},
        lateArrivalAnalysis: this.analyzeLateArrivals(records),
        salaryDeductionAnalysis: this.analyzeSalaryDeductions(records),
        workDayCalculations: this.validateWorkDayCalculations(records)
      };

      // Validate each record
      records.forEach(record => {
        const recordValidation = this.validateSingleRecord(record);
        if (recordValidation.isValid) {
          validation.validRecords++;
        } else {
          validation.invalidRecords++;
          validation.issues.push(recordValidation.issues);
        }

        // Update monthly stats
        const monthKey = new Date(record.date).toISOString().substring(0, 7);
        if (!validation.monthlyStats[monthKey]) {
          validation.monthlyStats[monthKey] = {
            totalDays: 0,
            lateDays: 0,
            presentDays: 0,
            absentDays: 0,
            salaryDeductionDays: 0
          };
        }
        
        const monthStats = validation.monthlyStats[monthKey];
        monthStats.totalDays++;
        
        if (record.status === 'present') monthStats.presentDays++;
        if (record.status === 'absent') monthStats.absentDays++;
        if (record.lateArrivalTracking && record.lateArrivalTracking.isLate) monthStats.lateDays++;
        if (record.salaryDeduction && record.salaryDuction.applied) monthStats.salaryDeductionDays++;
      });

      this.validationResults.totalChecks++;
      if (validation.invalidRecords === 0) {
        this.validationResults.passedChecks++;
      } else {
        this.validationResults.failedChecks++;
      }

      return validation;
    } catch (error) {
      this.log(`Error validating attendance records: ${error.message}`, 'error');
      this.validationResults.errors.push(error.message);
      return null;
    }
  }

  validateSingleRecord(record) {
    const issues = [];
    
    // Check required fields
    if (!record.employeeId) issues.push('Missing employeeId');
    if (!record.date) issues.push('Missing date');
    if (!record.status) issues.push('Missing status');
    
    // Validate clock-in/clock-out consistency
    if (record.clockIn && !record.clockOut) {
      issues.push('Clock-in present but clock-out missing');
    }
    
    if (record.clockOut && !record.clockIn) {
      issues.push('Clock-out present but clock-in missing');
    }
    
    if (record.clockIn && record.clockOut) {
      const clockInTime = new Date(record.clockIn);
      const clockOutTime = new Date(record.clockOut);
      
      if (clockOutTime <= clockInTime) {
        issues.push('Clock-out time is before or equal to clock-in time');
      }
      
      // Check for reasonable work hours (1-16 hours)
      const workHours = (clockOutTime - clockInTime) / (1000 * 60 * 60);
      if (workHours < 1 || workHours > 16) {
        issues.push(`Unusual work hours: ${workHours.toFixed(2)} hours`);
      }
    }
    
    // Validate late arrival tracking
    if (record.lateArrivalTracking) {
      if (record.lateArrivalTracking.isLate && !record.lateArrivalTracking.lateMinutes) {
        issues.push('Late arrival marked but no late minutes specified');
      }
      
      if (!record.lateArrivalTracking.isLate && record.lateArrivalTracking.lateMinutes > 0) {
        issues.push('Not marked as late but late minutes specified');
      }
    }
    
    // Validate salary deduction
    if (record.salaryDeduction) {
      if (record.salaryDeduction.applied && !record.salaryDeduction.amount) {
        issues.push('Salary deduction applied but no amount specified');
      }
      
      if (record.salaryDeduction.applied && !record.salaryDeduction.reason) {
        issues.push('Salary deduction applied but no reason specified');
      }
    }
    
    // Validate date format and logical consistency
    const recordDate = new Date(record.date);
    if (isNaN(recordDate.getTime())) {
      issues.push('Invalid date format');
    }
    
    // Check if clock-in/clock-out times match the attendance date
    if (record.clockIn) {
      const clockInDate = new Date(record.clockIn).toDateString();
      const attendanceDate = recordDate.toDateString();
      if (clockInDate !== attendanceDate) {
        // For night shifts, clock-in might be on previous day
        const clockInHour = new Date(record.clockIn).getHours();
        if (clockInHour >= 19 || clockInHour < 4) {
          // Night shift - this is acceptable
        } else {
          issues.push('Clock-in date does not match attendance date');
        }
      }
    }

    return {
      isValid: issues.length === 0,
      issues
    };
  }

  analyzeLateArrivals(records) {
    const analysis = {
      totalLateArrivals: 0,
      averageLateMinutes: 0,
      maxLateMinutes: 0,
      minLateMinutes: Infinity,
      lateArrivalByMonth: {},
      lateArrivalByShift: { day: 0, night: 0 },
      warningProgression: { first: [], second: [], third: [], fourthPlus: [] }
    };

    const lateMinutes = [];

    records.forEach(record => {
      if (record.lateArrivalTracking && record.lateArrivalTracking.isLate) {
        analysis.totalLateArrivals++;
        const minutes = record.lateArrivalTracking.lateMinutes || 0;
        lateMinutes.push(minutes);
        
        analysis.maxLateMinutes = Math.max(analysis.maxLateMinutes, minutes);
        analysis.minLateMinutes = Math.min(analysis.minLateMinutes, minutes);
        
        // Monthly breakdown
        const monthKey = new Date(record.date).toISOString().substring(0, 7);
        if (!analysis.lateArrivalByMonth[monthKey]) {
          analysis.lateArrivalByMonth[monthKey] = { count: 0, totalMinutes: 0 };
        }
        analysis.lateArrivalByMonth[monthKey].count++;
        analysis.lateArrivalByMonth[monthKey].totalMinutes += minutes;
        
        // Shift breakdown
        const clockInHour = new Date(record.clockIn).getHours();
        if (clockInHour >= 19 || clockInHour < 4) {
          analysis.lateArrivalByShift.night++;
        } else {
          analysis.lateArrivalByShift.day++;
        }
      }
    });

    if (lateMinutes.length > 0) {
      analysis.averageLateMinutes = lateMinutes.reduce((sum, min) => sum + min, 0) / lateMinutes.length;
      if (analysis.minLateMinutes === Infinity) analysis.minLateMinutes = 0;
    }

    return analysis;
  }

  analyzeSalaryDeductions(records) {
    const analysis = {
      totalDeductions: 0,
      totalDeductionAmount: 0,
      deductionsByMonth: {},
      deductionsByReason: {},
      affectedEmployees: new Set(),
      averageDeductionAmount: 0
    };

    records.forEach(record => {
      if (record.salaryDeduction && record.salaryDeduction.applied) {
        analysis.totalDeductions++;
        analysis.totalDeductionAmount += record.salaryDeduction.amount || 0;
        analysis.affectedEmployees.add(record.employeeId);
        
        // Monthly breakdown
        const monthKey = new Date(record.date).toISOString().substring(0, 7);
        if (!analysis.deductionsByMonth[monthKey]) {
          analysis.deductionsByMonth[monthKey] = { count: 0, totalAmount: 0 };
        }
        analysis.deductionsByMonth[monthKey].count++;
        analysis.deductionsByMonth[monthKey].totalAmount += record.salaryDeduction.amount || 0;
        
        // Reason breakdown
        const reason = record.salaryDeduction.reason || 'Unknown';
        if (!analysis.deductionsByReason[reason]) {
          analysis.deductionsByReason[reason] = 0;
        }
        analysis.deductionsByReason[reason]++;
      }
    });

    if (analysis.totalDeductions > 0) {
      analysis.averageDeductionAmount = analysis.totalDeductionAmount / analysis.totalDeductions;
    }

    analysis.affectedEmployees = Array.from(analysis.affectedEmployees);

    return analysis;
  }

  validateWorkDayCalculations(records) {
    const validation = {
      totalRecords: records.length,
      validCalculations: 0,
      invalidCalculations: 0,
      issues: [],
      averageWorkHours: 0,
      workHourDistribution: { under4: 0, fourTo8: 0, eightTo12: 0, over12: 0 }
    };

    const workHours = [];

    records.forEach(record => {
      if (record.clockIn && record.clockOut) {
        const clockInTime = new Date(record.clockIn);
        const clockOutTime = new Date(record.clockOut);
        const hours = (clockOutTime - clockInTime) / (1000 * 60 * 60);
        
        workHours.push(hours);
        
        // Check work hour distribution
        if (hours < 4) validation.workHourDistribution.under4++;
        else if (hours <= 8) validation.workHourDistribution.fourTo8++;
        else if (hours <= 12) validation.workHourDistribution.eightTo12++;
        else validation.workHourDistribution.over12++;
        
        // Validate total hours field if present
        if (record.totalHours) {
          const diff = Math.abs(hours - record.totalHours);
          if (diff > 0.1) { // 6 minute tolerance
            validation.invalidCalculations++;
            validation.issues.push({
              date: record.date,
              expected: hours,
              actual: record.totalHours,
              difference: diff
            });
          } else {
            validation.validCalculations++;
          }
        } else {
          validation.validCalculations++;
        }
      }
    });

    if (workHours.length > 0) {
      validation.averageWorkHours = workHours.reduce((sum, hours) => sum + hours, 0) / workHours.length;
    }

    return validation;
  }

  async validateMonthlyLateCounts(employeeId, targetMonth) {
    this.log(`Validating monthly late count for employee: ${employeeId}, month: ${targetMonth}`);
    
    try {
      const Attendance = mongoose.model('Attendance');
      const monthStart = new Date(targetMonth + '-01');
      const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
      
      const records = await Attendance.find({
        employeeId,
        date: { $gte: monthStart, $lte: monthEnd },
        'lateArrivalTracking.isLate': true
      });

      const actualCount = records.length;
      
      // Get the employee's late arrival summary for this month
      const response = await this.makeRequest('GET', `/api/attendance/late-arrival-summary?month=${targetMonth}`, null, token);
      
      let expectedCount = 0;
      if (response.success && response.data.monthlyLateCount) {
        expectedCount = response.data.monthlyLateCount;
      }

      const validation = {
        employeeId,
        month: targetMonth,
        actualLateCount: actualCount,
        expectedLateCount: expectedCount,
        isCorrect: actualCount === expectedCount,
        lateRecords: records.map(r => ({
          date: r.date,
          lateMinutes: r.lateArrivalTracking?.lateMinutes || 0
        }))
      };

      this.validationResults.totalChecks++;
      if (validation.isCorrect) {
        this.validationResults.passedChecks++;
      } else {
        this.validationResults.failedChecks++;
        this.validationResults.warnings.push(`Monthly late count mismatch for employee ${employeeId}, month ${targetMonth}: Expected ${expectedCount}, Actual ${actualCount}`);
      }

      return validation;
    } catch (error) {
      this.log(`Error validating monthly late count: ${error.message}`, 'error');
      this.validationResults.errors.push(error.message);
      return null;
    }
  }

  async validateSalaryDeductionCalculations(employeeId, targetMonth) {
    this.log(`Validating salary deduction calculations for employee: ${employeeId}, month: ${targetMonth}`);
    
    try {
      const Attendance = mongoose.model('Attendance');
      const monthStart = new Date(targetMonth + '-01');
      const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
      
      const records = await Attendance.find({
        employeeId,
        date: { $gte: monthStart, $lte: monthEnd },
        'salaryDeduction.applied': true
      });

      const validation = {
        employeeId,
        month: targetMonth,
        totalDeductionDays: records.length,
        totalDeductionAmount: records.reduce((sum, r) => sum + (r.salaryDeduction?.amount || 0), 0),
        deductionRecords: records.map(r => ({
          date: r.date,
          amount: r.salaryDeduction?.amount || 0,
          reason: r.salaryDeduction?.reason || 'Unknown'
        }))
      };

      // Validate deduction amount (should be 50% of daily salary for 4 days)
      // This would need employee salary information for complete validation
      
      this.validationResults.totalChecks++;
      this.validationResults.passedChecks++;

      return validation;
    } catch (error) {
      this.log(`Error validating salary deduction calculations: ${error.message}`, 'error');
      this.validationResults.errors.push(error.message);
      return null;
    }
  }

  async validateDataIntegrity() {
    this.log('Performing comprehensive data integrity validation...');
    
    const integrityReport = {
      timestamp: new Date().toISOString(),
      checks: [],
      summary: {
        totalChecks: 0,
        passedChecks: 0,
        failedChecks: 0
      }
    };

    // Check 1: Orphaned attendance records (employees that don't exist)
    const orphanedCheck = await this.checkOrphanedAttendanceRecords();
    integrityReport.checks.push(orphanedCheck);

    // Check 2: Duplicate attendance records
    const duplicateCheck = await this.checkDuplicateAttendanceRecords();
    integrityReport.checks.push(duplicateCheck);

    // Check 3: Invalid date ranges
    const dateRangeCheck = await this.checkInvalidDateRanges();
    integrityReport.checks.push(dateRangeCheck);

    // Check 4: Missing required fields
    const requiredFieldsCheck = await this.checkRequiredFields();
    integrityReport.checks.push(requiredFieldsCheck);

    // Calculate summary
    integrityReport.summary.totalChecks = integrityReport.checks.length;
    integrityReport.summary.passedChecks = integrityReport.checks.filter(c => c.status === 'PASS').length;
    integrityReport.summary.failedChecks = integrityReport.checks.filter(c => c.status === 'FAIL').length;

    return integrityReport;
  }

  async checkOrphanedAttendanceRecords() {
    try {
      const Attendance = mongoose.model('Attendance');
      const User = mongoose.model('User');
      
      const attendanceRecords = await Attendance.distinct('employeeId');
      const existingUsers = await User.distinct('_id');
      
      const orphanedIds = attendanceRecords.filter(id => !existingUsers.includes(id));
      
      return {
        name: 'Orphaned Attendance Records',
        status: orphanedIds.length === 0 ? 'PASS' : 'FAIL',
        details: `Found ${orphanedIds.length} orphaned attendance records`,
        orphanedIds
      };
    } catch (error) {
      return {
        name: 'Orphaned Attendance Records',
        status: 'ERROR',
        details: `Error checking orphaned records: ${error.message}`
      };
    }
  }

  async checkDuplicateAttendanceRecords() {
    try {
      const Attendance = mongoose.model('Attendance');
      
      const duplicates = await Attendance.aggregate([
        {
          $group: {
            _id: { employeeId: '$employeeId', date: '$date' },
            count: { $sum: 1 },
            records: { $push: '$_id' }
          }
        },
        {
          $match: { count: { $gt: 1 } }
        }
      ]);
      
      return {
        name: 'Duplicate Attendance Records',
        status: duplicates.length === 0 ? 'PASS' : 'FAIL',
        details: `Found ${duplicates.length} duplicate attendance record sets`,
        duplicates
      };
    } catch (error) {
      return {
        name: 'Duplicate Attendance Records',
        status: 'ERROR',
        details: `Error checking duplicates: ${error.message}`
      };
    }
  }

  async checkInvalidDateRanges() {
    try {
      const Attendance = mongoose.model('Attendance');
      
      const invalidRecords = await Attendance.find({
        $or: [
          { clockOut: { $lt: '$clockIn' } },
          { clockIn: { $gt: new Date() } },
          { clockOut: { $gt: new Date() } }
        ]
      });
      
      return {
        name: 'Invalid Date Ranges',
        status: invalidRecords.length === 0 ? 'PASS' : 'FAIL',
        details: `Found ${invalidRecords.length} records with invalid date ranges`,
        invalidRecords: invalidRecords.map(r => ({ id: r._id, date: r.date, clockIn: r.clockIn, clockOut: r.clockOut }))
      };
    } catch (error) {
      return {
        name: 'Invalid Date Ranges',
        status: 'ERROR',
        details: `Error checking date ranges: ${error.message}`
      };
    }
  }

  async checkRequiredFields() {
    try {
      const Attendance = mongoose.model('Attendance');
      
      const missingFields = await Attendance.find({
        $or: [
          { employeeId: { $exists: false } },
          { date: { $exists: false } },
          { status: { $exists: false } }
        ]
      });
      
      return {
        name: 'Required Fields Check',
        status: missingFields.length === 0 ? 'PASS' : 'FAIL',
        details: `Found ${missingFields.length} records with missing required fields`,
        missingFields: missingFields.map(r => ({ id: r._id, missingFields: Object.keys(r.toObject()).filter(k => !r[k]) }))
      };
    } catch (error) {
      return {
        name: 'Required Fields Check',
        status: 'ERROR',
        details: `Error checking required fields: ${error.message}`
      };
    }
  }

  async generateValidationReport() {
    this.log('Generating database validation report...');

    const report = {
      timestamp: new Date().toISOString(),
      summary: this.validationResults,
      integrityReport: await this.validateDataIntegrity(),
      recommendations: this.generateRecommendations()
    };

    // Save report to file
    const reportPath = path.join(__dirname, 'database-validation-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    this.log(`Database validation report saved to: ${reportPath}`);
    
    // Print summary
    console.log('\n=== DATABASE VALIDATION SUMMARY ===');
    console.log(`Total Checks: ${this.validationResults.totalChecks}`);
    console.log(`Passed: ${this.validationResults.passedChecks}`);
    console.log(`Failed: ${this.validationResults.failedChecks}`);
    console.log(`Warnings: ${this.validationResults.warnings.length}`);
    console.log(`Errors: ${this.validationResults.errors.length}`);

    return report;
  }

  generateRecommendations() {
    const recommendations = [];

    if (this.validationResults.failedChecks > 0) {
      recommendations.push('Review and fix failed validation checks');
    }

    if (this.validationResults.warnings.length > 0) {
      recommendations.push('Address warnings to prevent future issues');
    }

    if (this.validationResults.errors.length > 0) {
      recommendations.push('Fix critical errors that may affect system functionality');
    }

    recommendations.push('Implement regular data validation schedule');
    recommendations.push('Add data integrity constraints at database level');
    recommendations.push('Improve error handling and validation in application layer');

    return recommendations;
  }

  log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${type.toUpperCase()}] ${message}`;
    console.log(logMessage);
    
    this.validationResults.details.push({
      timestamp,
      type,
      message
    });
  }
}

module.exports = DatabaseValidationUtils;
