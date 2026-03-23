// Test the enhanced late detection logic without requiring a running server
const { validateWorkingHours, OFFICE_CONFIG } = require('../backend/src/middleware/attendanceValidation');

console.log('🔍 Testing Enhanced Late Detection Logic');
console.log('========================================\n');

let testsPassed = 0;
let testsTotal = 0;

function runTest(testName, testFunction) {
  testsTotal++;
  try {
    const result = testFunction();
    if (result.passed) {
      console.log(`✅ ${testName}: ${result.message}`);
      testsPassed++;
    } else {
      console.log(`❌ ${testName}: ${result.message}`);
      if (result.details) console.log('   Details:', result.details);
    }
  } catch (error) {
    console.log(`❌ ${testName}: Test failed with error - ${error.message}`);
  }
}

// Test 1: Test on-time clock-in (within grace period)
runTest('On-time Clock-in (Grace Period)', () => {
  // Test clocking in at 7:10 PM (within 15-minute grace period for night shift)
  const testTime = new Date();
  testTime.setHours(19, 10, 0, 0); // 7:10 PM
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.night);
  
  return {
    passed: result.isValid && result.isWithinGracePeriod && !result.isLate && result.lateMinutes === 0,
    message: result.isValid && result.isWithinGracePeriod ? 
      'Correctly identified on-time clock-in within grace period' :
      'Failed to identify on-time clock-in',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 2: Test late clock-in (after grace period)
runTest('Late Clock-in (After Grace Period)', () => {
  // Test clocking in at 7:20 PM (20 minutes after shift start, 5 minutes late)
  const testTime = new Date();
  testTime.setHours(19, 20, 0, 0); // 7:20 PM
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.night);
  
  return {
    passed: result.isValid && !result.isWithinGracePeriod && result.isLate && result.lateMinutes === 5,
    message: result.isValid && result.isLate ?
      'Correctly identified late clock-in with proper minute calculation' :
      'Failed to identify late clock-in',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 3: Test very late clock-in
runTest('Very Late Clock-in', () => {
  // Test clocking in at 8:30 PM (1.5 hours after shift start, 75 minutes late)
  const testTime = new Date();
  testTime.setHours(20, 30, 0, 0); // 8:30 PM
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.night);
  
  return {
    passed: result.isValid && !result.isWithinGracePeriod && result.isLate && result.lateMinutes === 75,
    message: result.isValid && result.isLate && result.lateMinutes === 75 ?
      'Correctly identified very late clock-in with accurate minute calculation' :
      'Failed to identify very late clock-in',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 4: Test overnight shift late detection
runTest('Overnight Shift Late Detection', () => {
  // Test clocking in at 1:00 AM (6 hours after 7:00 PM start, 345 minutes late)
  const testTime = new Date();
  testTime.setHours(1, 0, 0, 0); // 1:00 AM next day
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.night);
  
  return {
    passed: result.isValid && !result.isWithinGracePeriod && result.isLate && result.lateMinutes === 345,
    message: result.isValid && result.isLate ?
      'Correctly identified late clock-in for overnight shift' :
      'Failed to identify overnight late clock-in',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 5: Test day shift late detection
runTest('Day Shift Late Detection', () => {
  // Test clocking in at 10:00 AM (30 minutes after 9:30 AM start, 15 minutes late)
  const testTime = new Date();
  testTime.setHours(10, 0, 0, 0); // 10:00 AM
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.day);
  
  return {
    passed: result.isValid && !result.isWithinGracePeriod && result.isLate && result.lateMinutes === 15,
    message: result.isValid && result.isLate ?
      'Correctly identified day shift late clock-in' :
      'Failed to identify day shift late clock-in',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 6: Test exact grace period boundary
runTest('Grace Period Boundary Test', () => {
  // Test clocking in at exactly 7:15 PM (exactly at grace period end)
  const testTime = new Date();
  testTime.setHours(19, 15, 0, 0); // 7:15 PM
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.night);
  
  return {
    passed: result.isValid && result.isWithinGracePeriod && !result.isLate && result.lateMinutes === 0,
    message: result.isWithinGracePeriod ?
      'Correctly handled exact grace period boundary' :
      'Failed to handle grace period boundary correctly',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 7: Test one minute after grace period
runTest('One Minute After Grace Period', () => {
  // Test clocking in at 7:16 PM (1 minute after grace period)
  const testTime = new Date();
  testTime.setHours(19, 16, 0, 0); // 7:16 PM
  
  const result = validateWorkingHours(testTime, OFFICE_CONFIG.shifts.night);
  
  return {
    passed: result.isValid && !result.isWithinGracePeriod && result.isLate && result.lateMinutes === 1,
    message: result.isLate && result.lateMinutes === 1 ?
      'Correctly identified 1 minute late' :
      'Failed to identify minimal lateness',
    details: {
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate,
      lateMinutes: result.lateMinutes
    }
  };
});

// Test 8: Test office configuration
runTest('Office Configuration Validation', () => {
  const config = OFFICE_CONFIG;
  
  const hasNightShift = config.shifts && config.shifts.night;
  const hasDayShift = config.shifts && config.shifts.day;
  const hasLatePolicy = config.latePolicy;
  const correctGracePeriod = config.shifts.night.gracePeriod === 15;
  const correctLatePolicy = config.latePolicy.maxLateEntriesPerMonth === 3;
  
  return {
    passed: hasNightShift && hasDayShift && hasLatePolicy && correctGracePeriod && correctLatePolicy,
    message: hasNightShift && hasDayShift && hasLatePolicy ?
      'Office configuration is properly set up' :
      'Office configuration missing or incorrect',
    details: {
      hasNightShift,
      hasDayShift,
      hasLatePolicy,
      gracePeriod: config.shifts?.night?.gracePeriod,
      maxLateEntries: config.latePolicy?.maxLateEntriesPerMonth
    }
  };
});

// Print summary
console.log('\n📋 Test Results Summary');
console.log('=======================');
console.log(`Total Tests: ${testsTotal}`);
console.log(`Passed: ${testsPassed}`);
console.log(`Failed: ${testsTotal - testsPassed}`);
console.log(`Success Rate: ${((testsPassed / testsTotal) * 100).toFixed(1)}%`);

if (testsPassed === testsTotal) {
  console.log('\n🎉 All tests passed! Enhanced late detection logic is working correctly.');
} else {
  console.log('\n⚠️ Some tests failed. Please review the implementation.');
}

// Test warning message generation logic
console.log('\n🔊 Testing Warning Message Generation');
console.log('====================================');

// Test warning generation scenarios
const warningScenarios = [
  { lateMinutes: 5, monthlyLateCount: 0, salaryDeductionActive: false, expected: 'policy_warning' },
  { lateMinutes: 10, monthlyLateCount: 1, salaryDeductionActive: false, expected: 'progressive_warning' },
  { lateMinutes: 20, monthlyLateCount: 2, salaryDeductionActive: false, expected: 'final_warning' },
  { lateMinutes: 15, monthlyLateCount: 3, salaryDeductionActive: true, expected: 'deduction_active' },
  { lateMinutes: 0, monthlyLateCount: 0, salaryDeductionActive: false, expected: 'none' }
];

// Simulate warning generation logic (from the controller)
const generateLateWarning = (lateMinutes, monthlyLateCount, salaryDeductionActive) => {
  const warnings = [];
  
  // Immediate late warning
  if (lateMinutes > 0) {
    warnings.push({
      type: 'late_arrival',
      message: `You are ${lateMinutes}+ minutes late`,
      severity: 'warning'
    });
  }
  
  // Policy warnings based on monthly count
  if (monthlyLateCount === 0) {
    warnings.push({
      type: 'policy_warning',
      message: 'Please note that 3 late arrivals per month will result in 50% salary deduction for 4 days',
      severity: 'info'
    });
  } else if (monthlyLateCount === 1) {
    warnings.push({
      type: 'progressive_warning',
      message: 'You are late again. This is your 2nd late arrival this month. One more late arrival will trigger salary deduction.',
      severity: 'warning'
    });
  } else if (monthlyLateCount === 2) {
    warnings.push({
      type: 'final_warning',
      message: 'This is your 3rd late arrival this month. Salary deduction (50% for 4 days) will be applied to all days this month.',
      severity: 'error'
    });
  } else if (monthlyLateCount >= 3) {
    warnings.push({
      type: 'deduction_active',
      message: 'Salary deduction is already applied for this month. Please maintain punctuality.',
      severity: 'error'
    });
  }
  
  return warnings;
};

warningScenarios.forEach((scenario, index) => {
  const warnings = generateLateWarning(scenario.lateMinutes, scenario.monthlyLateCount, scenario.salaryDeductionActive);
  const hasExpectedType = warnings.some(w => w.type === scenario.expected);
  
  console.log(`${hasExpectedType ? '✅' : '❌'} Scenario ${index + 1}: ${scenario.expected} - ${warnings.length} warning(s) generated`);
  
  if (warnings.length > 0) {
    warnings.forEach(warning => {
      console.log(`   - ${warning.type}: ${warning.message}`);
    });
  }
});

console.log('\n✨ Enhanced late detection system validation complete!');
