const mongoose = require('mongoose');
const Attendance = require('./backend/src/models/Attendance');
const User = require('./backend/src/models/User');

// Script to create real absent records in your database
async function createRealAbsentRecords() {
  try {
    console.log('🔗 Connecting to your database...\n');

    // Connect to your actual database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow');
    console.log('✅ Connected to database successfully');

    // Get all active employees
    const employees = await User.find({ 
      role: { $in: ['employee', 'Employee'] },
      'employment.status': 'active'
    });

    if (employees.length === 0) {
      console.log('❌ No active employees found in the database.');
      console.log('💡 Please create some employee accounts first.');
      return;
    }

    console.log(`👥 Found ${employees.length} active employees\n`);

    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

    const recordsCreated = [];
    const recordsSkipped = [];

    // Create absent records for the last 3 days
    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      const targetDate = new Date(today);
      targetDate.setDate(targetDate.getDate() - dayOffset);
      
      console.log(`📅 Creating absent records for: ${targetDate.toDateString()}`);

      // Randomly select some employees to be absent (30% chance)
      const employeesToMarkAbsent = employees.filter(() => Math.random() < 0.3);
      
      for (const employee of employeesToMarkAbsent) {
        try {
          // Check if attendance record already exists for this date
          const existingRecord = await Attendance.findOne({
            employee: employee._id,
            date: targetDate
          });

          if (existingRecord) {
            console.log(`⏭️  Skipping ${employee.profile.firstName} ${employee.profile.lastName} - record already exists`);
            recordsSkipped.push({
              employee: `${employee.profile.firstName} ${employee.profile.lastName}`,
              date: targetDate.toDateString(),
              reason: 'Record already exists'
            });
            continue;
          }

          // Determine shift based on employee assignment or random
          let shiftType = employee.employment?.shiftAssignment || 'flexible';
          if (shiftType === 'flexible') {
            // Randomly assign day or night shift for flexible employees
            shiftType = Math.random() < 0.6 ? 'night' : 'day';
          }

          // Create absent attendance record
          const attendance = new Attendance({
            employee: employee._id,
            date: targetDate,
            status: 'absent',
            shiftType: shiftType,
            shiftInfo: {
              name: shiftType === 'night' ? 'Night Shift' : 'Day Shift',
              start: shiftType === 'night' ? '19:00' : '09:30',
              end: shiftType === 'night' ? '04:00' : '18:30',
              gracePeriod: 15
            },
            assignedShift: employee.employment?.shiftAssignment || 'flexible',
            notes: 'Automatically marked absent due to no clock-in record',
            absentDetection: {
              isAutoMarked: true,
              detectedAt: new Date(),
              detectionJobId: `auto-job-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              originalStatus: 'present'
            }
          });

          await attendance.save();
          
          recordsCreated.push({
            employee: `${employee.profile.firstName} ${employee.profile.lastName}`,
            employeeId: employee.employment?.employeeId || 'N/A',
            department: employee.employment?.department || 'Not Assigned',
            date: targetDate.toDateString(),
            shift: shiftType,
            recordId: attendance._id
          });

          console.log(`✅ Created absent record for ${employee.profile.firstName} ${employee.profile.lastName} (${shiftType} shift)`);

        } catch (error) {
          console.error(`❌ Error creating record for ${employee.profile.firstName} ${employee.profile.lastName}:`, error.message);
          recordsSkipped.push({
            employee: `${employee.profile.firstName} ${employee.profile.lastName}`,
            date: targetDate.toDateString(),
            reason: error.message
          });
        }
      }
    }

    // Create some present records for comparison
    console.log('\n📝 Creating some present records for comparison...');
    
    for (let dayOffset = 0; dayOffset < 2; dayOffset++) {
      const targetDate = new Date(today);
      targetDate.setDate(targetDate.getDate() - dayOffset);
      
      // Randomly select some employees to be present (40% chance)
      const employeesToMarkPresent = employees.filter(() => Math.random() < 0.4);
      
      for (const employee of employeesToMarkPresent) {
        try {
          // Check if attendance record already exists
          const existingRecord = await Attendance.findOne({
            employee: employee._id,
            date: targetDate
          });

          if (existingRecord) {
            continue;
          }

          // Determine shift
          let shiftType = employee.employment?.shiftAssignment || 'flexible';
          if (shiftType === 'flexible') {
            shiftType = Math.random() < 0.6 ? 'night' : 'day';
          }

          // Create realistic clock-in and clock-out times
          const clockInTime = new Date(targetDate);
          const clockOutTime = new Date(targetDate);
          
          if (shiftType === 'night') {
            // Night shift: 7:00 PM to 4:00 AM
            clockInTime.setHours(19, Math.floor(Math.random() * 30), 0, 0); // 7:00-7:30 PM
            clockOutTime.setHours(3, Math.floor(Math.random() * 60), 0, 0); // 3:00-3:59 AM
            clockOutTime.setDate(clockOutTime.getDate() + 1); // Next day
          } else {
            // Day shift: 9:30 AM to 6:30 PM
            clockInTime.setHours(9, 30 + Math.floor(Math.random() * 30), 0, 0); // 9:30-10:00 AM
            clockOutTime.setHours(18, Math.floor(Math.random() * 60), 0, 0); // 6:00-6:59 PM
          }

          // Calculate total hours
          const totalHours = (clockOutTime - clockInTime) / (1000 * 60 * 60);

          const attendance = new Attendance({
            employee: employee._id,
            date: targetDate,
            status: Math.random() < 0.2 ? 'late' : 'present', // 20% chance of being late
            shiftType: shiftType,
            shiftInfo: {
              name: shiftType === 'night' ? 'Night Shift' : 'Day Shift',
              start: shiftType === 'night' ? '19:00' : '09:30',
              end: shiftType === 'night' ? '04:00' : '18:30',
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
            totalHours: totalHours,
            notes: attendance.status === 'late' ? 'Late arrival but completed shift' : 'Regular attendance'
          });

          await attendance.save();
          console.log(`✅ Created present record for ${employee.profile.firstName} ${employee.profile.lastName} (${shiftType} shift)`);

        } catch (error) {
          console.error(`❌ Error creating present record for ${employee.profile.firstName}:`, error.message);
        }
      }
    }

    // Summary
    console.log('\n🎉 ABSENT RECORDS CREATION COMPLETE!');
    console.log('=====================================');
    console.log(`✅ Successfully created: ${recordsCreated.length} absent records`);
    console.log(`⏭️  Skipped: ${recordsSkipped.length} records`);
    
    if (recordsCreated.length > 0) {
      console.log('\n📊 Created Records:');
      recordsCreated.forEach((record, index) => {
        console.log(`${index + 1}. ${record.employee} (${record.employeeId})`);
        console.log(`   📅 Date: ${record.date}`);
        console.log(`   🕐 Shift: ${record.shift}`);
        console.log(`   🏢 Department: ${record.department}`);
        console.log(`   🆔 Record ID: ${record.recordId}`);
        console.log('');
      });
    }

    if (recordsSkipped.length > 0) {
      console.log('\n⏭️  Skipped Records:');
      recordsSkipped.forEach((record, index) => {
        console.log(`${index + 1}. ${record.employee} - ${record.reason}`);
      });
    }

    console.log('\n🎯 NEXT STEPS:');
    console.log('1. Start the backend server: npm start');
    console.log('2. Start the frontend: npm start (in frontend directory)');
    console.log('3. Login as Admin/HR/Manager');
    console.log('4. Navigate to Attendance > Absent Management');
    console.log('5. You should see the real absent records in your database');
    console.log('6. Try overriding some records to test the functionality');

  } catch (error) {
    console.error('❌ Error connecting to database:', error.message);
    console.log('\n💡 Troubleshooting:');
    console.log('1. Make sure MongoDB is running');
    console.log('2. Check your MONGODB_URI environment variable');
    console.log('3. Verify database connection string is correct');
    console.log('4. Ensure you have employee accounts in the database');
  } finally {
    // Close database connection
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      console.log('\n🔌 Database connection closed');
    }
  }
}

// Run the script
createRealAbsentRecords();
