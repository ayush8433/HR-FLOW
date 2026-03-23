const mongoose = require('mongoose');
const User = require('./src/models/User');
const Attendance = require('./src/models/Attendance');

async function verifyData() {
  try {
    await mongoose.connect('mongodb+srv://hrflow_user:Ayush%408433@cluster0.c9cbtdw.mongodb.net/hrflow?retryWrites=true&w=majority');
    
    const userCount = await User.countDocuments();
    const attendanceCount = await Attendance.countDocuments();
    const lateCount = await Attendance.countDocuments({'lateArrivalTracking.isLateArrival': true});
    
    console.log('=== Database Verification ===');
    console.log('Total Users:', userCount);
    console.log('Total Attendance Records:', attendanceCount);
    console.log('Total Late Arrivals:', lateCount);
    
    const users = await User.find({}, 'email role employment.department');
    console.log('\n=== Users Created ===');
    users.forEach(user => {
      console.log(`${user.email} (${user.role}) - ${user.employment.department}`);
    });
    
    // Show some sample attendance records
    const sampleAttendance = await Attendance.find({})
      .populate('employee', 'email role')
      .limit(5);
    
    console.log('\n=== Sample Attendance Records ===');
    sampleAttendance.forEach(record => {
      console.log(`${record.employee.email} - ${record.date.toDateString()} - Status: ${record.status} - Late: ${record.lateArrivalTracking.isLateArrival ? record.lateArrivalTracking.lateMinutes + ' mins' : 'No'}`);
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await mongoose.disconnect();
  }
}

verifyData();
