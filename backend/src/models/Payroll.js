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
payrollSchema.methods.calculateFromAttendance = function(attendanceData, employeeData) {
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

  // Calculate daily attendance statistics
  attendanceData.forEach(record => {
    const detail = {
      date: record.date,
      status: record.status,
      clockIn: record.clockIn?.time,
      clockOut: record.clockOut?.time,
      totalHours: record.totalHours || 0,
      overtimeHours: record.overtimeHours || 0,
      lateMinutes: record.shiftDetails?.lateMinutes || 0,
      withinGeofence: record.geofencing?.withinGeofence || false,
      riskScore: record.riskAssessment?.riskScore || 0
    };

    attendanceDetails.push(detail);

    // Count different attendance types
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
        break;
      case 'holiday':
        holidayDays++;
        break;
    }

    totalOvertimeHours += record.overtimeHours || 0;
    totalLateMinutes += record.shiftDetails?.lateMinutes || 0;
  });

  // Update attendance summary
  this.attendance = {
    workingDays: attendanceData.length,
    presentDays: Math.round(presentDays * 10) / 10, // Round to 1 decimal
    absentDays,
    lateDays,
    halfDays,
    overtimeHours: Math.round(totalOvertimeHours * 100) / 100, // Round to 2 decimals
    leaveDays,
    holidayDays,
    attendanceDetails
  };

  // Calculate basic salary based on attendance
  const dailyRate = employeeData.employment?.salary / this.attendance.workingDays || 0;
  const attendanceRatio = this.attendance.presentDays / this.attendance.workingDays;
  
  // Adjust basic salary based on attendance
  this.earnings.basicSalary = Math.round(employeeData.employment?.salary * attendanceRatio);

  // Calculate overtime pay (1.5x hourly rate for overtime)
  if (this.attendance.overtimeHours > 0) {
    const hourlyRate = dailyRate / 8; // Assuming 8-hour work day
    this.earnings.overtime = Math.round(hourlyRate * 1.5 * this.attendance.overtimeHours);
  }

  // Calculate absence deductions
  const absentDaysDeduction = Math.round(dailyRate * this.attendance.absentDays);
  this.deductions.absences = absentDaysDeduction;

  // Calculate late penalties (example: $10 per late arrival or per 30 minutes late)
  const latePenaltyRate = 10; // $10 per late day
  const additionalLatePenalty = Math.floor(totalLateMinutes / 30) * 5; // $5 per 30 minutes late
  this.deductions.latePenalties = Math.round(latePenaltyRate * this.attendance.lateDays + additionalLatePenalty);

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
