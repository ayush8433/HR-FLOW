const Attendance = require('../models/Attendance');
const User = require('../models/User');
const { detectShiftWithAssignment, calculateWorkDay, OFFICE_CONFIG } = require('../middleware/attendanceValidation');
const moment = require('moment');

class AttendanceScheduler {
  constructor() {
    this.jobs = new Map();
    this.isRunning = false;
  }

  // Initialize the scheduler
  async initialize() {
    console.log('🕐 Initializing Attendance Scheduler...');
    
    // Schedule absent detection job - runs every 15 minutes during shift hours
    this.scheduleAbsentDetection();
    
    // Schedule auto clock-out job - runs every minute from 6:00 AM to 6:05 AM
    this.scheduleAutoClockOut();
    
    console.log('✅ Attendance Scheduler initialized successfully');
  }

  // Schedule absent detection job
  scheduleAbsentDetection() {
    const cron = require('node-cron');
    
    // Run every 15 minutes during shift hours (7:00 PM - 4:00 AM)
    const job = cron.schedule('*/15 19-23,0-4 * * *', async () => {
      await this.processAbsentDetection();
    }, {
      scheduled: false,
      timezone: 'Asia/Kolkata'
    });

    this.jobs.set('absentDetection', job);
    job.start();
    console.log('📅 Absent detection job scheduled (every 15 minutes during shift hours)');
  }

  // Schedule auto clock-out job
  scheduleAutoClockOut() {
    const cron = require('node-cron');
    
    // Run every minute from 6:00 AM to 6:05 AM
    const job = cron.schedule('0-5 6 * * *', async () => {
      await this.processAutoClockOut();
    }, {
      scheduled: false,
      timezone: 'Asia/Kolkata'
    });

    this.jobs.set('autoClockOut', job);
    job.start();
    console.log('📅 Auto clock-out job scheduled (6:00 AM - 6:05 AM every minute)');
  }

  // Process absent detection
  async processAbsentDetection() {
    try {
      console.log('🔍 Starting absent detection process...');
      const jobId = `absent-${Date.now()}`;
      
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinute = now.getMinutes();
      const currentTimeInMinutes = currentHour * 60 + currentMinute;

      // Get current shift
      const currentShift = this.detectCurrentShift(now);
      if (!currentShift) {
        console.log('⏰ No active shift, skipping absent detection');
        return;
      }

      // Calculate shift end time with grace period
      const [endHour, endMinute] = currentShift.end.split(':').map(Number);
      const shiftEndTimeInMinutes = endHour * 60 + endMinute;
      const graceEndTimeInMinutes = shiftEndTimeInMinutes + currentShift.gracePeriod;

      // Only process absent detection after shift end + grace period
      if (currentTimeInMinutes < graceEndTimeInMinutes) {
        console.log(`⏰ Shift still in progress (ends at ${currentShift.end}), skipping absent detection`);
        return;
      }

      // Get all employees assigned to current shift
      const employees = await this.getEmployeesForShift(currentShift.shiftType);
      console.log(`👥 Found ${employees.length} employees for ${currentShift.name}`);

      const workDay = calculateWorkDay(now, currentShift.shiftType);
      const absentEmployees = [];

      for (const employee of employees) {
        try {
          // Check if employee already has attendance for today
          const existingAttendance = await Attendance.findOne({
            employee: employee._id,
            date: workDay,
            shiftType: currentShift.shiftType
          });

          if (!existingAttendance) {
            // Create absent attendance record
            const absentAttendance = new Attendance({
              employee: employee._id,
              date: workDay,
              status: 'absent',
              shiftType: currentShift.shiftType,
              shiftInfo: {
                name: currentShift.name,
                start: currentShift.start,
                end: currentShift.end,
                gracePeriod: currentShift.gracePeriod
              },
              assignedShift: employee.employment?.shiftAssignment || 'flexible',
              notes: 'Automatically marked absent due to no clock-in record',
              absentDetection: {
                isAutoMarked: true,
                detectedAt: now,
                detectionJobId: jobId,
                originalStatus: 'present'
              }
            });

            await absentAttendance.save();
            absentEmployees.push({
              employee,
              attendance: absentAttendance
            });

            console.log(`❌ Marked ${employee.profile.firstName} ${employee.profile.lastName} as absent`);
          }
        } catch (error) {
          console.error(`Error processing employee ${employee._id}:`, error);
        }
      }

      // Send notifications if there are absent employees
      if (absentEmployees.length > 0) {
        await this.sendAbsentNotifications(absentEmployees, currentShift, workDay);
      }

      console.log(`✅ Absent detection completed. Marked ${absentEmployees.length} employees as absent`);

    } catch (error) {
      console.error('❌ Error in absent detection process:', error);
    }
  }

  // Process auto clock-out
  async processAutoClockOut() {
    try {
      console.log('🔍 Starting auto clock-out process...');
      const jobId = `auto-clockout-${Date.now()}`;
      
      const now = new Date();
      const currentHour = now.getHours();

      // Only run at 6:00 AM
      if (currentHour !== 6) {
        return;
      }

      // Find all active clock-ins from previous night shift
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);

      const activeAttendances = await Attendance.find({
        date: yesterday,
        shiftType: 'night',
        'clockIn.time': { $exists: true },
        'clockOut.time': { $exists: false }
      }).populate('employee', 'profile.firstName profile.lastName employment.employeeId');

      console.log(`👥 Found ${activeAttendances.length} active night shift attendances to auto clock-out`);

      const autoClockedOut = [];

      for (const attendance of activeAttendances) {
        try {
          const clockInTime = new Date(attendance.clockIn.time);
          const totalHours = (now - clockInTime) / (1000 * 60 * 60);

          // Auto clock-out at 6:00 AM
          attendance.clockOut = {
            time: now,
            device: 'System',
            ip: '127.0.0.1',
            notes: 'Automatically clocked out by system at 6:00 AM'
          };

          attendance.totalHours = totalHours;
          attendance.autoClockOut = {
            isAutoClockedOut: true,
            autoClockOutTime: now,
            autoClockOutJobId: jobId,
            reason: 'Automatic clock-out at 6:00 AM (2 hours after shift end)'
          };

          // Calculate overtime
          if (totalHours > 9) { // Night shift is typically 9 hours (7 PM - 4 AM)
            attendance.overtimeHours = totalHours - 9;
          }

          await attendance.save();
          autoClockedOut.push(attendance);

          console.log(`⏰ Auto clocked out ${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName} (${totalHours.toFixed(2)} hours)`);

        } catch (error) {
          console.error(`Error auto clocking out attendance ${attendance._id}:`, error);
        }
      }

      // Send notifications for auto clock-outs
      if (autoClockedOut.length > 0) {
        await this.sendAutoClockOutNotifications(autoClockedOut);
      }

      console.log(`✅ Auto clock-out completed. Processed ${autoClockedOut.length} attendances`);

    } catch (error) {
      console.error('❌ Error in auto clock-out process:', error);
    }
  }

  // Detect current shift
  detectCurrentShift(time = new Date()) {
    const now = new Date(time);
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentTimeInMinutes = currentHour * 60 + currentMinute;

    // Night shift: 7:00 PM (1140) to 4:00 AM (240) next day
    const nightStart = 19 * 60;    // 1140
    const nightEnd = 4 * 60;       // 240

    // Day shift: 9:30 AM (570) to 6:30 PM (1110)
    const dayStart = 9 * 60 + 30;  // 570
    const dayEnd = 18 * 60 + 30;   // 1110

    if (currentTimeInMinutes >= nightStart || currentTimeInMinutes < nightEnd) {
      return {
        ...OFFICE_CONFIG.shifts.night,
        shiftType: 'night'
      };
    } else if (currentTimeInMinutes >= dayStart && currentTimeInMinutes <= dayEnd) {
      return {
        ...OFFICE_CONFIG.shifts.day,
        shiftType: 'day'
      };
    }

    return null;
  }

  // Get employees assigned to a specific shift
  async getEmployeesForShift(shiftType) {
    try {
      const query = { 
        'employment.status': 'active',
        role: { $in: ['employee', 'Employee'] }
      };

      // Add shift assignment filter
      if (shiftType === 'day') {
        query['employment.shiftAssignment'] = 'day';
      } else if (shiftType === 'night') {
        query['employment.shiftAssignment'] = 'night';
      } else {
        // For flexible shifts, get all employees
        query['employment.shiftAssignment'] = { $in: ['flexible', 'day', 'night'] };
      }

      return await User.find(query)
        .select('profile.firstName profile.lastName employment.email employment.shiftAssignment employment.department employment.manager')
        .populate('employment.manager', 'profile.firstName profile.lastName email');
    } catch (error) {
      console.error('Error getting employees for shift:', error);
      return [];
    }
  }

  // Send absent notifications
  async sendAbsentNotifications(absentEmployees, shift, workDay) {
    try {
      const io = global.io;
      if (!io) return;

      for (const { employee, attendance } of absentEmployees) {
        // Notify managers
        if (employee.employment?.manager) {
          io.to(`manager-${employee.employment.manager}`).emit('absent-detection', {
            type: 'employee_absent',
            employee: {
              id: employee._id,
              name: `${employee.profile.firstName} ${employee.profile.lastName}`,
              email: employee.employment.email,
              department: employee.employment.department
            },
            attendance: {
              id: attendance._id,
              date: attendance.date,
              shift: attendance.shiftInfo,
              detectedAt: attendance.absentDetection.detectedAt
            },
            shift,
            workDay,
            timestamp: new Date()
          });
        }

        // Notify HR and Admin
        io.to('hr').emit('absent-detection', {
          type: 'employee_absent',
          employee: {
            id: employee._id,
            name: `${employee.profile.firstName} ${employee.profile.lastName}`,
            email: employee.employment.email,
            department: employee.employment.department
          },
          attendance: {
            id: attendance._id,
            date: attendance.date,
            shift: attendance.shiftInfo,
            detectedAt: attendance.absentDetection.detectedAt
          },
          shift,
          workDay,
          timestamp: new Date()
        });

        io.to('admin').emit('absent-detection', {
          type: 'employee_absent',
          employee: {
            id: employee._id,
            name: `${employee.profile.firstName} ${employee.profile.lastName}`,
            email: employee.employment.email,
            department: employee.employment.department
          },
          attendance: {
            id: attendance._id,
            date: attendance.date,
            shift: attendance.shiftInfo,
            detectedAt: attendance.absentDetection.detectedAt
          },
          shift,
          workDay,
          timestamp: new Date()
        });
      }

      console.log(`📢 Sent absent notifications for ${absentEmployees.length} employees`);
    } catch (error) {
      console.error('Error sending absent notifications:', error);
    }
  }

  // Send auto clock-out notifications
  async sendAutoClockOutNotifications(autoClockedOut) {
    try {
      const io = global.io;
      if (!io) return;

      for (const attendance of autoClockedOut) {
        // Notify the employee
        io.to(`user-${attendance.employee._id}`).emit('auto-clock-out', {
          type: 'auto_clock_out',
          attendance: {
            id: attendance._id,
            date: attendance.date,
            clockIn: attendance.clockIn.time,
            clockOut: attendance.clockOut.time,
            totalHours: attendance.totalHours,
            overtimeHours: attendance.overtimeHours
          },
          autoClockOut: attendance.autoClockOut,
          timestamp: new Date()
        });

        // Notify managers
        if (attendance.employee.employment?.manager) {
          io.to(`manager-${attendance.employee.employment.manager}`).emit('auto-clock-out', {
            type: 'employee_auto_clock_out',
            employee: {
              id: attendance.employee._id,
              name: `${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName}`,
              email: attendance.employee.employment.email
            },
            attendance: {
              id: attendance._id,
              date: attendance.date,
              totalHours: attendance.totalHours,
              overtimeHours: attendance.overtimeHours
            },
            autoClockOut: attendance.autoClockOut,
            timestamp: new Date()
          });
        }

        // Notify HR and Admin
        io.to('hr').emit('auto-clock-out', {
          type: 'employee_auto_clock_out',
          employee: {
            id: attendance.employee._id,
            name: `${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName}`,
            email: attendance.employee.employment.email
          },
          attendance: {
            id: attendance._id,
            date: attendance.date,
            totalHours: attendance.totalHours,
            overtimeHours: attendance.overtimeHours
          },
          autoClockOut: attendance.autoClockOut,
          timestamp: new Date()
        });

        io.to('admin').emit('auto-clock-out', {
          type: 'employee_auto_clock_out',
          employee: {
            id: attendance.employee._id,
            name: `${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName}`,
            email: attendance.employee.employment.email
          },
          attendance: {
            id: attendance._id,
            date: attendance.date,
            totalHours: attendance.totalHours,
            overtimeHours: attendance.overtimeHours
          },
          autoClockOut: attendance.autoClockOut,
          timestamp: new Date()
        });
      }

      console.log(`📢 Sent auto clock-out notifications for ${autoClockedOut.length} employees`);
    } catch (error) {
      console.error('Error sending auto clock-out notifications:', error);
    }
  }

  // Manual trigger for absent detection (for testing/admin use)
  async manualAbsentDetection() {
    console.log('🔧 Manual trigger: Absent detection');
    await this.processAbsentDetection();
  }

  // Manual trigger for auto clock-out (for testing/admin use)
  async manualAutoClockOut() {
    console.log('🔧 Manual trigger: Auto clock-out');
    await this.processAutoClockOut();
  }

  // Stop all scheduled jobs
  stop() {
    console.log('🛑 Stopping Attendance Scheduler...');
    
    for (const [name, job] of this.jobs) {
      job.stop();
      console.log(`⏹️ Stopped job: ${name}`);
    }
    
    this.jobs.clear();
    console.log('✅ Attendance Scheduler stopped');
  }

  // Get job status
  getStatus() {
    const status = {};
    for (const [name, job] of this.jobs) {
      status[name] = {
        running: job.running,
        scheduled: job.scheduled,
        lastRun: job.lastRun ? new Date(job.lastRun) : null
      };
    }
    return status;
  }
}

module.exports = new AttendanceScheduler();
