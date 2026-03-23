const mongoose = require('mongoose');
const User = require('./backend/src/models/User');

const MONGODB_URI = 'mongodb://127.0.0.1:27017/hrflow';

async function checkDepartments() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      bufferCommands: false
    });
    console.log('Connected to MongoDB\n');

    // Get all users with their departments
    const users = await User.find({}, 'profile.firstName profile.lastName employment.department employment.employeeId');
    console.log('=== ALL USERS AND DEPARTMENTS ===');
    console.log(`Total users: ${users.length}`);
    
    const departmentCounts = {};
    users.forEach(user => {
      const dept = user.employment?.department || 'Not Assigned';
      departmentCounts[dept] = (departmentCounts[dept] || 0) + 1;
      console.log(`- ${user.profile?.firstName} ${user.profile?.lastName} | Dept: "${dept}" | ID: ${user.employment?.employeeId || 'N/A'}`);
    });

    console.log('\n=== DEPARTMENT COUNTS ===');
    Object.entries(departmentCounts).forEach(([dept, count]) => {
      console.log(`"${dept}": ${count} users`);
    });

    // Check specifically for Engineering department
    const engineeringUsers = await User.find({ 'employment.department': 'Engineering' }).select('profile.firstName profile.lastName employment.department');
    console.log(`\n=== ENGINEERING DEPARTMENT USERS ===`);
    console.log(`Found ${engineeringUsers.length} users in Engineering department:`);
    engineeringUsers.forEach(user => {
      console.log(`- ${user.profile?.firstName} ${user.profile?.lastName}`);
    });

    // Check case-insensitive for engineering
    const engineeringUsersCaseInsensitive = await User.find({ 
      'employment.department': { $regex: 'engineering', $options: 'i' } 
    }).select('profile.firstName profile.lastName employment.department');
    
    console.log(`\n=== CASE-INSENSITIVE ENGINEERING SEARCH ===`);
    console.log(`Found ${engineeringUsersCaseInsensitive.length} users matching "engineering" (case-insensitive):`);
    engineeringUsersCaseInsensitive.forEach(user => {
      console.log(`- ${user.profile?.firstName} ${user.profile?.lastName} | Dept: "${user.employment?.department}"`);
    });

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

checkDepartments();
