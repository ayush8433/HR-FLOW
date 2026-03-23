const mongoose = require('mongoose');
const Attendance = require('./src/models/Attendance');
const User = require('./src/models/User');

async function debugMonthlyQuery() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow');
    console.log('Connected to MongoDB');
    
    // Test the exact query from getMonthlyAttendance
    const today = new Date();
    const targetYear = today.getFullYear();
    const targetMonth = today.getMonth() + 1; // March = 3
    
    console.log('Debugging monthly query for:', targetYear, targetMonth);
    
    const start = new Date(targetYear, targetMonth - 1, 1);
    const end = new Date(targetYear, targetMonth, 0);
    
    console.log('Start date:', start.toISOString());
    console.log('End date:', end.toISOString());
    
    // Test the exact query
    const monthlyData = await Attendance.find({
      date: { $gte: start, $lte: end }
    })
    .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department')
    .sort({ date: 1, 'employee.employment.employeeId': 1 });
    
    console.log('Query result count:', monthlyData.length);
    
    // Also test what's in the database around this time
    const allMarch = await Attendance.find({
      date: { 
        $gte: new Date('2026-03-01'), 
        $lte: new Date('2026-03-31') 
      }
    }).sort({ date: 1 });
    
    console.log('All March records:', allMarch.length);
    allMarch.forEach(record => {
      console.log('- Date:', record.date.toISOString().split('T')[0], 
                  'Status:', record.status,
                  'Employee:', record.employee);
    });
    
    // Check user John
    const johnUser = await User.findOne({ 'profile.firstName': 'John' });
    console.log('John user found:', johnUser ? 'Yes' : 'No');
    if (johnUser) {
      console.log('John _id:', johnUser._id);
      console.log('John role:', johnUser.role);
    }
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

debugMonthlyQuery();
