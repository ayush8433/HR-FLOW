/**
 * Initialize Payroll Configuration
 * This script creates the initial payroll configuration in the database
 */

const mongoose = require('mongoose');
const PayrollConfiguration = require('./backend/src/models/PayrollConfiguration');

async function initializePayrollConfiguration() {
  try {
    // Connect to MongoDB - use the same connection as the backend
    const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow';
    await mongoose.connect(mongoUri);
    console.log('✅ Connected to MongoDB');

    // Check if configuration already exists
    const existingConfig = await PayrollConfiguration.findOne();
    if (existingConfig) {
      console.log('ℹ️ Payroll configuration already exists');
      console.log('📊 Current configuration:');
      console.log(`   Sunday Exclusion: ${existingConfig.sundayExclusion?.enabled ? 'Enabled' : 'Disabled'}`);
      console.log(`   Calculation Basis: ${existingConfig.salaryCalculation?.basis}`);
      console.log(`   Automated Processing: ${existingConfig.automatedProcessing?.enabled ? 'Enabled' : 'Disabled'}`);
      return;
    }

    // Create default configuration
    const defaultConfig = new PayrollConfiguration({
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
        enabled: false,
        processingDay: 25,
        processingTime: '23:00',
        autoApprove: false,
        notificationEmails: []
      },
      holidays: [],
      company: {
        name: 'HRFLOW Company',
        currency: 'USD',
        fiscalYearStart: 1
      },
      createdBy: null // System created
    });

    await defaultConfig.save();
    console.log('✅ Default payroll configuration created successfully');
    console.log('📊 Configuration details:');
    console.log(`   Sunday Exclusion: ${defaultConfig.sundayExclusion.enabled ? 'Enabled' : 'Disabled'}`);
    console.log(`   Calculation Basis: ${defaultConfig.salaryCalculation.basis}`);
    console.log(`   Overtime Rate: ${defaultConfig.salaryCalculation.overtimeRate}x`);
    console.log(`   Automated Processing: ${defaultConfig.automatedProcessing.enabled ? 'Enabled' : 'Disabled'}`);

  } catch (error) {
    console.error('❌ Error initializing payroll configuration:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
  }
}

// Run the initialization
if (require.main === module) {
  initializePayrollConfiguration();
}

module.exports = initializePayrollConfiguration;
