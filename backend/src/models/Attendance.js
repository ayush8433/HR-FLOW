const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  clockIn: {
    time: Date,
    location: {
      latitude: Number,
      longitude: Number,
      address: String,
      accuracy: Number,
      timestamp: Date
    },
    device: String,
    ip: String
  },
  clockOut: {
    time: Date,
    location: {
      latitude: Number,
      longitude: Number,
      address: String,
      accuracy: Number,
      timestamp: Date
    },
    device: String,
    ip: String
  },
  // Authentication tracking
  authentication: {
    deviceFingerprint: String,
    ipAddress: String,
    browserInfo: String,
    location: {
      latitude: Number,
      longitude: Number,
      accuracy: Number,
      timestamp: Date
    },
    networkInfo: {
      wifiSSID: String,
      connectionType: String,
      ipRange: String
    },
    validationResults: {
      ipValid: Boolean,
      locationValid: Boolean,
      networkValid: Boolean,
      timeValid: Boolean,
      withinGracePeriod: Boolean
    }
  },
  // Geofencing data
  geofencing: {
    officeLocation: {
      latitude: { type: Number, default: 28.623680687199343 },
      longitude: { type: Number, default: 77.37996646488854 }
    },
    radius: { type: Number, default: 100 },
    distanceFromOffice: Number,
    withinGeofence: Boolean
  },
  // Working hours tracking
  shiftDetails: {
    scheduledStart: { type: String, default: "19:00" },
    scheduledEnd: { type: String, default: "04:00" },
    actualClockIn: Date,
    actualClockOut: Date,
    gracePeriodEnd: { type: String, default: "19:15" },
    gracePeriodMinutes: { type: Number, default: 15 },
    isLate: Boolean,
    lateMinutes: Number,
    overtimeStart: { type: String, default: "04:00" },
    overtimeHours: Number
  },
  // Shift assignment tracking
  assignedShift: {
    type: String,
    enum: ['day', 'night', 'flexible'],
    default: 'flexible'
  },
  actualShift: {
    type: String,
    enum: ['day', 'night']
  },
  earlyClockIn: {
    type: Boolean,
    default: false
  },
  earlyClockInMinutes: {
    type: Number,
    default: 0
  },
  // Shift type tracking for work duration validation
  shiftType: {
    type: String,
    enum: ['day', 'night'],
    required: true
  },
  shiftInfo: {
    name: String,
    start: String,
    end: String,
    gracePeriod: Number
  },
  // Late arrival tracking
  lateArrivalTracking: {
    isLateArrival: { type: Boolean, default: false },
    lateMinutes: { type: Number, default: 0 },
    monthlyLateCount: { type: Number, default: 0 },
    maxAllowedLatePerMonth: { type: Number, default: 3 },
    salaryDeductionApplied: { type: Boolean, default: false },
    salaryDeductionPercentage: { type: Number, default: 50 },
    deductionAmount: { type: Number, default: 0 },
    lateArrivalDate: Date,
    notificationSent: { type: Boolean, default: false }
  },
  // Risk assessment
  riskAssessment: {
    riskScore: Number,
    requiresReview: Boolean,
    riskFactors: [String],
    validationMethod: { type: String, enum: ["gps", "wifi", "ip", "fallback"] }
  },
  breaks: [{
    startTime: Date,
    endTime: Date,
    type: { type: String, enum: ['lunch', 'coffee', 'other'] },
    duration: Number
  }],
  totalHours: Number,
  overtimeHours: Number,
  // Work duration validation tracking
  workDuration: {
    durationMs: Number,
    durationHours: Number,
    durationMinutes: Number,
    formattedDuration: String,
    minimumHours: { type: Number, default: 9 },
    isMinimumDurationMet: { type: Boolean, default: false },
    durationShortfall: Number,
    expectedClockOutTime: Date,
    isEarlyClockOut: { type: Boolean, default: false },
    earlyClockOutMinutes: { type: Number, default: 0 },
    shouldBlockClockOut: { type: Boolean, default: false }
  },
  workDurationWarnings: [{
    type: { type: String, enum: ['insufficient_duration', 'early_clock_out_warning', 'minimum_met_warning'] },
    message: String,
    severity: { type: String, enum: ['info', 'warning', 'error'] },
    shortfallHours: Number,
    timestamp: { type: Date, default: Date.now }
  }],
  status: {
    type: String,
    enum: ['present', 'absent', 'late', 'half-day', 'holiday', 'leave', 'incomplete_shift'],
    default: 'present'
  },
  notes: String,
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: Date,
  // Absent detection tracking
  absentDetection: {
    isAutoMarked: { type: Boolean, default: false },
    detectedAt: Date,
    detectionJobId: String,
    originalStatus: { type: String, default: 'present' }
  },
  // Auto clock-out tracking
  autoClockOut: {
    isAutoClockedOut: { type: Boolean, default: false },
    autoClockOutTime: Date,
    autoClockOutJobId: String,
    reason: { type: String, default: 'Automatic clock-out after shift end' }
  },
  // Manual override tracking
  manualOverride: {
    overriddenBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    overriddenAt: Date,
    originalStatus: String,
    newStatus: String,
    reason: String,
    notes: String,
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date
  }
}, {
  timestamps: true
});

// Compound index for unique employee-date combination
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

// Calculate total hours and overtime
attendanceSchema.methods.calculateHours = function() {
  if (this.clockIn.time && this.clockOut.time) {
    const totalMs = this.clockOut.time - this.clockIn.time;
    this.totalHours = totalMs / (1000 * 60 * 60);
    
    // Calculate break time
    let breakTime = 0;
    this.breaks.forEach(breakItem => {
      if (breakItem.startTime && breakItem.endTime) {
        breakTime += (breakItem.endTime - breakItem.startTime) / (1000 * 60 * 60);
      }
    });
    
    this.totalHours -= breakTime;
    
    // Calculate overtime based on shift details
    if (this.shiftDetails && this.shiftDetails.scheduledEnd) {
      const [scheduledEndHour, scheduledEndMinute] = this.shiftDetails.scheduledEnd.split(':').map(Number);
      const scheduledEndTime = new Date(this.clockIn.time);
      scheduledEndTime.setHours(scheduledEndHour, scheduledEndMinute, 0, 0);
      
      // Handle next day case (e.g., 04:00 AM)
      if (scheduledEndTime < this.clockIn.time) {
        scheduledEndTime.setDate(scheduledEndTime.getDate() + 1);
      }
      
      const standardMs = scheduledEndTime - this.clockIn.time;
      const standardHours = standardMs / (1000 * 60 * 60);
      this.overtimeHours = Math.max(0, this.totalHours - standardHours);
      
      // Update shift details
      this.shiftDetails.actualClockIn = this.clockIn.time;
      this.shiftDetails.actualClockOut = this.clockOut.time;
      this.shiftDetails.overtimeHours = this.overtimeHours;
      
      // Check if late
      if (this.shiftDetails.gracePeriodEnd) {
        const [graceHour, graceMinute] = this.shiftDetails.gracePeriodEnd.split(':').map(Number);
        const graceEndTime = new Date(this.clockIn.time);
        graceEndTime.setHours(graceHour, graceMinute, 0, 0);
        
        if (this.clockIn.time > graceEndTime) {
          this.shiftDetails.isLate = true;
          this.shiftDetails.lateMinutes = Math.floor((this.clockIn.time - graceEndTime) / (1000 * 60));
          this.status = 'late';
        }
      }
    } else {
      // Fallback to 8 hours standard
      this.overtimeHours = Math.max(0, this.totalHours - 8);
    }
  }
};

// Calculate distance from office for geofencing
attendanceSchema.methods.calculateDistanceFromOffice = function() {
  if (this.authentication && this.authentication.location && 
      this.authentication.location.latitude && this.authentication.location.longitude) {
    
    const officeLat = this.geofencing.officeLocation.latitude;
    const officeLng = this.geofencing.officeLocation.longitude;
    const userLat = this.authentication.location.latitude;
    const userLng = this.authentication.location.longitude;
    
    // Haversine formula
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (officeLat * Math.PI) / 180;
    const φ2 = (userLat * Math.PI) / 180;
    const Δφ = ((userLat - officeLat) * Math.PI) / 180;
    const Δλ = ((userLng - officeLng) * Math.PI) / 180;
    
    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    
    this.geofencing.distanceFromOffice = R * c;
    this.geofencing.withinGeofence = this.geofencing.distanceFromOffice <= this.geofencing.radius;
  }
};

// Calculate risk score based on validation results
attendanceSchema.methods.calculateRiskScore = function() {
  let riskScore = 0;
  const riskFactors = [];
  
  if (this.authentication && this.authentication.validationResults) {
    const validation = this.authentication.validationResults;
    
    if (!validation.locationValid) {
      riskScore += 30;
      riskFactors.push('invalid_location');
    }
    
    if (!validation.networkValid) {
      riskScore += 25;
      riskFactors.push('invalid_network');
    }
    
    if (!validation.ipValid) {
      riskScore += 20;
      riskFactors.push('invalid_ip');
    }
    
    if (!validation.timeValid) {
      riskScore += 15;
      riskFactors.push('invalid_time');
    }
    
    if (validation.withinGracePeriod) {
      riskScore += 5;
      riskFactors.push('grace_period');
    }
  }
  
  if (this.geofencing && !this.geofencing.withinGeofence) {
    riskScore += 35;
    riskFactors.push('outside_geofence');
  }
  
  this.riskAssessment = {
    riskScore,
    requiresReview: riskScore > 50,
    riskFactors,
    validationMethod: this.riskAssessment?.validationMethod || 'fallback'
  }
};

// Calculate work duration validation
attendanceSchema.methods.calculateWorkDurationValidation = function() {
  if (this.clockIn.time && this.clockOut.time) {
    const { validateWorkDuration } = require('../middleware/attendanceValidation');
    
    const workDurationValidation = validateWorkDuration(
      this.clockIn.time,
      this.clockOut.time,
      this.shiftType
    );
    
    if (workDurationValidation) {
      this.workDuration = workDurationValidation;
      
      // Update status based on work duration
      if (!workDurationValidation.isMinimumDurationMet) {
        this.status = 'incomplete_shift';
      } else if (this.status === 'incomplete_shift') {
        this.status = 'present'; // Reset if now meeting minimum
      }
      
      // Add warnings if any
      if (workDurationValidation.warnings && workDurationValidation.warnings.length > 0) {
        this.workDurationWarnings = workDurationValidation.warnings;
      }
    }
  }
};

module.exports = mongoose.model('Attendance', attendanceSchema);
