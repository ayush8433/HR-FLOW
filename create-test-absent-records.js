const mongoose = require('mongoose');
const Attendance = require('./backend/src/models/Attendance');
const User = require('./backend/src/models/User');

// Script to create test absent records for demonstration
async function createTestAbsentRecords() {
  try {
    console.log('🧪 Creating Test Absent Records...\n');

    // Connect to database
    if (process.env.MONGODB_URI !== 'demo') {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow-demo');
      console.log('✅ Connected to database');
    } else {
      console.log('📝 Using demo database mode');
    }

    // Get some employees to create absent records for
    const employees = await User.find({ 
      role: { $in: ['employee', 'Employee'] },
      'employment.status': 'active'
    }).limit(5);

    if (employees.length === 0) {
      console.log('❌ No employees found. Please create some employee accounts first.');
      return;
    }

    console.log(`👥 Found ${employees.length} employees to create absent records for\n`);

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const testRecords = [];

    // Create absent records for each employee
    for (let i = 0; i < employees.length; i++) {
      const employee = employees[i];
      const attendanceDate = i < 3 ? yesterday : today; // Mix of yesterday and today
      
      const attendance = new Attendance({
        employee: employee._id,
        date: attendanceDate,
        status: 'absent',
        shiftType: i % 2 === 0 ? 'night' : 'day', // Mix of shifts
        shiftInfo: {
          name: i % 2 === 0 ? 'Night Shift' : 'Day Shift',
          start: i % 2 === 0 ? '19:00' : '09:30',
          end: i % 2 === 0 ? '04:00' : '18:30',
          gracePeriod: 15
        },
        assignedShift: employee.employment?.shiftAssignment || 'flexible',
        notes: 'Automatically marked absent due to no clock-in record',
        absentDetection: {
          isAutoMarked: true,
          detectedAt: new Date(),
          detectionJobId: `test-job-${Date.now()}-${i}`,
          originalStatus: 'present'
        }
      });

      testRecords.push(attendance);
      console.log(`📝 Created absent record for: ${employee.profile.firstName} ${employee.profile.lastName} (${attendanceDate.toDateString()})`);
    }

    // Save all records
    const savedRecords = await Attendance.insertMany(testRecords);
    console.log(`\n✅ Successfully created ${savedRecords.length} absent records!`);

    // Display summary
    console.log('\n📊 Summary of Created Records:');
    savedRecords.forEach((record, index) => {
      console.log(`${index + 1}. ${record.employee?.profile?.firstName} ${record.employee?.profile?.lastName} - ${record.date.toDateString()} - ${record.shiftType} shift`);
    });

    console.log('\n🎯 Next Steps:');
    console.log('1. Start the backend server: npm start');
    console.log('2. Start the frontend: npm start (in frontend directory)');
    console.log('3. Login as Admin/HR/Manager');
    console.log('4. Navigate to Attendance > Absent Management');
    console.log('5. You should see the absent records in the override table');
    console.log('6. Try overriding some records to "present" status');

  } catch (error) {
    console.error('❌ Error creating test records:', error.message);
    console.error('Stack trace:', error.stack);
  } finally {
    // Close database connection if it was opened
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      console.log('\n🔌 Database connection closed');
    }
  }
}

// Also create a function to create some present records for comparison
async function createTestPresentRecords() {
  try {
    console.log('\n🧪 Creating Test Present Records for Comparison...\n');

    // Connect to database
    if (process.env.MONGODB_URI !== 'demo') {
      await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow-demo');
    }

    // Get some employees
    const employees = await User.find({ 
      role: { $in: ['employee', 'Employee'] },
      'employment.status': 'active'
    }).limit(3);

    if (employees.length === 0) {
      console.log('❌ No employees found.');
      return;
    }

    const today = new Date();
    const presentRecords = [];

    // Create present records with clock-in/clock-out
    for (let i = 0; i < employees.length; i++) {
      const employee = employees[i];
      
      // Create clock-in and clock-out times
      const clockInTime = new Date(today);
      clockInTime.setHours(19, 30 + i, 0, 0); // 7:30 PM, 7:31 PM, 7:32 PM
      
      const clockOutTime = new Date(clockInTime);
      clockOutTime.setHours(clockInTime.getHours() + 8); // 8 hours later

      const attendance = new Attendance({
        employee: employee._id,
        date: today,
        status: i === 1 ? 'late' : 'present', // One late record
        shiftType: 'night',
        shiftInfo: {
          name: 'Night Shift',
          start: '19:00',
          end: '04:00',
          gracePeriod: 15
        },
        assignedShift: employee.employment?.shiftAssignment || 'flexible',
        clockIn: {
          time: clockInTime,
          location: {
            latitude: 28.623680687199343,
            longitude: 77.37996646488854,
            address: 'Office Location'
          },
          device: 'Mobile App',
          ip: '127.0.0.1'
        },
        clockOut: {
          time: clockOutTime,
          location: {
            latitude: 28.623680687199343,
            longitude: 77.37996646488854,
            address: 'Office Location'
          },
          device: 'Mobile App',
          ip: '127.0.0.1'
        },
        totalHours: 8,
        notes: i === 1 ? 'Late arrival but completed shift' : 'Regular attendance'
      });

      presentRecords.push(attendance);
      console.log(`📝 Created present record for: ${employee.profile.firstName} ${employee.profile.lastName} (${attendance.status})`);
    }

    // Save all records
    const savedRecords = await Attendance.insertMany(presentRecords);
    console.log(`\n✅ Successfully created ${savedRecords.length} present records!`);

  } catch (error) {
    console.error('❌ Error creating present records:', error.message);
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
    }
  }
}

// Main execution
async function main() {
  await createTestAbsentRecords();
  await createTestPresentRecords();
  
  console.log('\n🎉 Test data creation completed!');
  console.log('\n📝 You now have:');
  console.log('• Several absent records that can be overridden');
  console.log('• Some present records for comparison');
  console.log('• One late record to show different statuses');
  console.log('\n🚀 Ready to test the absent management system!');
}

// Run the script
main();
