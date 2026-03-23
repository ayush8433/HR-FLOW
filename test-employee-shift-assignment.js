const mongoose = require('mongoose');
const User = require('./backend/src/models/User');
const Attendance = require('./backend/src/models/Attendance');
const { detectShiftWithAssignment } = require('./backend/src/middleware/attendanceValidation');

// Test data setup
const testEmployees = [
  {
    email: 'it.employee@test.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'IT',
      lastName: 'Employee',
      phone: '1234567890'
    },
    employment: {
      department: 'IT',
      position: 'Software Engineer',
      shiftAssignment: 'day',
      shiftEligibility: ['day']
    }
  },
  {
    email: 'night.employee@test.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'Night',
      lastName: 'Employee',
      phone: '1234567891'
    },
    employment: {
      department: 'Operations',
      position: 'Night Operator',
      shiftAssignment: 'night',
      shiftEligibility: ['night']
    }
  },
  {
    email: 'flexible.employee@test.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'Flexible',
      lastName: 'Employee',
      phone: '1234567892'
    },
    employment: {
      department: 'Operations',
      position: 'General Staff',
      shiftAssignment: 'flexible',
      shiftEligibility: ['day', 'night']
    }
  }
];

// Test scenarios
const testScenarios = [
  {
    name: 'IT Employee - Day Shift (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeType: 'IT',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'IT Employee - Early Day Shift (8:30 AM)',
    time: '2024-01-15T08:30:00',
    employeeType: 'IT',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: true
  },
  {
    name: 'IT Employee - Night Shift Attempt (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeType: 'IT',
    expectedShift: 'day',
    expectedEligible: false,
    expectedEarly: false
  },
  {
    name: 'Night Employee - Night Shift (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeType: 'night',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Night Employee - Early Night Shift (6:00 PM)',
    time: '2024-01-15T18:00:00',
    employeeType: 'night',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: true
  },
  {
    name: 'Night Employee - Day Shift Attempt (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeType: 'night',
    expectedShift: 'night',
    expectedEligible: false,
    expectedEarly: false
  },
  {
    name: 'Flexible Employee - Day Shift (9:30 AM)',
    time: '2024-01-15T09:30:00',
    employeeType: 'flexible',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Flexible Employee - Night Shift (7:00 PM)',
    time: '2024-01-15T19:00:00',
    employeeType: 'flexible',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: false
  },
  {
    name: 'Flexible Employee - Early Night Shift (6:45 PM)',
    time: '2024-01-15T18:45:00',
    employeeType: 'flexible',
    expectedShift: 'night',
    expectedEligible: true,
    expectedEarly: true
  },
  {
    name: 'Flexible Employee - Early Day Shift (8:45 AM)',
    time: '2024-01-15T08:45:00',
    employeeType: 'flexible',
    expectedShift: 'day',
    expectedEligible: true,
    expectedEarly: true
  }
];

async function runTests() {
  try {
    console.log('🚀 Starting Employee Shift Assignment Tests...\n');

    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow', {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });

    // Clean up existing test data
    await User.deleteMany({ email: { $in: testEmployees.map(e => e.email) } });
    await Attendance.deleteMany({});

    // Create test employees
    const createdEmployees = [];
    for (const employeeData of testEmployees) {
      const employee = new User(employeeData);
      await employee.save();
      createdEmployees.push(employee);
      console.log(`✅ Created test employee: ${employee.profile.firstName} ${employee.profile.lastName} (${employee.employment.shiftAssignment} shift)`);
    }

    console.log('\n📋 Running Shift Detection Tests...\n');

    let passedTests = 0;
    let totalTests = testScenarios.length;

    for (const scenario of testScenarios) {
      const employee = createdEmployees.find(emp => 
        emp.employment.shiftAssignment === scenario.employeeType ||
        (scenario.employeeType === 'IT' && emp.employment.department === 'IT')
      );

      if (!employee) {
        console.log(`❌ Could not find employee for scenario: ${scenario.name}`);
        continue;
      }

      const clockInTime = new Date(scenario.time);
      const shiftDetection = detectShiftWithAssignment(clockInTime, employee);

      // Test results
      const results = {
        shiftMatch: shiftDetection.shiftType === scenario.expectedShift,
        eligibleMatch: shiftDetection.eligible === scenario.expectedEligible,
        earlyMatch: (shiftDetection.earlyClockIn || false) === scenario.expectedEarly
      };

      const passed = Object.values(results).every(result => result);

      if (passed) {
        console.log(`✅ ${scenario.name}`);
        console.log(`   Expected: ${scenario.expectedShift} shift, Eligible: ${scenario.expectedEligible}, Early: ${scenario.expectedEarly}`);
        console.log(`   Actual: ${shiftDetection.shiftType} shift, Eligible: ${shiftDetection.eligible}, Early: ${shiftDetection.earlyClockIn || false}`);
        passedTests++;
      } else {
        console.log(`❌ ${scenario.name}`);
        console.log(`   Expected: ${scenario.expectedShift} shift, Eligible: ${scenario.expectedEligible}, Early: ${scenario.expectedEarly}`);
        console.log(`   Actual: ${shiftDetection.shiftType} shift, Eligible: ${shiftDetection.eligible}, Early: ${shiftDetection.earlyClockIn || false}`);
        console.log(`   Message: ${shiftDetection.message || 'No message'}`);
      }
      console.log('');
    }

    // Test attendance record creation
    console.log('📝 Testing Attendance Record Creation...\n');
    
    const testEmployee = createdEmployees.find(emp => emp.employment.shiftAssignment === 'flexible');
    const testTime = new Date('2024-01-15T09:45:00');
    const shiftDetection = detectShiftWithAssignment(testTime, testEmployee);

    const attendance = new Attendance({
      employee: testEmployee._id,
      date: testTime,
      clockIn: {
        time: testTime,
        location: { latitude: 28.623680687199343, longitude: 77.37996646488854 },
        device: 'Test Device',
        ip: '127.0.0.1'
      },
      status: 'present',
      assignedShift: testEmployee.employment.shiftAssignment,
      actualShift: shiftDetection.shiftType,
      earlyClockIn: shiftDetection.earlyClockIn || false,
      earlyClockInMinutes: shiftDetection.earlyClockInMinutes || 0,
      shiftType: shiftDetection.shiftType,
      shiftInfo: {
        name: shiftDetection.name,
        start: shiftDetection.start,
        end: shiftDetection.end,
        gracePeriod: shiftDetection.gracePeriod
      }
    });

    await attendance.save();
    console.log('✅ Attendance record created successfully');
    console.log(`   Assigned Shift: ${attendance.assignedShift}`);
    console.log(`   Actual Shift: ${attendance.actualShift}`);
    console.log(`   Early Clock In: ${attendance.earlyClockIn}`);
    console.log(`   Early Clock In Minutes: ${attendance.earlyClockInMinutes}`);

    // Summary
    console.log('\n📊 Test Summary');
    console.log(`Total Tests: ${totalTests}`);
    console.log(`Passed: ${passedTests}`);
    console.log(`Failed: ${totalTests - passedTests}`);
    console.log(`Success Rate: ${((passedTests / totalTests) * 100).toFixed(2)}%`);

    if (passedTests === totalTests) {
      console.log('\n🎉 All tests passed! Employee shift assignment system is working correctly.');
    } else {
      console.log('\n⚠️  Some tests failed. Please review the implementation.');
    }

  } catch (error) {
    console.error('❌ Test execution failed:', error);
  } finally {
    // Clean up
    await User.deleteMany({ email: { $in: testEmployees.map(e => e.email) } });
    await Attendance.deleteMany({});
    await mongoose.disconnect();
    console.log('\n🧹 Test data cleaned up and database connection closed.');
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runTests();
}

module.exports = { runTests, testScenarios, testEmployees };
