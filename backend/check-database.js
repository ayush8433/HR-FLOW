const mongoose = require('mongoose');
const Attendance = require('./src/models/Attendance');
const User = require('./src/models/User');

async function checkDatabase() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow');
    console.log('Connected to MongoDB');
    
    // Check if there are any users
    const userCount = await User.countDocuments();
    console.log('Total users:', userCount);
    
    // Check if there are any attendance records
    const attendanceCount = await Attendance.countDocuments();
    console.log('Total attendance records:', attendanceCount);
    
    // Get today's attendance
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const todayAttendance = await Attendance.find({
      date: { $gte: today, $lt: tomorrow }
    }).populate('employee', 'profile.firstName profile.lastName');
    
    console.log('Today\'s attendance records:', todayAttendance.length);
    todayAttendance.forEach(att => {
      console.log('- ', att.employee?.profile?.firstName, att.employee?.profile?.lastName, ':', att.status);
    });
    
    // Get some recent attendance records
    const recentAttendance = await Attendance.find()
      .populate('employee', 'profile.firstName profile.lastName')
      .sort({ date: -1 })
      .limit(5);
    
    console.log('\nRecent attendance records:');
    recentAttendance.forEach(att => {
      console.log('- Date:', att.date?.toISOString().split('T')[0], 
                  'Employee:', att.employee?.profile?.firstName, att.employee?.profile?.lastName, 
                  'Status:', att.status);
    });
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkDatabase();
