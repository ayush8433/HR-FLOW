const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  payPeriod: {
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    type: { type: String, enum: ['weekly', 'bi-weekly', 'monthly', 'semi-monthly'], required: true }
  },
  earnings: {
    basicSalary: { type: Number, required: true },
    overtime: { type: Number, default: 0 },
    bonuses: { type: Number, default: 0 },
    allowances: {
      housing: { type: Number, default: 0 },
      transport: { type: Number, default: 0 },
      medical: { type: Number, default: 0 },
      other: { type: Number, default: 0 }
    },
    commissions: { type: Number, default: 0 },
    otherEarnings: { type: Number, default: 0 }
  },
  deductions: {
    tax: { type: Number, default: 0 },
    socialSecurity: { type: Number, default: 0 },
    healthInsurance: { type: Number, default: 0 },
    pension: { type: Number, default: 0 },
    loan: { type: Number, default: 0 },
    advances: { type: Number, default: 0 },
    absences: { type: Number, default: 0 },
    latePenalties: { type: Number, default: 0 },
    otherDeductions: { type: Number, default: 0 }
  },
  totals: {
    grossEarnings: { type: Number, required: true },
    totalDeductions: { type: Number, required: true },
    netPay: { type: Number, required: true }
  },
  attendance: {
    workingDays: { type: Number, required: true },
    presentDays: { type: Number, required: true },
    absentDays: { type: Number, default: 0 },
    lateDays: { type: Number, default: 0 },
    halfDays: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 },
    leaveDays: { type: Number, default: 0 },
    holidayDays: { type: Number, default: 0 },
    attendanceDetails: [{
      date: Date,
      status: String,
      clockIn: Date,
      clockOut: Date,
      totalHours: Number,
      overtimeHours: Number,
      lateMinutes: Number,
      withinGeofence: Boolean,
      riskScore: Number
    }]
  },
  calculationMetadata: {
    basis: { type: String, enum: ['working_days', 'calendar_days', 'fixed_monthly'] },
    eligibleWorkingDays: Number,
    excludedDays: [{
      date: Date,
      reason: String
    }],
    dailyRate: Number,
    calendarDays: Number,
    sundayExclusionEnabled: Boolean,
    calculationDate: Date
  },
  status: {
    type: String,
    enum: ['draft', 'calculated', 'approved', 'processed', 'paid'],
    default: 'draft'
  },
  payment: {
    method: { type: String, enum: ['bank-transfer', 'cash', 'cheque'], default: 'bank-transfer' },
    bankAccount: {
      bankName: String,
      accountNumber: String,
      accountName: String,
      routingNumber: String
    },
    paymentDate: Date,
    transactionId: String,
    receipt: String
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: Date,
  notes: String
}, {
  timestamps: true
});

// Calculate totals
payrollSchema.methods.calculateTotals = function() {
  // Calculate gross earnings
  this.totals.grossEarnings = 
    this.earnings.basicSalary +
    this.earnings.overtime +
    this.earnings.bonuses +
    this.earnings.allowances.housing +
    this.earnings.allowances.transport +
    this.earnings.allowances.medical +
    this.earnings.allowances.other +
    this.earnings.commissions +
    this.earnings.otherEarnings;

  // Calculate total deductions
  this.totals.totalDeductions = 
    this.deductions.tax +
    this.deductions.socialSecurity +
    this.deductions.healthInsurance +
    this.deductions.pension +
    this.deductions.loan +
    this.deductions.advances +
    this.deductions.absences +
    this.deductions.latePenalties +
    this.deductions.otherDeductions;

  // Calculate net pay
  this.totals.netPay = this.totals.grossEarnings - this.totals.totalDeductions;
};

// Calculate payroll based on attendance data
payrollSchema.methods.calculateFromAttendance = function(attendanceData, employeeData, payrollConfig = null) {
  // Initialize attendance counts
  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;
  let halfDays = 0;
  let leaveDays = 0;
  let holidayDays = 0;
  let totalOvertimeHours = 0;
  let totalLateMinutes = 0;
  const attendanceDetails = [];

  // Get payroll configuration or use defaults
  const config = payrollConfig || {
    sundayExclusion: { enabled: true },
    salaryCalculation: { basis: 'working_days', overtimeRate: 1.5 },
    absenceDeductionRules: { 
      deductForUnapprovedAbsences: true,
      deductForApprovedLeave: false,
      halfDayDeductionRate: 0.5,
      lateDeductionRate: 0,
      latePenaltyPerMinute: 0.5, // $0.50 per minute late
      latePenaltyMinimum: 10, // $10 minimum penalty
      maxLatePenaltyPerDay: 50 // $50 maximum penalty per day
    }
  };

  // Calculate working days for the period (excluding Sundays if enabled)
  const periodStart = new Date(this.payPeriod.startDate);
  const periodEnd = new Date(this.payPeriod.endDate);
  let eligibleWorkingDays = 0;
  let excludedDays = [];
  let sundayCount = 0;

  for (let date = new Date(periodStart); date <= periodEnd; date.setDate(date.getDate() + 1)) {
    const dayOfWeek = date.getDay();
    
    // Check if this day should be excluded
    let isExcluded = false;
    let exclusionReason = '';
    
    if (config.sundayExclusion.enabled && dayOfWeek === 0) {
      isExcluded = true;
      exclusionReason = 'Sunday';
      sundayCount++;
    }
    
    if (!isExcluded) {
      eligibleWorkingDays++;
    } else {
      excludedDays.push({
        date: new Date(date),
        reason: exclusionReason
      });
    }
  }

  // Enhanced attendance processing with detailed tracking
  const monthlyLateRecords = new Map(); // Track late arrivals per month
  
  attendanceData.forEach(record => {
    const recordDate = new Date(record.date);
    const dayOfWeek = recordDate.getDay();
    
    // Skip Sundays from attendance calculation if Sunday exclusion is enabled
    if (config.sundayExclusion.enabled && dayOfWeek === 0) {
      return;
    }

    // Enhanced attendance detail tracking
    const detail = {
      date: record.date,
      status: record.status,
      clockIn: record.clockIn?.time,
      clockOut: record.clockOut?.time,
      totalHours: record.totalHours || 0,
      overtimeHours: record.overtimeHours || 0,
      lateMinutes: record.shiftDetails?.lateMinutes || 0,
      withinGeofence: record.geofencing?.withinGeofence || false,
      riskScore: record.riskAssessment?.riskScore || 0,
      shiftDetails: record.shiftDetails || {},
      geofencing: record.geofencing || {},
      monthlyLateCount: 0 // Will be populated below
    };

    // Track monthly late arrivals for penalty calculation
    if (record.status === 'late' || (record.shiftDetails?.lateMinutes || 0) > 0) {
      const monthKey = `${recordDate.getFullYear()}-${recordDate.getMonth()}`;
      if (!monthlyLateRecords.has(monthKey)) {
        monthlyLateRecords.set(monthKey, []);
      }
      monthlyLateRecords.get(monthKey).push({
        date: recordDate,
        lateMinutes: record.shiftDetails?.lateMinutes || 0
      });
      detail.monthlyLateCount = monthlyLateRecords.get(monthKey).length;
    }

    attendanceDetails.push(detail);

    // Enhanced attendance counting with better logic
    switch (record.status) {
      case 'present':
        presentDays++;
        break;
      case 'absent':
        absentDays++;
        break;
      case 'late':
        lateDays++;
        presentDays++; // Late is still considered present
        break;
      case 'half-day':
        halfDays++;
        presentDays += 0.5; // Half day counts as half present
        break;
      case 'leave':
        leaveDays++;
        // Only count as absent for deduction if configured
        if (config.absenceDeductionRules.deductForApprovedLeave) {
          absentDays++;
        }
        break;
      case 'holiday':
        holidayDays++;
        break;
    }

    totalOvertimeHours += record.overtimeHours || 0;
    totalLateMinutes += record.shiftDetails?.lateMinutes || 0;
  });

  // Update attendance summary with enhanced data
  this.attendance = {
    workingDays: eligibleWorkingDays, // Use calculated working days (excluding Sundays)
    presentDays: Math.round(presentDays * 10) / 10, // Round to 1 decimal
    absentDays,
    lateDays,
    halfDays,
    overtimeHours: Math.round(totalOvertimeHours * 100) / 100, // Round to 2 decimals
    leaveDays,
    holidayDays,
    attendanceDetails,
    sundayCount,
    totalLateMinutes,
    monthlyLateRecords: Object.fromEntries(monthlyLateRecords)
  };

  // Enhanced salary calculation with multiple basis options
  let dailyRate = 0;
  let calculatedBasicSalary = 0;

  if (config.salaryCalculation.basis === 'working_days') {
    // Calculate based on actual working days (excluding Sundays)
    dailyRate = eligibleWorkingDays > 0 ? (employeeData.employment?.salary || 0) / eligibleWorkingDays : 0;
    calculatedBasicSalary = dailyRate * this.attendance.presentDays;
  } else if (config.salaryCalculation.basis === 'calendar_days') {
    // Calculate based on calendar days
    const totalCalendarDays = Math.ceil((periodEnd - periodStart) / (1000 * 60 * 60 * 24)) + 1;
    dailyRate = totalCalendarDays > 0 ? (employeeData.employment?.salary || 0) / totalCalendarDays : 0;
    calculatedBasicSalary = dailyRate * this.attendance.presentDays;
  } else {
    // Fixed monthly salary (traditional approach)
    calculatedBasicSalary = employeeData.employment?.salary || 0;
    dailyRate = eligibleWorkingDays > 0 ? (employeeData.employment?.salary || 0) / eligibleWorkingDays : 0;
  }

  this.earnings.basicSalary = Math.round(calculatedBasicSalary);

  // Enhanced overtime calculation
  if (this.attendance.overtimeHours > 0) {
    const hourlyRate = dailyRate / 8; // Assuming 8-hour work day
    const overtimeRate = config.salaryCalculation?.overtimeRate || 1.5;
    this.earnings.overtime = Math.round(hourlyRate * overtimeRate * this.attendance.overtimeHours);
  }

  // Enhanced absence deduction calculation
  let absentDaysDeduction = 0;
  
  if (config.absenceDeductionRules.deductForUnapprovedAbsences) {
    absentDaysDeduction = Math.round(dailyRate * this.attendance.absentDays);
  }
  
  // Enhanced half-day deductions
  if (this.attendance.halfDays > 0) {
    const halfDayRate = dailyRate * (config.absenceDeductionRules?.halfDayDeductionRate || 0.5);
    absentDaysDeduction += Math.round(halfDayRate * this.attendance.halfDays);
  }
  
  this.deductions.absences = absentDaysDeduction;

  // Enhanced late penalty calculation with multiple strategies
  let latePenaltyAmount = 0;
  
  if (config.absenceDeductionRules?.lateDeductionRate > 0) {
    // Percentage-based penalty
    const latePenaltyRate = dailyRate * config.absenceDeductionRules.lateDeductionRate;
    latePenaltyAmount = Math.round(latePenaltyRate * this.attendance.lateDays);
  } else {
    // Enhanced minute-based penalty calculation
    const perMinutePenalty = config.absenceDeductionRules?.latePenaltyPerMinute || 0.5;
    const minimumPenalty = config.absenceDeductionRules?.latePenaltyMinimum || 10;
    const maxPenaltyPerDay = config.absenceDeductionRules?.maxLatePenaltyPerDay || 50;
    
    // Calculate penalty based on total late minutes
    const minuteBasedPenalty = totalLateMinutes * perMinutePenalty;
    
    // Apply minimum penalty if any lateness occurred
    if (this.attendance.lateDays > 0 && minuteBasedPenalty < minimumPenalty) {
      latePenaltyAmount = minimumPenalty;
    } else {
      latePenaltyAmount = Math.min(minuteBasedPenalty, maxPenaltyPerDay * this.attendance.lateDays);
    }
    
    // Additional penalty for excessive late arrivals (more than 3 per month)
    monthlyLateRecords.forEach((lateRecords, monthKey) => {
      if (lateRecords.length > 3) {
        const excessLateCount = lateRecords.length - 3;
        const excessPenalty = excessLateCount * 20; // $20 per excess late arrival
        latePenaltyAmount += excessPenalty;
      }
    });
  }
  
  this.deductions.latePenalties = Math.round(latePenaltyAmount);

  // Enhanced calculation metadata for transparency
  this.calculationMetadata = {
    basis: config.salaryCalculation.basis,
    eligibleWorkingDays,
    excludedDays,
    sundayCount,
    dailyRate: Math.round(dailyRate * 100) / 100,
    calendarDays: Math.ceil((periodEnd - periodStart) / (1000 * 60 * 60 * 24)) + 1,
    sundayExclusionEnabled: config.sundayExclusion.enabled,
    calculationDate: new Date(),
    attendanceSummary: {
      totalRecords: attendanceData.length,
      processedRecords: attendanceDetails.length,
      excludedRecords: attendanceData.length - attendanceDetails.length
    },
    deductionBreakdown: {
      absentDaysDeduction,
      halfDayDeduction: this.attendance.halfDays > 0 ? Math.round(dailyRate * (config.absenceDeductionRules?.halfDayDeductionRate || 0.5) * this.attendance.halfDays) : 0,
      latePenaltyAmount,
      totalLateMinutes,
      monthlyLateRecords: Object.fromEntries(monthlyLateRecords)
    },
    configuration: {
      overtimeRate: config.salaryCalculation?.overtimeRate || 1.5,
      latePenaltyPerMinute: config.absenceDeductionRules?.latePenaltyPerMinute || 0.5,
      minimumLatePenalty: config.absenceDeductionRules?.latePenaltyMinimum || 10,
      maxLatePenaltyPerDay: config.absenceDeductionRules?.maxLatePenaltyPerDay || 50
    }
  };

  // Recalculate totals
  this.calculateTotals();
};

// Generate payslip data
payrollSchema.methods.generatePayslip = function() {
  return {
    employee: this.employee,
    payPeriod: this.payPeriod,
    earnings: {
      basicSalary: this.earnings.basicSalary,
      overtime: this.earnings.overtime,
      bonuses: this.earnings.bonuses,
      allowances: this.earnings.allowances,
      commissions: this.earnings.commissions,
      otherEarnings: this.earnings.otherEarnings,
      totalGross: this.totals.grossEarnings
    },
    deductions: {
      tax: this.deductions.tax,
      socialSecurity: this.deductions.socialSecurity,
      healthInsurance: this.deductions.healthInsurance,
      pension: this.deductions.pension,
      loan: this.deductions.loan,
      advances: this.deductions.advances,
      absences: this.deductions.absences,
      latePenalties: this.deductions.latePenalties,
      otherDeductions: this.deductions.otherDeductions,
      totalDeductions: this.totals.totalDeductions
    },
    attendance: this.attendance,
    totals: this.totals,
    payment: this.payment,
    status: this.status,
    generatedAt: new Date()
  };
};

// Index for unique employee-payPeriod combination
payrollSchema.index({ employee: 1, 'payPeriod.startDate': 1, 'payPeriod.endDate': 1 }, { unique: true });

module.exports = mongoose.model('Payroll', payrollSchema);
