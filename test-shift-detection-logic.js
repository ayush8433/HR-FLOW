// Simplified test for shift detection logic (no database required)
const { detectShiftWithAssignment } = require('./backend/src/middleware/attendanceValidation');

// Mock employee data
const mockEmployees = {
  itEmployee: {
    employment: {
      shiftAssignment: 'day',
      shiftEligibility: ['day'],
      department: 'IT'
    }
  },
  nightEmployee: {
    employment: {
      shiftAssignment: 'night',
      shiftEligibility: ['night'],
      department: 'Operations'
    }
  },
  flexibleEmployee: {
    employment: {
      shiftAssignment: 'flexible',
      shiftEligibility: ['day', 'night'],
      department: 'Operations'
    }
  },
  flexibleITEmployee: {
    employment: {
      shiftAssignment: 'flexible',
      shiftEligibility: ['day'], // IT department defaults to day-only
      department: 'IT'
    }
  }
};

// Test scenarios
const testScenarios = [
  {
    name: 'IT Employee - Day Shift (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeKey: 'itEmployee',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'IT Employee - Early Day Shift (8:30 AM)',
    time: '2024-01-15T08:30:00',
    employeeKey: 'itEmployee',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: true,
    expectedEarlyMinutes: 60
  },
  {
    name: 'IT Employee - Night Shift Attempt (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeKey: 'itEmployee',
    expectedShift: 'day',
    expectedEligible: false,
    expectedEarly: false
  },
  {
    name: 'Night Employee - Night Shift (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeKey: 'nightEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Night Employee - Early Night Shift (6:00 PM)',
    time: '2024-01-15T18:00:00',
    employeeKey: 'nightEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: true,
    expectedEarlyMinutes: 60
  },
  {
    name: 'Night Employee - Day Shift Attempt (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeKey: 'nightEmployee',
    expectedShift: 'night',
    expectedEligible: false,
    expectedEarly: false
  },
  {
    name: 'Flexible Employee - Day Shift (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeKey: 'flexibleEmployee',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Flexible Employee - Night Shift (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeKey: 'flexibleEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Flexible Employee - Early Night Shift (6:45 PM)',
    time: '2024-01-15T18:45:00',
    employeeKey: 'flexibleEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: true,
    expectedEarlyMinutes: 15
  },
  {
    name: 'Flexible Employee - Early Day Shift (8:45 AM)',
    time: '2024-01-15T08:45:00',
    employeeKey: 'flexibleEmployee',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: true,
    expectedEarlyMinutes: 45
  },
  {
    name: 'Flexible IT Employee - Day Shift Only (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeKey: 'flexibleITEmployee',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Flexible IT Employee - Night Shift Blocked (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeKey: 'flexibleITEmployee',
    expectedShift: 'day',
    expectedEligible: false,
    expectedEarly: false
  },
  {
    name: 'User Example - 6:45 PM Clock-in for Night Shift',
    time: '2024-01-15T18:45:00',
    employeeKey: 'nightEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: true,
    expectedEarlyMinutes: 15
  },
  {
    name: 'User Example - 6:00 PM Clock-in for Night Shift (1 hour early)',
    time: '2024-01-15T18:00:00',
    employeeKey: 'nightEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: true,
    expectedEarlyMinutes: 60
  },
  {
    name: 'User Example - 7:45 PM Clock-in for Night Shift',
    time: '2024-01-15T19:45:00',
    employeeKey: 'nightEmployee',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: false
  }
];

function runTests() {
  console.log('🚀 Starting Shift Detection Logic Tests...\n');

  let passedTests = 0;
  let totalTests = testScenarios.length;

  for (const scenario of testScenarios) {
    const employee = mockEmployees[scenario.employeeKey];
    const clockInTime = new Date(scenario.time);
    
    try {
      const shiftDetection = detectShiftWithAssignment(clockInTime, employee);

      // Test results
      const results = {
        shiftMatch: shiftDetection.shiftType === scenario.expectedShift,
        eligibleMatch: shiftDetection.eligible === scenario.expectedEligible,
        earlyMatch: (shiftDetection.earlyClockIn || false) === scenario.expectedEarly
      };

      // Add early minutes check if specified
      if (scenario.expectedEarlyMinutes !== undefined) {
        results.earlyMinutesMatch = shiftDetection.earlyClockInMinutes === scenario.expectedEarlyMinutes;
      }

      const passed = Object.values(results).every(result => result);

      if (passed) {
        console.log(`✅ ${scenario.name}`);
        console.log(`   Expected: ${scenario.expectedShift} shift, Eligible: ${scenario.expectedEligible}, Early: ${scenario.expectedEarly}${scenario.expectedEarlyMinutes ? `, Early Minutes: ${scenario.expectedEarlyMinutes}` : ''}`);
        console.log(`   Actual: ${shiftDetection.shiftType} shift, Eligible: ${shiftDetection.eligible}, Early: ${shiftDetection.earlyClockIn || false}${shiftDetection.earlyClockInMinutes ? `, Early Minutes: ${shiftDetection.earlyClockInMinutes}` : ''}`);
        passedTests++;
      } else {
        console.log(`❌ ${scenario.name}`);
        console.log(`   Expected: ${scenario.expectedShift} shift, Eligible: ${scenario.expectedEligible}, Early: ${scenario.expectedEarly}${scenario.expectedEarlyMinutes ? `, Early Minutes: ${scenario.expectedEarlyMinutes}` : ''}`);
        console.log(`   Actual: ${shiftDetection.shiftType} shift, Eligible: ${shiftDetection.eligible}, Early: ${shiftDetection.earlyClockIn || false}${shiftDetection.earlyClockInMinutes ? `, Early Minutes: ${shiftDetection.earlyClockInMinutes}` : ''}`);
        if (shiftDetection.message) {
          console.log(`   Message: ${shiftDetection.message}`);
        }
        console.log(`   Results: ${JSON.stringify(results)}`);
      }
      console.log('');

    } catch (error) {
      console.log(`❌ ${scenario.name} - ERROR: ${error.message}`);
      console.log('');
    }
  }

  // Summary
  console.log('📊 Test Summary');
  console.log(`Total Tests: ${totalTests}`);
  console.log(`Passed: ${passedTests}`);
  console.log(`Failed: ${totalTests - passedTests}`);
  console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(2)}%`);

  if (passedTests === totalTests) {
    console.log('\n🎉 All tests passed! Employee shift assignment system is working correctly.');
    console.log('\n📋 Key Features Verified:');
    console.log('✅ IT employees restricted to day shift only');
    console.log('✅ Night shift employees can clock in from 6:00 PM');
    console.log('✅ Day shift employees can clock in from 8:30 AM');
    console.log('✅ Flexible employees can work both shifts');
    console.log('✅ IT department employees are day-only even with flexible assignment');
    console.log('✅ Early clock-in tracking with accurate minute calculation');
    console.log('✅ Proper shift eligibility validation');
  } else {
    console.log('\n⚠️  Some tests failed. Please review the implementation.');
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests();
}

module.exports = { runTests, testScenarios, mockEmployees };
