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
    
    // Schedule half-shift absent detection job
    this.scheduleHalfShiftAbsentDetection();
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
        role: { $in: ['employee', 'Employee'] }
      };

      // Add status filter - include active employees or those without status field
      query.$or = [
        { 'employment.status': 'active' },
        { 'employment.status': { $exists: false } },
        { 'employment.status': null }
      ];

      // Enhanced shift assignment logic with fallback
      if (shiftType === 'day') {
        // Include employees explicitly assigned to day shift OR flexible/missing assignments
        query.$and = [
          query.$or ? { $or: query.$or } : {},
          {
            $or: [
              { 'employment.shiftAssignment': 'day' },
              { 'employment.shiftAssignment': { $in: ['flexible', null, undefined] } }
            ]
          }
        ];
        delete query.$or;
      } else if (shiftType === 'night') {
        // Include employees explicitly assigned to night shift OR flexible/missing assignments
        query.$and = [
          query.$or ? { $or: query.$or } : {},
          {
            $or: [
              { 'employment.shiftAssignment': 'night' },
              { 'employment.shiftAssignment': { $in: ['flexible', null, undefined] } }
            ]
          }
        ];
        delete query.$or;
      } else {
        // For flexible shifts, get all active employees
        query['employment.shiftAssignment'] = { $in: ['flexible', 'day', 'night', null, undefined] };
      }

      const employees = await User.find(query)
        .select('profile.firstName profile.lastName employment.email employment.shiftAssignment employment.department employment.manager')
        .populate('employment.manager', 'profile.firstName profile.lastName email');
      
      console.log(`🔍 Employee query for ${shiftType} shift:`, {
        totalFound: employees.length,
        shiftAssignments: employees.reduce((acc, emp) => {
          const assignment = emp.employment?.shiftAssignment || 'none';
          acc[assignment] = (acc[assignment] || 0) + 1;
          return acc;
        }, {}),
        querySample: JSON.stringify(query, null, 2)
      });
      
      return employees;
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

  // Retroactive absent detection for specific date ranges
  async retroactiveAbsentDetection(startDate, endDate, shiftType = null, department = null) {
    try {
      console.log(`🔍 Starting retroactive absent detection from ${startDate} to ${endDate}`);
      const jobId = `retroactive-absent-${Date.now()}`;
      
      const start = moment(startDate).startOf('day').toDate();
      const end = moment(endDate).endOf('day').toDate();
      
      // Get all active employees
      let employeeQuery = { 
        role: { $in: ['employee', 'Employee'] }
      };

      // Add status filter - include active employees or those without status field
      employeeQuery.$or = [
        { 'employment.status': 'active' },
        { 'employment.status': { $exists: false } },
        { 'employment.status': null }
      ];
      
      // Filter by department if specified
      if (department && department !== 'all') {
        employeeQuery['employment.department'] = { $regex: department, $options: 'i' };
      }
      
      const employees = await User.find(employeeQuery)
        .select('profile.firstName profile.lastName employment.email employment.shiftAssignment employment.department employment.manager')
        .populate('employment.manager', 'profile.firstName profile.lastName email');
      
      console.log(`👥 Found ${employees.length} employees for retroactive processing`);
      
      const results = {
        processedDays: 0,
        absentRecordsCreated: 0,
        errors: []
      };
      
      // Process each day in the date range
      const currentDate = new Date(start);
      while (currentDate <= end) {
        const dayOfWeek = currentDate.getDay();
        
        // Skip weekends (Saturday = 6, Sunday = 0)
        if (dayOfWeek === 0 || dayOfWeek === 6) {
          currentDate.setDate(currentDate.getDate() + 1);
          continue;
        }
        
        results.processedDays++;
        const workDay = new Date(currentDate);
        
        // Determine shift for this day
        let targetShiftType = shiftType;
        if (!targetShiftType) {
          // Default to night shift for retroactive processing
          targetShiftType = 'night';
        }
        
        const shiftConfig = OFFICE_CONFIG.shifts[targetShiftType];
        if (!shiftConfig) {
          results.errors.push(`Invalid shift type: ${targetShiftType}`);
          currentDate.setDate(currentDate.getDate() + 1);
          continue;
        }
        
        // Get employees for this shift
        const shiftEmployees = employees.filter(emp => {
          if (targetShiftType === 'day') return emp.employment?.shiftAssignment === 'day';
          if (targetShiftType === 'night') return emp.employment?.shiftAssignment === 'night';
          return true; // Flexible or any assignment
        });
        
        console.log(`Processing ${workDay.toISOString().split('T')[0]} - ${shiftEmployees.length} employees for ${targetShiftType} shift`);
        
        for (const employee of shiftEmployees) {
          try {
            // Check if employee already has attendance for this day
            const existingAttendance = await Attendance.findOne({
              employee: employee._id,
              date: workDay,
              shiftType: targetShiftType
            });

            if (!existingAttendance) {
              // Create absent attendance record
              const absentAttendance = new Attendance({
                employee: employee._id,
                date: workDay,
                status: 'absent',
                shiftType: targetShiftType,
                shiftInfo: {
                  name: shiftConfig.name,
                  start: shiftConfig.start,
                  end: shiftConfig.end,
                  gracePeriod: shiftConfig.gracePeriod
                },
                assignedShift: employee.employment?.shiftAssignment || 'flexible',
                notes: 'Retroactively marked absent due to no attendance record',
                absentDetection: {
                  isAutoMarked: true,
                  detectedAt: new Date(),
                  detectionJobId: jobId,
                  originalStatus: 'present',
                  isRetroactive: true,
                  retroactiveProcessingDate: new Date()
                }
              });

              await absentAttendance.save();
              results.absentRecordsCreated++;
              
              console.log(`❌ Retroactively marked ${employee.profile.firstName} ${employee.profile.lastName} as absent for ${workDay.toISOString().split('T')[0]}`);
            }
          } catch (error) {
            const errorMsg = `Error processing employee ${employee._id} for ${workDay.toISOString().split('T')[0]}: ${error.message}`;
            results.errors.push(errorMsg);
            console.error(errorMsg);
          }
        }
        
        currentDate.setDate(currentDate.getDate() + 1);
      }
      
      console.log(`✅ Retroactive absent detection completed:`, results);
      return results;
      
    } catch (error) {
      console.error('❌ Error in retroactive absent detection:', error);
      throw error;
    }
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

  // Schedule half-shift absent detection job
  scheduleHalfShiftAbsentDetection() {
    const cron = require('node-cron');
    
    // Day shift: Run at 1:15 PM (half of 9:30 AM - 6:30 PM shift)
    const dayShiftJob = cron.schedule('15 13 * * *', async () => {
      await this.processHalfShiftAbsentDetection('day');
    }, {
      scheduled: false,
      timezone: 'Asia/Kolkata'
    });
    
    // Night shift: Run at 12:30 AM (half of 7:00 PM - 4:00 AM shift)
    const nightShiftJob = cron.schedule('30 0 * * *', async () => {
      await this.processHalfShiftAbsentDetection('night');
    }, {
      scheduled: false,
      timezone: 'Asia/Kolkata'
    });

    this.jobs.set('halfShiftAbsentDetectionDay', dayShiftJob);
    this.jobs.set('halfShiftAbsentDetectionNight', nightShiftJob);
    dayShiftJob.start();
    nightShiftJob.start();
    console.log('📅 Half-shift absent detection jobs scheduled (Day: 1:15 PM, Night: 12:30 AM)');
  }

  // Process half-shift absent detection
  async processHalfShiftAbsentDetection(shiftType) {
    try {
      console.log(`🔍 Starting half-shift absent detection for ${shiftType} shift...`);
      const jobId = `half-shift-absent-${shiftType}-${Date.now()}`;
      
      const now = new Date();
      const workDay = calculateWorkDay(now, shiftType);
      
      // Get all employees assigned to this shift
      const employees = await this.getEmployeesForShift(shiftType);
      console.log(`👥 Found ${employees.length} employees for ${shiftType} shift`);

      const absentEmployees = [];

      for (const employee of employees) {
        try {
          // Check if employee already has attendance for today
          const existingAttendance = await Attendance.findOne({
            employee: employee._id,
            date: workDay,
            shiftType: shiftType
          });

          if (!existingAttendance) {
            // Get shift configuration
            const shiftConfig = OFFICE_CONFIG.shifts[shiftType];
            
            // Create absent attendance record with half-shift detection flag
            const absentAttendance = new Attendance({
              employee: employee._id,
              date: workDay,
              status: 'absent',
              shiftType: shiftType,
              shiftInfo: {
                name: shiftConfig.name,
                start: shiftConfig.start,
                end: shiftConfig.end,
                gracePeriod: shiftConfig.gracePeriod
              },
              assignedShift: employee.employment?.shiftAssignment || 'flexible',
              notes: `Automatically marked absent - no clock-in by half ${shiftConfig.name}`,
              absentDetection: {
                isAutoMarked: true,
                detectedAt: now,
                detectionJobId: jobId,
                originalStatus: 'present',
                detectionType: 'half_shift',
                detectionTime: 'half_shift'
              }
            });

            await absentAttendance.save();
            absentEmployees.push({
              employee,
              attendance: absentAttendance
            });

            console.log(`❌ Half-shift absent: ${employee.profile.firstName} ${employee.profile.lastName} (${shiftType} shift)`);
          }
        } catch (error) {
          console.error(`Error processing employee ${employee._id} for half-shift detection:`, error);
        }
      }

      // Send notifications if there are absent employees
      if (absentEmployees.length > 0) {
        await this.sendAbsentNotifications(absentEmployees, OFFICE_CONFIG.shifts[shiftType], workDay);
      }

      console.log(`✅ Half-shift absent detection completed for ${shiftType}. Marked ${absentEmployees.length} employees as absent`);

    } catch (error) {
      console.error(`❌ Error in half-shift absent detection for ${shiftType}:`, error);
    }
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
