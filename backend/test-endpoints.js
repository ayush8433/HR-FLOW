const mongoose = require('mongoose');
const Attendance = require('./src/models/Attendance');
const User = require('./src/models/User');

async function testEndpoints() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow');
    console.log('Connected to MongoDB');
    
    // Test getMonthlyAttendance function logic
    const today = new Date();
    const targetYear = today.getFullYear();
    const targetMonth = today.getMonth() + 1;
    
    const start = new Date(targetYear, targetMonth - 1, 1);
    const end = new Date(targetYear, targetMonth, 0);
    
    console.log('Testing monthly attendance for:', targetYear, targetMonth);
    console.log('Date range:', start.toISOString().split('T')[0], 'to', end.toISOString().split('T')[0]);
    
    // Test the actual query
    const monthlyData = await Attendance.find({
      date: { $gte: start, $lte: end }
    })
    .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department')
    .sort({ date: 1, 'employee.employment.employeeId': 1 });
    
    console.log('Monthly attendance records found:', monthlyData.length);
    
    // Format data as the backend does
    const calendarData = monthlyData.map(att => ({
      date: att.date.toISOString().split('T')[0],
      employee: {
        _id: att.employee._id,
        name: `${att.employee.profile.firstName} ${att.employee.profile.lastName}`,
        employeeId: att.employee.employment.employeeId,
        department: att.employee.employment.department
      },
      status: att.status,
      clockIn: att.clockIn?.time,
      clockOut: att.clockOut?.time,
      totalHours: att.totalHours || 0,
      overtimeHours: att.overtimeHours || 0,
      isLate: att.shiftDetails?.isLate || false,
      lateMinutes: att.shiftDetails?.lateMinutes || 0,
      withinGeofence: att.geofencing?.withinGeofence || false,
      riskScore: att.riskAssessment?.riskScore || 0,
      requiresReview: att.riskAssessment?.requiresReview || false
    }));
    
    console.log('Formatted calendar data:');
    calendarData.forEach((data, index) => {
      console.log(`${index + 1}. Date: ${data.date}, Employee: ${data.employee.name}, Status: ${data.status}`);
    });
    
    // Test analytics query
    console.log('\nTesting analytics...');
    const overallAnalytics = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          totalAttendances: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          averageHoursPerDay: { $avg: '$totalHours' },
          highRiskCount: { $sum: { $cond: [{ $gt: ['$riskAssessment.riskScore', 50] }, 1, 0] } },
          averageRiskScore: { $avg: '$riskAssessment.riskScore' }
        }
      }
    ]);
    
    console.log('Analytics result:', overallAnalytics[0]);
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

testEndpoints();
