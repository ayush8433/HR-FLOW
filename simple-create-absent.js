const mongoose = require('mongoose');

// Simple script to create absent records without dotenv dependency
async function createAbsentRecords() {
  try {
    console.log('🔗 Connecting to database...\n');

    // Direct MongoDB connection
    const mongoUri = 'mongodb://127.0.0.1:27017/hrflow';
    console.log(`📡 Connecting to: ${mongoUri}`);

    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000
    });
    
    console.log('✅ Connected to database successfully!');

    // Check database
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    
    console.log('\n📋 Collections found:', collections.map(c => c.name).join(', '));

    // Check for users
    try {
      const userCount = await db.collection('users').countDocuments();
      console.log(`\n👥 Total users: ${userCount}`);

      if (userCount === 0) {
        console.log('❌ No users found! Please create employee accounts first.');
        console.log('\n💡 To create users:');
        console.log('1. Start backend: cd backend && npm start');
        console.log('2. Open frontend: http://localhost:3000');
        console.log('3. Register some employee accounts');
        console.log('4. Run this script again');
        return;
      }

      // Get sample employees
      const users = await db.collection('users').find({
        role: { $in: ['employee', 'Employee'] }
      }).limit(3).toArray();

      console.log(`\n👤 Found ${users.length} employees:`);
      users.forEach((user, i) => {
        console.log(`${i+1}. ${user.profile?.firstName} ${user.profile?.lastName} (${user.employment?.department || 'No Dept'})`);
      });

      if (users.length === 0) {
        console.log('❌ No employees found! Create some employee accounts first.');
        return;
      }

      // Create absent records
      console.log('\n📝 Creating absent records...\n');
      
      const Attendance = require('./backend/src/models/Attendance');
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      let created = 0;
      for (const user of users) {
        try {
          // Check if record exists
          const exists = await Attendance.findOne({
            employee: user._id,
            date: yesterday
          });

          if (exists) {
            console.log(`⏭️  ${user.profile?.firstName} ${user.profile?.lastName} - already has record`);
            continue;
          }

          // Create absent record
          const attendance = new Attendance({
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
              detectionJobId: `job-${Date.now()}`,
              originalStatus: 'present'
            }
          });

          await attendance.save();
          console.log(`✅ Created absent record for ${user.profile?.firstName} ${user.profile?.lastName}`);
          created++;

        } catch (err) {
          console.error(`❌ Error for ${user.profile?.firstName}:`, err.message);
        }
      }

      console.log(`\n🎉 Created ${created} absent records!`);
      
      if (created > 0) {
        console.log('\n🎯 READY TO TEST!');
        console.log('1. Start backend: cd backend && npm start');
        console.log('2. Start frontend: cd frontend && npm start');
        console.log('3. Login as Admin/HR/Manager');
        console.log('4. Go to Attendance > Absent Management');
        console.log('5. Test the override functionality');
      }

    } catch (collectionError) {
      console.log('❌ Error accessing collections:', collectionError.message);
      console.log('\n💡 Make sure MongoDB is running and the database exists');
    }

  } catch (error) {
    console.error('❌ Connection error:', error.message);
    console.log('\n🔧 Check:');
    console.log('1. MongoDB is running: mongod');
    console.log('2. MongoDB is installed');
    console.log('3. Database "hrflow" exists');
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      console.log('\n🔌 Database connection closed');
    }
  }
}

createAbsentRecords();
