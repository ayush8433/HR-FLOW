const mongoose = require('mongoose');

// Simple script to check database and create absent records
async function checkAndCreateAbsentRecords() {
  try {
    console.log('🔍 Checking database connection...\n');

    // Load environment variables
    require('dotenv').config({ path: './backend/.env' });
    
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hrflow';
    console.log(`📡 Connecting to: ${mongoUri}`);

    // Connect with increased timeout and better options
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 30000, // 30 seconds
      socketTimeoutMS: 45000, // 45 seconds
      bufferMaxEntries: 0,
      bufferCommands: false
    });
    
    console.log('✅ Connected to database successfully!');

    // Check if we can access the collections
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();
    
    console.log('\n📋 Available collections:');
    collections.forEach(collection => {
      console.log(`  - ${collection.name}`);
    });

    // Check if users collection exists and has data
    const userCount = await db.collection('users').countDocuments();
    console.log(`\n👥 Total users in database: ${userCount}`);

    if (userCount === 0) {
      console.log('❌ No users found in database!');
      console.log('💡 You need to create some employee accounts first.');
      console.log('\n🔧 To create test users, you can:');
      console.log('1. Start the backend server: cd backend && npm start');
      console.log('2. Register some employee accounts through the frontend');
      console.log('3. Run this script again to create absent records');
      return;
    }

    // Get a few sample users
    const users = await db.collection('users').find({ 
      role: { $in: ['employee', 'Employee'] },
      'employment.status': 'active'
    }).limit(5).toArray();

    console.log(`\n👤 Found ${users.length} active employees:`);
    users.forEach((user, index) => {
      console.log(`${index + 1}. ${user.profile?.firstName} ${user.profile?.lastName} (${user.employment?.employeeId || 'No ID'}) - ${user.employment?.department || 'No Department'}`);
    });

    if (users.length === 0) {
      console.log('\n❌ No active employees found!');
      console.log('💡 Please create some employee accounts with role "employee" and employment.status "active"');
      return;
    }

    // Now create absent records
    console.log('\n📝 Creating absent records...\n');

    const Attendance = require('./backend/src/models/Attendance');
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let createdCount = 0;
    let skippedCount = 0;

    for (const user of users) {
      try {
        // Check if record already exists for yesterday
        const existing = await Attendance.findOne({
          employee: user._id,
          date: yesterday
        });

        if (existing) {
          console.log(`⏭️  Skipping ${user.profile?.firstName} ${user.profile?.lastName} - record already exists`);
          skippedCount++;
          continue;
        }

        // Create absent record
        const attendance = new Attendance({
          employee: user._id,
          date: yesterday,
          status: 'absent',
          shiftType: 'night', // Default to night shift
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
        createdCount++;

      } catch (error) {
        console.error(`❌ Error creating record for ${user.profile?.firstName}:`, error.message);
        skippedCount++;
      }
    }

    console.log('\n🎉 SUMMARY:');
    console.log(`✅ Created: ${createdCount} absent records`);
    console.log(`⏭️  Skipped: ${skippedCount} records`);
    
    if (createdCount > 0) {
      console.log('\n🎯 READY TO TEST!');
      console.log('1. Start the backend server: cd backend && npm start');
      console.log('2. Start the frontend: cd frontend && npm start');
      console.log('3. Login as Admin/HR/Manager');
      console.log('4. Go to Attendance > Absent Management');
      console.log('5. You should see the absent records ready to override');
    }

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.log('\n🔧 Troubleshooting:');
    console.log('1. Make sure MongoDB is running: mongod');
    console.log('2. Check if MongoDB is installed on your system');
    console.log('3. Verify the database connection string in backend/.env');
    console.log('4. Try running: net start MongoDB (if on Windows)');
  } finally {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      console.log('\n🔌 Database connection closed');
    }
  }
}

// Run the script
checkAndCreateAbsentRecords();
