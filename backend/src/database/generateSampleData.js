const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const User = require('../models/User');
const moment = require('moment');

const generateSampleData = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hrflow');
    console.log('Connected to MongoDB');

    // Get all users
    const users = await User.find({ status: 'active' });
    console.log(`Found ${users.length} users`);

    // Generate sample attendance data for the past 30 days
    console.log('Generating sample attendance data...');
    for (const user of users) {
      for (let i = 0; i < 30; i++) {
        const date = moment().subtract(i, 'days').startOf('day').toDate();
        
        // Skip weekends for some users
        const isWeekend = moment(date).day() === 0 || moment(date).day() === 6;
        if (isWeekend && Math.random() > 0.3) continue;

        // Random attendance status
        const random = Math.random();
        let status = 'present';
        let clockInTime, clockOutTime;

        if (random < 0.1) {
          status = 'absent';
        } else if (random < 0.2) {
          status = 'late';
          // Late arrival (after 7:15 PM)
          clockInTime = moment(date).hour(19).minute(Math.floor(Math.random() * 30) + 15).second(0).toDate();
          clockOutTime = moment(clockInTime).add(8, 'hours').toDate();
        } else {
          // On time
          clockInTime = moment(date).hour(19).minute(Math.floor(Math.random() * 15)).second(0).toDate();
          clockOutTime = moment(clockInTime).add(8 + Math.floor(Math.random() * 2), 'hours').toDate();
        }

        // Check if attendance already exists for this date
        const existing = await Attendance.findOne({
          employee: user._id,
          date: date
        });

        if (!existing && status !== 'absent') {
          const attendance = new Attendance({
            employee: user._id,
            date: date,
            clockIn: {
              time: clockInTime,
              location: {
                latitude: 40.7128 + (Math.random() - 0.5) * 0.01,
                longitude: -74.0060 + (Math.random() - 0.5) * 0.01
              },
              device: 'Web Browser',
              ip: '127.0.0.1'
            },
            clockOut: {
              time: clockOutTime,
              location: {
                latitude: 40.7128 + (Math.random() - 0.5) * 0.01,
                longitude: -74.0060 + (Math.random() - 0.5) * 0.01
              },
              device: 'Web Browser',
              ip: '127.0.0.1'
            },
            status: status,
            totalHours: status !== 'absent' ? (clockOutTime - clockInTime) / (1000 * 60 * 60) : 0,
            overtimeHours: status !== 'absent' && (clockOutTime - clockInTime) / (1000 * 60 * 60) > 8 ? 
              ((clockOutTime - clockInTime) / (1000 * 60 * 60)) - 8 : 0
          });

          // Add late arrival tracking if late
          if (status === 'late') {
            const lateMinutes = Math.floor((clockInTime - moment(date).hour(19).minute(0).toDate()) / (1000 * 60));
            attendance.lateArrivalTracking = {
              isLateArrival: true,
              lateMinutes: lateMinutes,
              gracePeriodUsed: lateMinutes <= 15,
              salaryDeductionApplied: lateMinutes > 15
            };
          }

          await attendance.save();
        }
      }
    }

    // Generate sample leave requests
    console.log('Generating sample leave requests...');
    const leaveTypes = ['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'unpaid', 'compensatory'];
    
    for (let i = 0; i < 10; i++) {
      const randomUser = users[Math.floor(Math.random() * users.length)];
      const leaveType = leaveTypes[Math.floor(Math.random() * leaveTypes.length)];
      const startDate = moment().add(Math.floor(Math.random() * 30) - 15, 'days').toDate();
      const endDate = moment(startDate).add(Math.floor(Math.random() * 5) + 1, 'days').toDate();
      
      const leave = new Leave({
        employee: randomUser._id,
        type: leaveType,
        startDate: startDate,
        endDate: endDate,
        days: {
          requested: moment(endDate).diff(moment(startDate), 'days') + 1,
          approved: moment(endDate).diff(moment(startDate), 'days') + 1
        },
        status: Math.random() < 0.7 ? 'approved' : Math.random() < 0.5 ? 'pending' : 'rejected',
        reason: `Sample ${leaveType} leave request`,
        appliedAt: moment().subtract(Math.floor(Math.random() * 10), 'days').toDate(),
        approverComments: Math.random() < 0.7 ? 'Approved' : 'Needs review'
      });

      await leave.save();
    }

    // Generate sample payroll data for current month
    console.log('Generating sample payroll data...');
    const currentMonthStart = moment().startOf('month').toDate();
    const currentMonthEnd = moment().endOf('month').toDate();

    for (const user of users) {
      // Get attendance for this user for current month
      const attendances = await Attendance.find({
        employee: user._id,
        date: { $gte: currentMonthStart, $lte: currentMonthEnd }
      });

      const presentDays = attendances.filter(a => a.status === 'present').length;
      const lateDays = attendances.filter(a => a.status === 'late').length;
      const totalHours = attendances.reduce((sum, a) => sum + (a.totalHours || 0), 0);
      const overtimeHours = attendances.reduce((sum, a) => sum + (a.overtimeHours || 0), 0);

      // Base salary (different for different roles)
      let baseSalary = 50000; // Default for employees
      if (user.role === 'manager') baseSalary = 75000;
      if (user.role === 'hr') baseSalary = 65000;
      if (user.role === 'admin') baseSalary = 80000;

      const dailySalary = baseSalary / 30;
      const salaryDeductions = lateDays > 3 ? (lateDays - 3) * (dailySalary * 0.5) : 0;

      const payroll = new Payroll({
        employee: user._id,
        payPeriod: {
          startDate: currentMonthStart,
          endDate: currentMonthEnd,
          type: 'monthly'
        },
        earnings: {
          basicSalary: baseSalary,
          overtime: overtimeHours * 50, // $50 per overtime hour
          bonuses: 0,
          allowances: {
            housing: 2000,
            transport: 1500,
            medical: 1000,
            other: 500
          },
          commissions: 0,
          otherEarnings: 0
        },
        deductions: {
          tax: baseSalary * 0.15,
          socialSecurity: baseSalary * 0.06,
          healthInsurance: 500,
          pension: baseSalary * 0.04,
          loan: 0,
          advances: 0,
          absences: 0,
          latePenalties: salaryDeductions,
          otherDeductions: 1000
        },
        attendance: {
          workingDays: attendances.length,
          presentDays: presentDays + lateDays, // Late days count as present
          absentDays: attendances.filter(a => a.status === 'absent').length,
          lateDays: lateDays,
          halfDays: attendances.filter(a => a.status === 'half-day').length,
          overtimeHours: overtimeHours,
          leaveDays: 0,
          holidayDays: 0
        },
        status: 'processed',
        approvedBy: users.find(u => u.role === 'hr' || u.role === 'admin')?._id
      });

      // Calculate totals using the model method
      payroll.calculateTotals();

      await payroll.save();
    }

    console.log('Sample data generated successfully!');
    console.log(`
      Summary:
      - ${users.length} users
      - Attendance records for past 30 days
      - 10 sample leave requests
      - Payroll records for current month
    `);

    await mongoose.disconnect();
  } catch (error) {
    console.error('Error generating sample data:', error);
    process.exit(1);
  }
};

generateSampleData();
