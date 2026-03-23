const mongoose = require('mongoose');
const User = require('./backend/src/models/User');
const Attendance = require('./backend/src/models/Attendance');

// Use MongoDB connection string
const MONGODB_URI = 'mongodb://127.0.0.1:27017/hrflow';

async function debugDepartmentData() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 5000, // 5 seconds timeout
      bufferCommands: false
    });
    console.log('Connected to MongoDB\n');

    // 1. Check all users and their departments
    console.log('=== ALL USERS AND DEPARTMENTS ===');
    const allUsers = await User.find({}, 'profile.firstName profile.lastName employment.department employment.employeeId');
    console.log(`Total users: ${allUsers.length}`);
    
    const departmentCounts = {};
    allUsers.forEach(user => {
      const dept = user.employment?.department || 'Not Assigned';
      departmentCounts[dept] = (departmentCounts[dept] || 0) + 1;
      console.log(`- ${user.profile?.firstName} ${user.profile?.lastName} | Dept: ${dept} | ID: ${user.employment?.employeeId || 'N/A'}`);
    });

    console.log('\n=== DEPARTMENT COUNTS ===');
    Object.entries(departmentCounts).forEach(([dept, count]) => {
      console.log(`${dept}: ${count} users`);
    });

    // 2. Check attendance records by department
    console.log('\n=== ATTENDANCE RECORDS BY DEPARTMENT ===');
    const allAttendances = await Attendance.find({})
      .populate('employee', 'profile.firstName profile.lastName employment.department employment.employeeId')
      .limit(50); // Limit to first 50 for readability

    console.log(`Total attendance records (showing first 50): ${allAttendances.length}`);
    
    const attendanceByDept = {};
    allAttendances.forEach(att => {
      const dept = att.employee?.employment?.department || 'Not Assigned';
      attendanceByDept[dept] = (attendanceByDept[dept] || 0) + 1;
    });

    console.log('\n=== ATTENDANCE BY DEPARTMENT (first 50 records) ===');
    Object.entries(attendanceByDept).forEach(([dept, count]) => {
      console.log(`${dept}: ${count} attendance records`);
    });

    // 3. Test specific department filtering for Engineering
    console.log('\n=== TESTING ENGINEERING DEPARTMENT FILTER ===');
    
    // Test exact case "Engineering"
    const engineeringUsersExact = await User.find({ 'employment.department': 'Engineering' }).select('_id profile.firstName profile.lastName');
    console.log(`Users with department exactly "Engineering": ${engineeringUsersExact.length}`);
    engineeringUsersExact.forEach(user => {
      console.log(`- ${user.profile?.firstName} ${user.profile?.lastName}`);
    });

    // Test lowercase "engineering"
    const engineeringUsersLower = await User.find({ 'employment.department': 'engineering' }).select('_id profile.firstName profile.lastName');
    console.log(`Users with department exactly "engineering": ${engineeringUsersLower.length}`);

    // Test case-insensitive
    const engineeringUsersCaseInsensitive = await User.find({ 
      'employment.department': { $regex: 'engineering', $options: 'i' } 
    }).select('_id profile.firstName profile.lastName employment.department');
    console.log(`Users with department matching "engineering" (case-insensitive): ${engineeringUsersCaseInsensitive.length}`);
    engineeringUsersCaseInsensitive.forEach(user => {
      console.log(`- ${user.profile?.firstName} ${user.profile?.lastName} | Dept: "${user.employment?.department}"`);
    });

    // 4. Test attendance filtering for Engineering
    if (engineeringUsersExact.length > 0) {
      const engineeringUserIds = engineeringUsersExact.map(u => u._id);
      const engineeringAttendances = await Attendance.find({ 
        employee: { $in: engineeringUserIds } 
      }).populate('employee', 'profile.firstName profile.lastName employment.department');
      
      console.log(`\nAttendance records for Engineering users: ${engineeringAttendances.length}`);
      engineeringAttendances.forEach(att => {
        console.log(`- ${att.employee?.profile?.firstName} ${att.employee?.profile?.lastName} | Date: ${att.date} | Status: ${att.status}`);
      });
    }

    // 5. Test the actual filtering logic from the backend
    console.log('\n=== TESTING BACKEND FILTERING LOGIC ===');
    const department = 'engineering';
    const employees = await User.find({ 'employment.department': department }).select('_id');
    const employeeIds = employees.map(emp => emp._id);
    
    console.log(`Searching for users with department "${department}": ${employees.length} found`);
    if (employees.length > 0) {
      const attendances = await Attendance.find({ employee: { $in: employeeIds } })
        .populate('employee', 'profile.firstName profile.lastName employment.department');
      
      console.log(`Attendance records for department "${department}": ${attendances.length} found`);
      attendances.slice(0, 5).forEach(att => {
        console.log(`- ${att.employee?.profile?.firstName} ${att.employee?.profile?.lastName} | Dept: ${att.employee?.employment?.department} | Date: ${att.date}`);
      });
    }

    // 6. Check all unique department values in the database
    console.log('\n=== ALL UNIQUE DEPARTMENT VALUES ===');
    const uniqueDepartments = await User.distinct('employment.department');
    console.log('Unique department values:');
    uniqueDepartments.forEach(dept => {
      console.log(`- "${dept}"`);
    });

  } catch (error) {
    console.error('Debug script error:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\nDisconnected from MongoDB');
  }
}

debugDepartmentData();
