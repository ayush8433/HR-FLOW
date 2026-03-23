const mongoose = require('mongoose');

// Direct MongoDB insertion to avoid timeouts
async function directInsertAbsentRecords() {
  try {
    console.log('🔗 Connecting to database...\n');

    const mongoUri = 'mongodb://127.0.0.1:27017/hrflow';
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000
    });
    
    console.log('✅ Connected to database successfully!');

    const db = mongoose.connection.db;

    // Get employees
    const users = await db.collection('users').find({
      role: { $in: ['employee', 'Employee'] }
    }).toArray();

    console.log(`👤 Found ${users.length} employees:`);
    users.forEach((user, i) => {
      console.log(`${i+1}. ${user.profile?.firstName} ${user.profile?.lastName} (${user.employment?.department})`);
    });

    // Create absent records directly
    console.log('\n📝 Creating absent records...\n');
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(0, 0, 0, 0);

    const attendancesCollection = db.collection('attendances');
    let created = 0;

    for (const user of users) {
      try {
        // Check if record exists
        const existing = await attendancesCollection.findOne({
          employee: user._id,
          date: yesterday
        });

        if (existing) {
          console.log(`⏭️  ${user.profile?.firstName} ${user.profile?.lastName} - already has record`);
          continue;
        }

        // Create ObjectId for the new record
        const { ObjectId } = mongoose.Types;
        
        // Insert absent record directly
        const absentRecord = {
          _id: new ObjectId(),
          employee: user._id,
          date: yesterday,
          status: 'absent',
          shiftType: 'night',
          shiftInfo: {
            name: 'Night Shift',
            start: '19:00',
            end: '04:00',
            gracePeriod: 15
          },
          assignedShift: user.employment?.shiftAssignment || 'flexible',
          notes: 'Automatically marked absent due to no clock-in record',
          absentDetection: {
            isAutoMarked: true,
            detectedAt: new Date(),
            detectionJobId: `job-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
            originalStatus: 'present'
          },
          autoClockOut: {
            isAutoClockedOut: false,
            autoClockOutTime: null,
            autoClockOutJobId: null,
            reason: 'Automatic clock-out after shift end'
          },
          manualOverride: null,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        await attendancesCollection.insertOne(absentRecord);
        console.log(`✅ Created absent record for ${user.profile?.firstName} ${user.profile?.lastName}`);
        created++;

      } catch (err) {
        console.error(`❌ Error for ${user.profile?.firstName}:`, err.message);
      }
    }

    console.log(`\n🎉 Successfully created ${created} absent records!`);

    // Also create some present records for comparison
    console.log('\n📝 Creating some present records...\n');
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    let presentCreated = 0;

    for (let i = 0; i < Math.min(2, users.length); i++) {
      const user = users[i];
      
      try {
        // Check if record exists
        const existing = await attendancesCollection.findOne({
          employee: user._id,
          date: today
        });

        if (existing) {
          console.log(`⏭️  ${user.profile?.firstName} ${user.profile?.lastName} - already has today's record`);
          continue;
        }

        // Create present record
        const clockInTime = new Date(today);
        clockInTime.setHours(19, 15 + i * 10, 0, 0); // 7:15 PM, 7:25 PM
        
        const clockOutTime = new Date(clockInTime);
        clockOutTime.setHours(3, 30 + i * 5, 0, 0); // 3:30 AM, 3:35 AM
        clockOutTime.setDate(clockOutTime.getDate() + 1); // Next day

        const presentRecord = {
          _id: new ObjectId(),
          employee: user._id,
          date: today,
          status: 'present',
          shiftType: 'night',
          shiftInfo: {
            name: 'Night Shift',
            start: '19:00',
            end: '04:00',
            gracePeriod: 15
          },
          assignedShift: user.employment?.shiftAssignment || 'flexible',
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
          totalHours: 8.25,
          notes: 'Regular attendance',
          absentDetection: {
            isAutoMarked: false,
            detectedAt: null,
            detectionJobId: null,
            originalStatus: 'present'
          },
          autoClockOut: {
            isAutoClockedOut: false,
            autoClockOutTime: null,
            autoClockOutJobId: null,
            reason: 'Automatic clock-out after shift end'
          },
          manualOverride: null,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        await attendancesCollection.insertOne(presentRecord);
        console.log(`✅ Created present record for ${user.profile?.firstName} ${user.profile?.lastName}`);
        presentCreated++;

      } catch (err) {
        console.error(`❌ Error creating present record for ${user.profile?.firstName}:`, err.message);
      }
    }

    console.log(`\n🎉 Created ${presentCreated} present records for comparison`);

    // Verify the records were created
    const totalAbsent = await attendancesCollection.countDocuments({ status: 'absent' });
    const totalPresent = await attendancesCollection.countDocuments({ status: 'present' });
    
    console.log('\n📊 Database Summary:');
    console.log(`📋 Total absent records: ${totalAbsent}`);
    console.log(`✅ Total present records: ${totalPresent}`);
    console.log(`📝 Total attendance records: ${totalAbsent + totalPresent}`);

    if (created > 0) {
      console.log('\n🎯 PERFECT! READY TO TEST!');
      console.log('=====================================');
      console.log('1. Start backend server:');
      console.log('   cd backend && npm start');
      console.log('2. Start frontend server:');
      console.log('   cd frontend && npm start');
      console.log('3. Login as Admin/HR/Manager');
      console.log('4. Navigate to Attendance > Absent Management');
      console.log('5. You should see the absent records ready to override!');
      console.log('6. Test the override functionality with real data');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      console.log('\n🔌 Database connection closed');
    }
  }
}

directInsertAbsentRecords();
