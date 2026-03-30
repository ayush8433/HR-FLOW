const mongoose = require('mongoose');

const payrollConfigurationSchema = new mongoose.Schema({
  // Sunday exclusion settings
  sundayExclusion: {
    enabled: { type: Boolean, default: true },
    description: { type: String, default: 'Exclude Sundays from working day calculations' }
  },
  
  // Working day calculation rules
  workingDayRules: {
    excludeWeekends: { type: Boolean, default: false },
    excludeHolidays: { type: Boolean, default: true },
    customWorkingDays: [{
      day: { type: Number, min: 0, max: 6 }, // 0 = Sunday, 6 = Saturday
      isWorkingDay: { type: Boolean, default: true }
    }]
  },
  
  // Absence deduction rules
  absenceDeductionRules: {
    deductForUnapprovedAbsences: { type: Boolean, default: true },
    deductForApprovedLeave: { type: Boolean, default: false },
    halfDayDeductionRate: { type: Number, default: 0.5, min: 0, max: 1 },
    lateDeductionRate: { type: Number, default: 0, min: 0, max: 1 }
  },
  
  // Automated processing settings
  automatedProcessing: {
    enabled: { type: Boolean, default: false },
    processingDay: { type: Number, min: 1, max: 31, default: 25 }, // Day of month
    processingTime: { type: String, default: '23:00' }, // Time of day
    autoApprove: { type: Boolean, default: false },
    notificationEmails: [String]
  },
  
  // Salary calculation rules
  salaryCalculation: {
    basis: { 
      type: String, 
      enum: ['working_days', 'calendar_days', 'fixed_monthly'], 
      default: 'working_days' 
    },
    overtimeRate: { type: Number, default: 1.5, min: 1 }, // Overtime multiplier
    includeAllowancesInCalculation: { type: Boolean, default: true }
  },
  
  // Holiday configuration
  holidays: [{
    name: { type: String, required: true },
    date: { type: Date, required: true },
    isRecurring: { type: Boolean, default: false },
    deductionType: { 
      type: String, 
      enum: ['full', 'half', 'none'], 
      default: 'none' 
    }
  }],
  
  // Company-wide settings
  company: {
    name: { type: String, required: true },
    currency: { type: String, default: 'USD' },
    taxIdentification: String,
    fiscalYearStart: { type: Number, min: 1, max: 12, default: 1 }
  },
  
  // Created and updated by
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false // Made optional for system-created configurations
  },
  lastUpdatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Static method to get current configuration
payrollConfigurationSchema.statics.getCurrentConfiguration = async function() {
  try {
    console.log('🔧 [DEBUG] PayrollConfiguration.getCurrentConfiguration called');
    
    // First try to find an existing configuration
    const config = await this.findOne()
      .sort({ createdAt: -1 })
      .populate('createdBy lastUpdatedBy')
      .maxTimeMS(10000)
      .exec();
    
    if (config) {
      console.log('🔧 [DEBUG] Existing configuration found');
      return config;
    }
    
    console.log('🔧 [DEBUG] No configuration found, creating default');
    // If no configuration exists, create a default one
    const defaultConfig = await this.createDefaultConfiguration();
    return defaultConfig;
    
  } catch (error) {
    console.error('🔥 [ERROR] Error getting current configuration:', error);
    console.error('🔥 [ERROR] Error details:', {
      name: error.name,
      message: error.message,
      code: error.code
    });
    
    // Try to create a default configuration as fallback
    try {
      console.log('🔧 [DEBUG] Attempting to create default configuration as fallback');
      const defaultConfig = this.createDefaultConfiguration();
      // Return unsaved default config if save fails
      return defaultConfig;
    } catch (fallbackError) {
      console.error('🔥 [ERROR] Even fallback failed:', fallbackError);
      // Return a minimal configuration object
      return {
        sundayExclusion: { enabled: true },
        workingDayRules: {
          excludeWeekends: false,
          excludeHolidays: true,
          customWorkingDays: [
            { day: 0, isWorkingDay: false },
            { day: 1, isWorkingDay: true },
            { day: 2, isWorkingDay: true },
            { day: 3, isWorkingDay: true },
            { day: 4, isWorkingDay: true },
            { day: 5, isWorkingDay: true },
            { day: 6, isWorkingDay: true }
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
          name: 'Default Company',
          currency: 'USD',
          fiscalYearStart: 1
        },
        _fallback: true,
        _error: error.message
      };
    }
  }
};

// Static method to create default configuration
payrollConfigurationSchema.statics.createDefaultConfiguration = async function() {
  const defaultConfig = new this({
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
      name: 'Default Company',
      currency: 'USD',
      fiscalYearStart: 1
    },
    createdBy: null // Set to null for system-created configuration
  });
  
  try {
    console.log('🔧 [DEBUG] Attempting to save default configuration');
    const savedConfig = await defaultConfig.save();
    console.log('🔧 [DEBUG] Default configuration saved successfully');
    return savedConfig;
  } catch (error) {
    console.error('🔥 [ERROR] Error saving default configuration:', error);
    console.error('🔥 [ERROR] Save error details:', {
      name: error.name,
      message: error.message,
      code: error.code
    });
    // Return the unsaved config object if save fails
    console.log('🔧 [DEBUG] Returning unsaved default configuration');
    return defaultConfig;
  }
};

// Instance method to calculate working days for a period
payrollConfigurationSchema.methods.calculateWorkingDays = function(startDate, endDate) {
  const start = new Date(startDate);
  const end = new Date(endDate);
  let workingDays = 0;
  let excludedDays = [];
  
  for (let date = new Date(start); date <= end; date.setDate(date.getDate() + 1)) {
    const dayOfWeek = date.getDay();
    const isWorkingDay = this.workingDayRules.customWorkingDays.find(
      day => day.day === dayOfWeek
    )?.isWorkingDay ?? true;
    
    let isExcluded = false;
    let exclusionReason = '';
    
    // Check Sunday exclusion
    if (this.sundayExclusion.enabled && dayOfWeek === 0) {
      isExcluded = true;
      exclusionReason = 'Sunday';
    }
    // Check weekend exclusion
    else if (this.workingDayRules.excludeWeekends && (dayOfWeek === 0 || dayOfWeek === 6)) {
      isExcluded = true;
      exclusionReason = 'Weekend';
    }
    // Check custom working days
    else if (!isWorkingDay) {
      isExcluded = true;
      exclusionReason = 'Non-working day';
    }
    // Check holidays
    else if (this.workingDayRules.excludeHolidays) {
      const isHoliday = this.holidays.some(holiday => {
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
    workingDays,
    excludedDays,
    totalDays: Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1
  };
};

// Instance method to validate configuration
payrollConfigurationSchema.methods.validateConfiguration = function() {
  const errors = [];
  
  // Validate processing day
  if (this.automatedProcessing.processingDay < 1 || this.automatedProcessing.processingDay > 31) {
    errors.push('Processing day must be between 1 and 31');
  }
  
  // Validate processing time format
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(this.automatedProcessing.processingTime)) {
    errors.push('Processing time must be in HH:MM format');
  }
  
  // Validate overtime rate
  if (this.salaryCalculation.overtimeRate < 1) {
    errors.push('Overtime rate must be at least 1');
  }
  
  // Validate deduction rates
  if (this.absenceDeductionRules.halfDayDeductionRate < 0 || this.absenceDeductionRules.halfDayDeductionRate > 1) {
    errors.push('Half day deduction rate must be between 0 and 1');
  }
  
  if (this.absenceDeductionRules.lateDeductionRate < 0 || this.absenceDeductionRules.lateDeductionRate > 1) {
    errors.push('Late deduction rate must be between 0 and 1');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
};

module.exports = mongoose.model('PayrollConfiguration', payrollConfigurationSchema);
