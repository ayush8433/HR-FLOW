const Attendance = require('../models/Attendance');
const User = require('../models/User');
const mongoose = require('mongoose');
const moment = require('moment');
const { 
  validateAttendance, 
  checkDuplicateClockIn, 
  validateClockOut,
  validateClockOutWithWorkDuration,
  detectShift,
  detectShiftWithAssignment,
  calculateWorkDay,
  findActiveAttendance,
  calculateWorkDuration,
  validateWorkDuration,
  formatDuration,
  generateWorkDurationWarnings,
  OFFICE_CONFIG 
} = require('../middleware/attendanceValidation');

// Helper function to get team members for a manager
const getTeamMembers = async (managerId) => {
  try {
    const User = require('../models/User');
    return await User.find({ 'employment.manager': managerId }).select('_id');
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Error getting team members:', error);
    }
    return [];
  }
};

const clockIn = async (req, res) => {
  try {
    const { location, networkInfo, notes } = req.body;
    const employeeId = req.user._id;
    const userRole = req.user.role;
    const now = new Date();

    // Prevent admin users from clocking in
    if (userRole === 'admin') {
      return res.status(403).json({ 
        success: false,
        message: 'Admin users are not allowed to clock in' 
      });
    }

    // Get employee information for shift-aware detection
    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    // Use employee-aware shift detection
    const shiftDetection = detectShiftWithAssignment(now, employee);
    
    // Check shift eligibility
    if (!shiftDetection.eligible) {
      return res.status(403).json({
        success: false,
        message: shiftDetection.message || 'Not eligible for clock-in at this time',
        shift: shiftDetection
      });
    }

    const workDay = calculateWorkDay(now, shiftDetection.shiftType);

    // Check if already clocked in for this shift
    const existingAttendance = await Attendance.findOne({
      employee: employeeId,
      date: workDay,
      shiftType: shiftDetection.shiftType
    });

    if (existingAttendance) {
      return res.status(400).json({ 
        success: false,
        message: `Already clocked in for ${shiftDetection.name}`,
        existingRecord: existingAttendance._id,
        shift: {
          type: shiftDetection.shiftType,
          name: shiftDetection.name
        }
      });
    }
    
    // Create attendance record with shift tracking
    const attendance = new Attendance({
      employee: employeeId,
      date: workDay,
      clockIn: {
        time: now,
        location: location || {},
        device: req.get('User-Agent'),
        ip: req.ip,
        networkInfo,
        notes
      },
      status: 'present',
      assignedShift: employee.employment.shiftAssignment,
      actualShift: shiftDetection.shiftType,
      earlyClockIn: shiftDetection.earlyClockIn || false,
      earlyClockInMinutes: shiftDetection.earlyClockInMinutes || 0,
      shiftType: shiftDetection.shiftType,
      shiftInfo: {
        name: shiftDetection.name,
        start: shiftDetection.start,
        end: shiftDetection.end,
        gracePeriod: shiftDetection.gracePeriod
      }
    });

    // Add validation data if available
    let warnings = [];
    let monthlyLateCount = 0;
    let salaryDeductionActive = false;
    
    if (req.attendanceValidation) {
      attendance.validation = req.attendanceValidation;
      
      // Check if late and generate warnings
      if (req.attendanceValidation.validationResults.isLate) {
        attendance.status = 'late';
        
        // Get monthly late count for warning generation
        monthlyLateCount = await getMonthlyLateCount(employeeId, now);
        
        // Check if salary deduction should be applied
        salaryDeductionActive = monthlyLateCount >= 3;
        
        // Generate warnings based on late status and monthly count
        const lateMinutes = req.attendanceValidation.validationResults.lateMinutes || 0;
        warnings = generateLateWarning(lateMinutes, monthlyLateCount, salaryDeductionActive);
        
        // Add late arrival tracking data
        attendance.lateArrivalTracking = {
          isLate: true,
          lateMinutes: lateMinutes,
          monthlyLateCount: monthlyLateCount + 1, // Include this attendance
          salaryDeductionActive,
          warnings: warnings,
          gracePeriod: shiftDetection.gracePeriod,
          shiftStart: shiftDetection.start
        };
        
        // Apply salary deduction if this is the 4th+ late arrival
        if (salaryDeductionActive) {
          attendance.salaryDeduction = {
            applied: true,
            percentage: OFFICE_CONFIG.latePolicy.salaryDeductionPercentage,
            reason: 'Exceeded monthly late arrival limit',
            appliedDate: now,
            deductionDays: 4 // As per policy
          };
        }
      }
    }

    await attendance.save();

    // Broadcast real-time attendance update to relevant roles
    const io = global.io;
    if (io) {
      try {
        // Get employee details for broadcasting
        const populatedAttendance = await Attendance.findById(attendance._id)
          .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department');

        // Broadcast to admin and HR rooms
        io.to('admin').emit('attendance-update', {
          type: 'clock-in',
          action: 'created',
          attendance: populatedAttendance,
          timestamp: new Date()
        });

        io.to('hr').emit('attendance-update', {
          type: 'clock-in',
          action: 'created',
          attendance: populatedAttendance,
          timestamp: new Date()
        });

        // Broadcast to manager if employee has one
        if (populatedAttendance.employee && populatedAttendance.employee._id) {
          // Find if employee has a manager
          const User = require('../models/User');
          const employeeData = await User.findById(populatedAttendance.employee._id).select('employment.manager');
          
          if (employeeData && employeeData.employment && employeeData.employment.manager) {
            io.to(`manager-${employeeData.employment.manager}`).emit('attendance-update', {
              type: 'clock-in',
              action: 'created',
              attendance: populatedAttendance,
              timestamp: new Date()
            });
          }
        }

        console.log('Broadcasted clock-in event to admin, hr, and manager rooms');
      } catch (broadcastError) {
        console.error('Error broadcasting attendance update:', broadcastError);
      }
    }

    res.status(201).json({
      success: true,
      message: attendance.status === 'late' ? `Clocked in late for ${shiftDetection.name}` : `Clocked in successfully for ${shiftDetection.name}`,
      data: attendance,
      warnings: warnings.length > 0 ? warnings : undefined,
      shift: {
        type: shiftDetection.shiftType,
        name: shiftDetection.name,
        hours: `${shiftDetection.start} - ${shiftDetection.end}`,
        gracePeriod: `${shiftDetection.gracePeriod} minutes`,
        eligible: shiftDetection.eligible,
        earlyClockIn: shiftDetection.earlyClockIn,
        earlyClockInMinutes: shiftDetection.earlyClockInMinutes
      },
      validation: req.attendanceValidation ? {
        method: req.attendanceValidation.validationMethod,
        riskScore: req.attendanceValidation.riskAssessment.riskScore,
        requiresReview: req.attendanceValidation.riskAssessment.requiresReview,
        accessLevel: req.attendanceValidation.accessLevel || 'limited',
        isLate: req.attendanceValidation.validationResults.isLate || false,
        lateMinutes: req.attendanceValidation.validationResults.lateMinutes || 0
      } : null,
      latePolicy: {
        monthlyLateCount: monthlyLateCount,
        salaryDeductionActive,
        maxLateEntries: OFFICE_CONFIG.latePolicy.maxLateEntriesPerMonth,
        deductionPercentage: OFFICE_CONFIG.latePolicy.salaryDeductionPercentage
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Clock in error:', error);
    }
    res.status(500).json({ 
      success: false, 
      message: 'Server error during clock in',
      error: error.message 
    });
  }
};

// Helper function to generate late arrival warnings
const generateLateWarning = (lateMinutes, monthlyLateCount, salaryDeductionActive) => {
  const warnings = [];
  
  // Immediate late warning
  if (lateMinutes > 0) {
    warnings.push({
      type: 'late_arrival',
      message: `You are ${lateMinutes}+ minutes late`,
      severity: 'warning'
    });
  }
  
  // Policy warnings based on monthly count
  if (monthlyLateCount === 0) {
    warnings.push({
      type: 'policy_warning',
      message: 'Please note that 3 late arrivals per month will result in 50% salary deduction for 4 days',
      severity: 'info'
    });
  } else if (monthlyLateCount === 1) {
    warnings.push({
      type: 'progressive_warning',
      message: 'You are late again. This is your 2nd late arrival this month. One more late arrival will trigger salary deduction.',
      severity: 'warning'
    });
  } else if (monthlyLateCount === 2) {
    warnings.push({
      type: 'final_warning',
      message: 'This is your 3rd late arrival this month. Salary deduction (50% for 4 days) will be applied to all days this month.',
      severity: 'error'
    });
  } else if (monthlyLateCount >= 3) {
    warnings.push({
      type: 'deduction_active',
      message: 'Salary deduction is already applied for this month. Please maintain punctuality.',
      severity: 'error'
    });
  }
  
  return warnings;
};

// Helper function to calculate monthly late arrivals
const getMonthlyLateCount = async (employeeId, currentDate = new Date()) => {
  try {
    const startOfMonth = moment(currentDate).startOf('month').toDate();
    const endOfMonth = moment(currentDate).endOf('month').toDate();
    
    const lateAttendances = await Attendance.find({
      employee: employeeId,
      date: {
        $gte: startOfMonth,
        $lte: endOfMonth
      },
      'lateArrivalTracking.isLate': true
    });
    
    return lateAttendances.length;
  } catch (error) {
    console.error('Error calculating monthly late count:', error);
    return 0;
  }
};

// Helper function to calculate work day based on shift
const calculateDistanceFromOffice = (location) => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (OFFICE_CONFIG.location.latitude * Math.PI) / 180;
  const φ2 = (location.latitude * Math.PI) / 180;
  const Δφ = ((location.latitude - OFFICE_CONFIG.location.latitude) * Math.PI) / 180;
  const Δλ = ((location.longitude - OFFICE_CONFIG.location.longitude) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

// Helper function to calculate late minutes
const calculateLateMinutes = (clockInTime) => {
  const now = new Date(clockInTime);
  const [startHour, startMinute] = OFFICE_CONFIG.workingHours.start.split(':').map(Number);
  const graceEndTime = new Date(now);
  graceEndTime.setHours(startHour, startMinute + OFFICE_CONFIG.workingHours.gracePeriod, 0, 0);
  
  if (now > graceEndTime) {
    return Math.floor((now - graceEndTime) / (1000 * 60));
  }
  return 0;
};

// Helper function to calculate salary deduction
const calculateSalaryDeduction = async (employeeId, deductionPercentage) => {
  try {
    const employee = await User.findById(employeeId).select('employment.salary');
    if (employee && employee.employment && employee.employment.salary) {
      const dailySalary = employee.employment.salary / 30; // Assuming 30 days month
      return (dailySalary * deductionPercentage) / 100;
    }
    return 0;
  } catch (error) {
    return 0;
  };
};

const clockOut = async (req, res) => {
  try {
    const { location, networkInfo, notes } = req.body;
    const employeeId = req.user._id;
    const userRole = req.user.role;
    const now = new Date();

    // Prevent admin users from clocking out
    if (userRole === 'admin') {
      return res.status(403).json({ 
        success: false,
        message: 'Admin users are not allowed to clock out' 
      });
    }

    // Find the most recent active attendance record
    const attendance = await findActiveAttendance(employeeId, now);

    if (!attendance || !attendance.clockIn || !attendance.clockIn.time) {
      return res.status(400).json({ 
        success: false,
        message: 'No active clock-in found. Please clock in first.' 
      });
    }

    if (attendance.clockOut && attendance.clockOut.time) {
      return res.status(400).json({ 
        success: false,
        message: 'Already clocked out for this shift' 
      });
    }

    // Enhanced clock-out data
    attendance.clockOut = {
      time: now,
      location: location || {},
      device: req.get('User-Agent'),
      ip: req.ip,
      networkInfo,
      notes
    };

    // Update authentication data for clock-out
    if (req.attendanceValidation) {
      attendance.validation = req.attendanceValidation;
    }

    // Calculate work duration with enhanced validation
    const clockInTime = new Date(attendance.clockIn.time);
    const workDurationValidation = validateWorkDuration(
      clockInTime,
      now,
      attendance.shiftType
    );

    // Store work duration data
    attendance.workDuration = workDurationValidation;
    attendance.totalHours = workDurationValidation.durationHours;

    // Add work duration warnings to attendance record
    if (workDurationValidation.warnings && workDurationValidation.warnings.length > 0) {
      attendance.workDurationWarnings = workDurationValidation.warnings;
    }

    // Update status based on work duration
    if (workDurationValidation.isMinimumDurationMet) {
      attendance.status = attendance.status === 'late' ? 'late' : 'present';
    } else {
      attendance.status = 'incomplete_shift';
    }
    
    // Update shift details
    if (attendance.shiftDetails) {
      attendance.shiftDetails.actualClockOut = now;
      attendance.shiftDetails.workDuration = workDurationValidation;
    }

    if (notes) attendance.notes = notes;

    // Calculate geofencing for clock-out if location provided
    if (location && location.latitude && location.longitude) {
      const distance = calculateDistanceFromOffice(location);
      if (!attendance.geofencing) {
        attendance.geofencing = {};
      }
      attendance.geofencing.clockOutDistance = distance;
      attendance.geofencing.withinGeofence = distance <= OFFICE_CONFIG.geofenceRadius;
    }

    await attendance.save();

    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId');

    // Broadcast real-time attendance update to relevant roles
    const io = global.io;
    if (io) {
      try {
        // Broadcast to admin and HR rooms
        io.to('admin').emit('attendance-update', {
          type: 'clock-out',
          action: 'updated',
          attendance: populatedAttendance,
          timestamp: new Date()
        });

        io.to('hr').emit('attendance-update', {
          type: 'clock-out',
          action: 'updated',
          attendance: populatedAttendance,
          timestamp: new Date()
        });

        // Broadcast to manager if employee has one
        if (populatedAttendance.employee && populatedAttendance.employee._id) {
          // Find if employee has a manager
          const User = require('../models/User');
          const employeeData = await User.findById(populatedAttendance.employee._id).select('employment.manager');
          
          if (employeeData && employeeData.employment && employeeData.employment.manager) {
            io.to(`manager-${employeeData.employment.manager}`).emit('attendance-update', {
              type: 'clock-out',
              action: 'updated',
              attendance: populatedAttendance,
              timestamp: new Date()
            });
          }
        }

        console.log('Broadcasted clock-out event to admin, hr, and manager rooms');
      } catch (broadcastError) {
        console.error('Error broadcasting attendance update:', broadcastError);
      }
    }

    res.json({
      success: true,
      message: workDurationValidation.isMinimumDurationMet ? 
        `Clocked out successfully for ${attendance.shiftInfo?.name || 'shift'}` :
        `Clocked out with incomplete duration for ${attendance.shiftInfo?.name || 'shift'}`,
      attendance: populatedAttendance,
      shift: {
        type: attendance.shiftType,
        name: attendance.shiftInfo?.name || 'Unknown Shift',
        hours: attendance.shiftInfo ? `${attendance.shiftInfo.start} - ${attendance.shiftInfo.end}` : 'Unknown'
      },
      workDuration: {
        duration: workDurationValidation.formattedDuration,
        durationHours: workDurationValidation.durationHours,
        minimumHours: workDurationValidation.minimumHours,
        isMinimumMet: workDurationValidation.isMinimumDurationMet,
        shortfall: workDurationValidation.durationShortfall,
        expectedClockOutTime: workDurationValidation.expectedClockOutTime,
        warnings: workDurationValidation.warnings
      },
      summary: {
        totalHours: attendance.totalHours,
        overtimeHours: attendance.overtimeHours || 0,
        status: attendance.status,
        workDurationCompliance: workDurationValidation.isMinimumDurationMet
      },
      warnings: workDurationValidation.warnings.length > 0 ? workDurationValidation.warnings : undefined
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Clock out error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error during clock out' 
    });
  }
};

// Get work duration validation status for active attendance
const getWorkDurationStatus = async (req, res) => {
  try {
    console.log('🔧 [DEBUG] getWorkDurationStatus called by user:', req.user?.email, 'role:', req.user?.role);
    
    const employeeId = req.user._id || req.user.id;
    const now = new Date();
    
    console.log('🔧 [DEBUG] Looking for active attendance for employee:', employeeId);
    // Find most recent active attendance record
    const activeAttendance = await findActiveAttendance(employeeId, now);
    
    if (!activeAttendance) {
      console.log('🔧 [DEBUG] No active attendance found for employee:', employeeId);
      return res.status(404).json({
        success: false,
        message: 'No active attendance found',
        metadata: {
          mode: 'production',
          employeeId: employeeId,
          timestamp: now
        }
      });
    }
    
    console.log('🔧 [DEBUG] Found active attendance:', activeAttendance._id);
    // Calculate current work duration
    const currentWorkDuration = calculateWorkDuration(
      activeAttendance.clockIn.time,
      now
    );
    
    // Validate against minimum requirements
    const workDurationValidation = validateWorkDuration(
      activeAttendance.clockIn.time,
      now,
      activeAttendance.shiftType
    );
    
    res.json({
      success: true,
      message: 'Work duration status retrieved successfully',
      attendance: {
        id: activeAttendance._id,
        clockInTime: activeAttendance.clockIn.time,
        shiftType: activeAttendance.shiftType,
        shiftInfo: activeAttendance.shiftInfo
      },
      currentWorkDuration: {
        duration: currentWorkDuration.formattedDuration,
        durationHours: currentWorkDuration.durationHours,
        durationMinutes: currentWorkDuration.durationMinutes
      },
      workDurationValidation: {
        minimumHours: workDurationValidation.minimumHours,
        isMinimumMet: workDurationValidation.isMinimumDurationMet,
        durationShortfall: workDurationValidation.durationShortfall,
        expectedClockOutTime: workDurationValidation.expectedClockOutTime,
        timeUntilMinimum: workDurationValidation.expectedClockOutTime > now ? 
          formatDuration(workDurationValidation.expectedClockOutTime - now) : 'Minimum duration met',
        warnings: workDurationValidation.warnings,
        shouldBlockClockOut: workDurationValidation.shouldBlockClockOut
      },
      requirements: {
        minimumWorkHours: OFFICE_CONFIG.workDuration.minimumHours,
        earlyClockOutThreshold: OFFICE_CONFIG.workDuration.earlyClockOutThreshold,
        enforcementEnabled: OFFICE_CONFIG.workDuration.enforceMinimumDuration
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get work duration status error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching work duration status' 
    });
  }
};

// Get attendance validation status
const getValidationStatus = async (req, res) => {
  try {
    const { location, networkInfo } = req.body;
    
    // Simulate validation without actually clocking in
    const mockReq = {
      body: { location, networkInfo },
      ip: req.ip,
      headers: req.headers,
      get: (header) => req.headers[header.toLowerCase()]
    };

    const validation = await new Promise((resolve, reject) => {
      validateAttendance(mockReq, {
        status: () => ({ json: resolve }),
        json: resolve
      }, () => {});
    });

    res.json({
      success: true,
      validation: validation,
      officeConfig: {
        location: OFFICE_CONFIG.location,
        radius: OFFICE_CONFIG.geofenceRadius,
        workingHours: OFFICE_CONFIG.workingHours
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Validation status error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error during validation check' 
    });
  }
};

// Get attendance calendar data
const getAttendanceCalendar = async (req, res) => {
  try {
    const { year, month, employeeId } = req.query;
    const targetYear = parseInt(year) || moment().year();
    const targetMonth = parseInt(month) || moment().month() + 1;
    
    const startDate = moment([targetYear, targetMonth - 1, 1]).startOf('month').toDate();
    const endDate = moment([targetYear, targetMonth - 1, 1]).endOf('month').toDate();

    let filter = {
      date: { $gte: startDate, $lte: endDate }
    };

    // Filter by employee if specified
    if (employeeId) {
      if (!['admin', 'hr'].includes(req.user.role) && employeeId !== req.user.id) {
        return res.status(403).json({ 
          success: false,
          message: 'Access denied' 
        });
      }
      filter.employee = employeeId;
    } else if (!['admin', 'hr'].includes(req.user.role)) {
      filter.employee = req.user._id;
    }

    const attendances = await Attendance.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .sort({ date: 1 });

    // Format data for calendar
    const calendarData = attendances.map(att => ({
      date: moment(att.date).format('YYYY-MM-DD'),
      status: att.status,
      clockIn: att.clockIn.time,
      clockOut: att.clockOut.time,
      totalHours: att.totalHours,
      overtimeHours: att.overtimeHours,
      isLate: att.shiftDetails?.isLate || false,
      lateMinutes: att.shiftDetails?.lateMinutes || 0,
      withinGeofence: att.geofencing?.withinGeofence,
      riskScore: att.riskAssessment?.riskScore || 0,
      requiresReview: att.riskAssessment?.requiresReview || false
    }));

    // Calculate monthly summary
    const summary = {
      totalDays: attendances.length,
      presentDays: attendances.filter(a => a.status === 'present' || a.status === 'late').length,
      absentDays: attendances.filter(a => a.status === 'absent').length,
      lateDays: attendances.filter(a => a.status === 'late').length,
      halfDays: attendances.filter(a => a.status === 'half-day').length,
      totalHours: attendances.reduce((sum, a) => sum + (a.totalHours || 0), 0),
      totalOvertime: attendances.reduce((sum, a) => sum + (a.overtimeHours || 0), 0),
      averageHoursPerDay: attendances.length > 0 ? 
        attendances.reduce((sum, a) => sum + (a.totalHours || 0), 0) / attendances.length : 0
    };

    res.json({
      success: true,
      message: 'Attendance calendar retrieved successfully',
      calendar: calendarData,
      summary,
      period: { year: targetYear, month: targetMonth }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get attendance calendar error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching attendance calendar' 
    });
  }
};

// Get high-risk attendance records for admin review
const getHighRiskAttendances = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { page = 1, limit = 20, startDate, endDate } = req.query;
    
    let filter = {
      'riskAssessment.requiresReview': true,
      'riskAssessment.riskScore': { $gt: 50 }
    };

    if (startDate && endDate) {
      filter.date = {
        $gte: moment(startDate).startOf('day').toDate(),
        $lte: moment(endDate).endOf('day').toDate()
      };
    }

    const attendances = await Attendance.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .sort({ date: -1, 'riskAssessment.riskScore': -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Attendance.countDocuments(filter);

    res.json({
      success: true,
      message: 'High-risk attendances retrieved successfully',
      attendances,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get high-risk attendances error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching high-risk attendances' 
    });
  }
};

const getAttendanceHistory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      startDate,
      endDate,
      status,
      employeeId,
      dateRange,
      department,
      search
    } = req.query;

    console.log('🔍 [ATTENDANCE_HISTORY] Incoming request:');
    console.log('  - User:', req.user.email, 'Role:', req.user.role);
    console.log('  - Query params:', { page, limit, startDate, endDate, status, employeeId, dateRange, department, search });
    console.log('  - Full query string:', JSON.stringify(req.query, null, 2));

    // Build filter
    const filter = {};
    
    // Role-based access control
    if (req.user.role === 'admin' || req.user.role === 'hr') {
      // Admin/HR can see all attendance
      if (employeeId) {
        filter.employee = employeeId;
      }
    } else if (req.user.role === 'manager') {
      // Manager can see their team's attendance and their own
      const teamMembers = await getTeamMembers(req.user._id);
      const teamMemberIds = teamMembers.map(member => member._id.toString());
      teamMemberIds.push(req.user._id); // Include manager's own attendance
      
      if (employeeId) {
        // If specific employee requested, check if they're in the team
        if (employeeId === req.user.id || teamMemberIds.includes(employeeId)) {
          filter.employee = employeeId;
        } else {
          return res.status(403).json({ message: 'Access denied' });
        }
      } else {
        filter.employee = { $in: teamMemberIds };
      }
    } else {
      // Employee can only see their own attendance
      if (employeeId && employeeId !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
      filter.employee = req.user._id;
    }

    // Handle date range conversion
    if (dateRange && !startDate && !endDate) {
      const now = moment();
      switch (dateRange) {
        case 'today':
          // For night shift, "today" means the current work day
          const currentHour = now.hour();
          let workDayStart, workDayEnd;
          
          if (currentHour < 19) {
            // Before 7:00 PM, work day is yesterday
            workDayStart = moment().subtract(1, 'day').startOf('day');
            workDayEnd = moment().subtract(1, 'day').endOf('day');
          } else {
            // 7:00 PM or later, work day is today
            workDayStart = moment().startOf('day');
            workDayEnd = moment().endOf('day');
          }
          
          filter.date = {
            $gte: workDayStart.toDate(),
            $lte: workDayEnd.toDate()
          };
          break;
        case 'week':
          filter.date = {
            $gte: now.startOf('week').toDate(),
            $lte: now.endOf('week').toDate()
          };
          break;
        case 'month':
          filter.date = {
            $gte: now.startOf('month').toDate(),
            $lte: now.endOf('month').toDate()
          };
          break;
        case 'all':
          // No date filter for "all"
          break;
        default:
          break;
      }
    } else if (startDate && endDate) {
      filter.date = {
        $gte: moment(startDate).startOf('day').toDate(),
        $lte: moment(endDate).endOf('day').toDate()
      };
    }

    // Handle status filtering - fix "all" status
    if (status && status !== 'all') {
      filter.status = status;
    }
    // If status is 'all' or not provided, don't add status filter to show all records

    // Build population filter for department and search
    let populateOptions = {
      path: 'employee',
      select: 'profile.firstName profile.lastName employment.employeeId employment.department'
    };

    // If department filter is specified, add to filter
    if (department && department !== 'all') {
      console.log('🔍 [DEPT_FILTER] Processing department filter:', department);
      
      // Always use case-insensitive search for department
      const employees = await User.find({ 
        'employment.department': { $regex: department, $options: 'i' } 
      }).select('_id employment.department');
      const employeeIds = employees.map(emp => emp._id);
      
      console.log('🔍 [DEPT_FILTER] Found employees for department "' + department + '":', employees.length);
      console.log('🔍 [DEPT_FILTER] Employee departments found:');
      employees.forEach(emp => {
        console.log('  - Dept:', emp.employment?.department, 'ID:', emp._id);
      });
      
      // Debug: Check what departments actually exist
      const allDepts = await User.distinct('employment.department');
      console.log('🔍 [DEPT_FILTER] All available departments:', allDepts);
      
      if (filter.employee) {
        // If there's already an employee filter, intersect with department filter
        if (Array.isArray(filter.employee.$in)) {
          const originalIds = filter.employee.$in;
          filter.employee.$in = filter.employee.$in.filter(id => employeeIds.includes(id));
          console.log('🔍 [DEPT_FILTER] Intersected with existing employee filter:');
          console.log('  - Original IDs:', originalIds.map(id => id.toString()));
          console.log('  - After intersection:', filter.employee.$in.map(id => id.toString()));
        } else {
          filter.employee = { $in: employeeIds };
          console.log('🔍 [DEPT_FILTER] Set employee filter to department IDs:', employeeIds.map(id => id.toString()));
        }
      } else {
        filter.employee = { $in: employeeIds };
        console.log('🔍 [DEPT_FILTER] Set employee filter to department IDs:', employeeIds.map(id => id.toString()));
      }
      
      console.log('🔍 [DEPT_FILTER] Final filter.employee:', JSON.stringify(filter.employee, null, 2));
    }

    const attendances = await Attendance.find(filter)
      .populate(populateOptions)
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    console.log('🔍 [DEPT_FILTER] Attendance query results:', attendances.length, 'records');
    if (department && department !== 'all') {
      console.log('🔍 [DEPT_FILTER] Sample attendance records for department "' + department + '":');
      attendances.slice(0, 3).forEach((att, idx) => {
        console.log(`  ${idx + 1}. ${att.employee?.profile?.firstName} ${att.employee?.profile?.lastName} | Dept: ${att.employee?.employment?.department} | Date: ${att.date}`);
      });
    }

    // Apply search filter if provided (frontend filtering for now)
    let filteredAttendances = attendances;
    if (search && search.trim()) {
      const searchTerm = search.toLowerCase().trim();
      filteredAttendances = attendances.filter(att => {
        const firstName = att.employee?.profile?.firstName?.toLowerCase() || '';
        const lastName = att.employee?.profile?.lastName?.toLowerCase() || '';
        const employeeId = att.employee?.employment?.employeeId?.toLowerCase() || '';
        return firstName.includes(searchTerm) || 
               lastName.includes(searchTerm) || 
               employeeId.includes(searchTerm);
      });
    }

    const total = await Attendance.countDocuments(filter);

    res.json({
      message: 'Attendance history retrieved successfully',
      attendances: filteredAttendances,
      total,
      totalPages: Math.ceil(total / limit),
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get attendance history error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching attendance history' });
  }
};

const getTodayAttendance = async (req, res) => {
  try {
    const now = new Date();
    const currentHour = now.getHours();
    
    // For night shift, determine which dates to show
    // Show current shift (if clocked in) and previous shift (if completed)
    let dates = [];
    
    if (currentHour < 4) {
      // Before 4:00 AM - show yesterday's shift (still ongoing) and day before yesterday's shift
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      
      const dayBeforeYesterday = new Date(now);
      dayBeforeYesterday.setDate(dayBeforeYesterday.getDate() - 2);
      dayBeforeYesterday.setHours(0, 0, 0, 0);
      
      dates = [dayBeforeYesterday, yesterday];
    } else if (currentHour < 19) {
      // Between 4:00 AM and 7:00 PM - show yesterday's shift (completed) and today's upcoming shift
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      
      const today = new Date(now);
      today.setHours(0, 0, 0, 0);
      
      dates = [yesterday, today];
    } else {
      // 7:00 PM or later - show today's shift (ongoing) and yesterday's shift
      const today = new Date(now);
      today.setHours(0, 0, 0, 0);
      
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(0, 0, 0, 0);
      
      dates = [yesterday, today];
    }

    let filter = { date: { $in: dates } };

    // Role-based access control
    if (req.user.role === 'admin' || req.user.role === 'hr') {
      // Admin/HR can see all attendance
      // No additional filter needed
    } else if (req.user.role === 'manager') {
      // Manager can see their team's attendance and their own
      const teamMembers = await getTeamMembers(req.user._id);
      const teamMemberIds = teamMembers.map(member => member._id.toString());
      teamMemberIds.push(req.user._id); // Include manager's own attendance
      filter.employee = { $in: teamMemberIds };
    } else {
      // Employee can only see their own attendance
      filter.employee = req.user._id;
    }

    const attendances = await Attendance.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department')
      .sort({ 'clockIn.time': -1 });

    res.json({
      message: 'Today\'s attendance retrieved successfully',
      attendances
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get today attendance error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching today\'s attendance' });
  }
};

const addBreak = async (req, res) => {
  try {
    const { type, startTime } = req.body;
    const employeeId = req.user._id;
    const now = new Date();
    const currentHour = now.getHours();
    
    // For night shift, determine the correct work day
    let workDay;
    if (currentHour < 19) {
      // Before 7:00 PM, this is still the previous day's shift
      workDay = new Date(now);
      workDay.setDate(workDay.getDate() - 1);
      workDay.setHours(0, 0, 0, 0);
    } else {
      // 7:00 PM or later, this is today's shift
      workDay = new Date(now);
      workDay.setHours(0, 0, 0, 0);
    }

    const attendance = await Attendance.findOne({
      employee: employeeId,
      date: workDay
    });

    if (!attendance || !attendance.clockIn.time) {
      return res.status(400).json({ message: 'No clock in record found for this shift' });
    }

    // Add break
    attendance.breaks.push({
      startTime: startTime || new Date(),
      type: type || 'lunch'
    });

    await attendance.save();

    res.json({
      message: 'Break started successfully',
      attendance
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Add break error:', error);
    }
    res.status(500).json({ message: 'Server error while adding break' });
  }
};

const endBreak = async (req, res) => {
  try {
    const { breakIndex } = req.params;
    const employeeId = req.user._id;
    const now = new Date();
    const currentHour = now.getHours();
    
    // For night shift, determine the correct work day
    let workDay;
    if (currentHour < 19) {
      // Before 7:00 PM, this is still the previous day's shift
      workDay = new Date(now);
      workDay.setDate(workDay.getDate() - 1);
      workDay.setHours(0, 0, 0, 0);
    } else {
      // 7:00 PM or later, this is today's shift
      workDay = new Date(now);
      workDay.setHours(0, 0, 0, 0);
    }

    const attendance = await Attendance.findOne({
      employee: employeeId,
      date: workDay
    });

    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    const breakItem = attendance.breaks[breakIndex];
    if (!breakItem) {
      return res.status(404).json({ message: 'Break record not found' });
    }

    if (breakItem.endTime) {
      return res.status(400).json({ message: 'Break already ended' });
    }

    breakItem.endTime = new Date();
    breakItem.duration = (breakItem.endTime - breakItem.startTime) / (1000 * 60 * 60);

    // Recalculate total hours
    attendance.calculateHours();
    await attendance.save();

    res.json({
      message: 'Break ended successfully',
      attendance
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('End break error:', error);
    }
    res.status(500).json({ message: 'Server error while ending break' });
  }
};

const getAttendanceStats = async (req, res) => {
  try {
    const { startDate, endDate, department } = req.query;
    
    // Default to current month
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = {
      date: { $gte: start, $lte: end }
    };

    // If department is specified, filter by department
    if (department && ['admin', 'hr'].includes(req.user.role)) {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    } else if (!['admin', 'hr'].includes(req.user.role)) {
      // Non-admin/HR can only see their own stats
      matchStage.employee = req.user.id;
    }

    const stats = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalHours: { $sum: '$totalHours' },
          overtimeHours: { $sum: '$overtimeHours' }
        }
      }
    ]);

    const summary = {
      present: 0,
      absent: 0,
      late: 0,
      halfDay: 0,
      totalHours: 0,
      overtimeHours: 0
    };

    stats.forEach(stat => {
      summary[stat._id] = stat.count;
      summary.totalHours += stat.totalHours || 0;
      summary.overtimeHours += stat.overtimeHours || 0;
    });

    res.json({
      message: 'Attendance statistics retrieved successfully',
      stats: summary,
      period: { start, end }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get attendance stats error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching attendance statistics' });
  }
};

const approveAttendance = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const attendance = await Attendance.findById(id);
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    attendance.approvedBy = req.user.id;
    attendance.approvedAt = new Date();
    if (notes) attendance.notes = notes;

    await attendance.save();

    res.json({
      message: 'Attendance approved successfully',
      attendance
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Approve attendance error:', error);
    }
    res.status(500).json({ message: 'Server error while approving attendance' });
  }
};

// Get comprehensive admin dashboard data
const getAdminDashboard = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, dateRange } = req.query;
    
    // Handle date range parameter
    let start, end;
    if (startDate && endDate) {
      // Use explicit date range if provided
      start = moment(startDate).startOf('day').toDate();
      end = moment(endDate).endOf('day').toDate();
    } else if (dateRange) {
      // Handle dateRange parameter
      switch (dateRange.toLowerCase()) {
        case 'today':
          start = moment().startOf('day').toDate();
          end = moment().endOf('day').toDate();
          break;
        case 'week':
          start = moment().startOf('week').toDate();
          end = moment().endOf('week').toDate();
          break;
        case 'month':
          start = moment().startOf('month').toDate();
          end = moment().endOf('month').toDate();
          break;
        case 'year':
          start = moment().startOf('year').toDate();
          end = moment().endOf('year').toDate();
          break;
        default:
          // Default to today if invalid dateRange
          start = moment().startOf('day').toDate();
          end = moment().endOf('day').toDate();
      }
    } else {
      // Default to today (changed from month to match frontend expectation)
      start = moment().startOf('day').toDate();
      end = moment().endOf('day').toDate();
    }

    // Get overall attendance statistics
    const overallStats = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          avgRiskScore: { $avg: '$riskAssessment.riskScore' },
          highRiskCount: { $sum: { $cond: [{ $gt: ['$riskAssessment.riskScore', 50] }, 1, 0] } }
        }
      }
    ]);

    // Get department-wise statistics
    const departmentStats = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employeeInfo.employment.department',
          totalEmployees: { $addToSet: '$employee' },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$totalEmployees' }
        }
      },
      {
        $project: {
          department: '$_id',
          totalEmployees: 1,
          employeeCount: 1,
          presentDays: 1,
          absentDays: 1,
          lateDays: 1,
          halfDays: 1,
          totalHours: 1,
          totalOvertime: 1,
          attendanceRate: { 
            $multiply: [{ $divide: ['$presentDays', { $add: ['$presentDays', '$absentDays', '$halfDays'] }] }, 100] 
          }
        }
      }
    ]);

    // Get employee-wise summary
    const employeeSummary = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employee',
          employee: { $first: '$employeeInfo' },
          totalDays: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          avgRiskScore: { $avg: '$riskAssessment.riskScore' },
          highRiskCount: { $sum: { $cond: [{ $gt: ['$riskAssessment.riskScore', 50] }, 1, 0] } }
        }
      },
      {
        $project: {
          employee: {
            _id: '$employee._id',
            firstName: '$employee.profile.firstName',
            lastName: '$employee.profile.lastName',
            email: '$employee.email',
            employeeId: '$employee.employment.employeeId',
            department: '$employee.employment.department',
            position: '$employee.employment.position'
          },
          totalDays: 1,
          presentDays: 1,
          absentDays: 1,
          lateDays: 1,
          halfDays: 1,
          totalHours: { $round: ['$totalHours', 2] },
          totalOvertime: { $round: ['$totalOvertime', 2] },
          attendanceRate: { 
            $round: [{ $multiply: [{ $divide: ['$presentDays', '$totalDays'] }, 100] }, 1] 
          },
          avgRiskScore: { $round: ['$avgRiskScore', 1] },
          highRiskCount: 1
        }
      },
      { $sort: { attendanceRate: -1 } }
    ]);

    // Get recent high-risk attendances
    const recentHighRisk = await Attendance.find({
      date: { $gte: start, $lte: end },
      'riskAssessment.riskScore': { $gt: 50 }
    })
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .sort({ date: -1, 'riskAssessment.riskScore': -1 })
      .limit(10);

    // Get daily attendance trend
    const dailyTrend = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
          present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDay: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Get work duration analytics
    const workDurationAnalytics = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end }, workDuration: { $exists: true } } },
      {
        $group: {
          _id: null,
          totalWorkRecords: { $sum: 1 },
          totalWorkHours: { $sum: '$workDuration.durationHours' },
          compliantShifts: { $sum: { $cond: ['$workDuration.isMinimumDurationMet', 1, 0] } },
          incompleteShifts: { $sum: { $cond: [{ $not: ['$workDuration.isMinimumDurationMet'] }, 1, 0] } },
          avgWorkHours: { $avg: '$workDuration.durationHours' },
          totalShortfall: { $sum: '$workDuration.durationShortfall' }
        }
      }
    ]);

    const workDurationStats = workDurationAnalytics[0] || {
      totalWorkRecords: 0,
      totalWorkHours: 0,
      compliantShifts: 0,
      incompleteShifts: 0,
      avgWorkHours: 0,
      totalShortfall: 0
    };

    // Calculate compliance rate
    const complianceRate = workDurationStats.totalWorkRecords > 0 ? 
      (workDurationStats.compliantShifts / workDurationStats.totalWorkRecords * 100) : 0;

    const workDurationData = {
      averageHours: workDurationStats.avgWorkHours,
      complianceRate: complianceRate,
      incompleteShifts: workDurationStats.incompleteShifts,
      totalShortfall: workDurationStats.totalShortfall,
      totalWorkRecords: workDurationStats.totalWorkRecords,
      compliantShifts: workDurationStats.compliantShifts
    };

    res.json({
      success: true,
      message: 'Admin dashboard data retrieved successfully',
      period: { start, end },
      overview: overallStats[0] || {},
      departmentStats,
      employeeSummary,
      recentHighRisk,
      dailyTrend,
      workDurationAnalytics: workDurationData
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get admin dashboard error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching admin dashboard data' 
    });
  }
};

// Export attendance data
const exportAttendanceData = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, format = 'json', department, employeeId } = req.query;
    
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = { date: { $gte: start, $lte: end } };

    if (department) {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    }

    if (employeeId) {
      matchStage.employee = employeeId;
    }

    const attendanceData = await Attendance.find(matchStage)
      .populate('employee', 'profile.firstName profile.lastName email employment.employeeId employment.department employment.position')
      .sort({ date: -1, 'clockIn.time': -1 });

    if (format === 'csv') {
      const CSV = require('csv-string');
      const csvData = attendanceData.map(record => ({
        Date: moment(record.date).format('YYYY-MM-DD'),
        'Employee ID': record.employee.employment.employeeId,
        Name: `${record.employee.profile.firstName} ${record.employee.profile.lastName}`,
        Department: record.employee.employment.department,
        Position: record.employee.employment.position,
        Status: record.status,
        'Clock In': record.clockIn.time ? moment(record.clockIn.time).format('HH:mm') : '',
        'Clock Out': record.clockOut.time ? moment(record.clockOut.time).format('HH:mm') : '',
        'Total Hours': record.totalHours || 0,
        'Overtime Hours': record.overtimeHours || 0,
        'Late Minutes': record.shiftDetails?.lateMinutes || 0,
        'Within Geofence': record.geofencing?.withinGeofence || false,
        'Risk Score': record.riskAssessment?.riskScore || 0,
        'Requires Review': record.riskAssessment?.requiresReview || false
      }));

      const csv = CSV.stringify(csvData, { header: true });
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=attendance_${moment(start).format('YYYY-MM-DD')}_to_${moment(end).format('YYYY-MM-DD')}.csv`);
      res.send(csv);
    } else {
      res.json({
        success: true,
        message: 'Attendance data exported successfully',
        period: { start, end },
        data: attendanceData
      });
    }
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Export attendance data error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while exporting attendance data' 
    });
  }
};

// Get payroll summary with attendance details
const getPayrollSummary = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate } = req.query;
    
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    const payrollData = await Payroll.find({
      'payPeriod.startDate': { $gte: start },
      'payPeriod.endDate': { $lte: end }
    })
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department employment.position')
      .populate('approvedBy', 'profile.firstName profile.lastName')
      .sort({ 'payPeriod.startDate': -1 });

    // Calculate summary statistics
    const summary = {
      totalEmployees: payrollData.length,
      totalGrossPayroll: payrollData.reduce((sum, p) => sum + p.totals.grossEarnings, 0),
      totalNetPayroll: payrollData.reduce((sum, p) => sum + p.totals.netPay, 0),
      totalOvertimePay: payrollData.reduce((sum, p) => sum + p.earnings.overtime, 0),
      totalDeductions: payrollData.reduce((sum, p) => sum + p.totals.totalDeductions, 0),
      totalLatePenalties: payrollData.reduce((sum, p) => sum + p.deductions.latePenalties, 0),
      totalAbsenceDeductions: payrollData.reduce((sum, p) => sum + p.deductions.absences, 0)
    };

    res.json({
      success: true,
      message: 'Payroll summary retrieved successfully',
      period: { start, end },
      summary,
      payrollData
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get payroll summary error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching payroll summary' 
    });
  }
};

// Get employee's late arrival summary
const getEmployeeLateArrivalSummary = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { year, month } = req.query;
    
    // Check permissions
    if (!['admin', 'hr'].includes(req.user.role) && employeeId !== req.user.id) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const targetYear = parseInt(year) || moment().year();
    const targetMonth = parseInt(month) || moment().month() + 1;
    
    const startDate = moment([targetYear, targetMonth - 1, 1]).startOf('month').toDate();
    const endDate = moment([targetYear, targetMonth - 1, 1]).endOf('month').toDate();

    // Get attendances with late arrivals
    const lateAttendances = await Attendance.find({
      employee: employeeId,
      date: { $gte: startDate, $lte: endDate },
      'lateArrivalTracking.isLateArrival': true
    })
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.salary')
      .sort({ date: -1 });

    // Get monthly summary
    const monthlySummary = await Attendance.aggregate([
      {
        $match: {
          employee: new mongoose.Types.ObjectId(employeeId),
          date: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: null,
          totalAttendances: { $sum: 1 },
          lateArrivals: { 
            $sum: { $cond: [{ $eq: ['$lateArrivalTracking.isLateArrival', true] }, 1, 0] } 
          },
          totalLateMinutes: { $sum: '$lateArrivalTracking.lateMinutes' },
          salaryDeductionApplied: { 
            $sum: { $cond: [{ $eq: ['$lateArrivalTracking.salaryDeductionApplied', true] }, 1, 0] } 
          },
          totalDeductionAmount: { $sum: '$lateArrivalTracking.deductionAmount' }
        }
      }
    ]);

    const summary = monthlySummary[0] || {
      totalAttendances: 0,
      lateArrivals: 0,
      totalLateMinutes: 0,
      salaryDeductionApplied: 0,
      totalDeductionAmount: 0
    };

    res.json({
      success: true,
      message: 'Employee late arrival summary retrieved successfully',
      period: { year: targetYear, month: targetMonth },
      summary: {
        ...summary,
        remainingLateEntries: Math.max(0, OFFICE_CONFIG.latePolicy.maxLateEntriesPerMonth - summary.lateArrivals),
        maxAllowedLatePerMonth: OFFICE_CONFIG.latePolicy.maxLateEntriesPerMonth,
        salaryDeductionPercentage: OFFICE_CONFIG.latePolicy.salaryDeductionPercentage
      },
      lateAttendances
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get employee late arrival summary error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching employee late arrival summary' 
    });
  }
};

// Get company-wide late arrival analytics for admin
const getLateArrivalAnalytics = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, department } = req.query;
    
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = {
      date: { $gte: start, $lte: end },
      'lateArrivalTracking.isLateArrival': true
    };

    // Filter by department if specified
    if (department && department !== 'all' && department !== 'undefined') {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    }

    // Get late arrival analytics
    const analytics = await Attendance.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employee',
          employee: { $first: '$employeeInfo' },
          totalLateArrivals: { $sum: 1 },
          totalLateMinutes: { $sum: '$lateArrivalTracking.lateMinutes' },
          averageLateMinutes: { $avg: '$lateArrivalTracking.lateMinutes' },
          salaryDeductionApplied: { 
            $sum: { $cond: [{ $eq: ['$lateArrivalTracking.salaryDeductionApplied', true] }, 1, 0] } 
          },
          totalDeductionAmount: { $sum: '$lateArrivalTracking.deductionAmount' },
          lateDates: { $push: { date: '$date', minutes: '$lateArrivalTracking.lateMinutes' } }
        }
      },
      {
        $project: {
          employee: {
            _id: '$employee._id',
            firstName: '$employee.profile.firstName',
            lastName: '$employee.profile.lastName',
            email: '$employee.email',
            employeeId: '$employee.employment.employeeId',
            department: '$employee.employment.department',
            position: '$employee.employment.position'
          },
          totalLateArrivals: 1,
          totalLateMinutes: 1,
          averageLateMinutes: { $round: ['$averageLateMinutes', 1] },
          salaryDeductionApplied: 1,
          totalDeductionAmount: 1,
          lateDates: 1
        }
      },
      { $sort: { totalLateArrivals: -1 } }
    ]);

    // Get department-wise summary
    const departmentSummary = await Attendance.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employeeInfo.employment.department',
          totalEmployees: { $addToSet: '$employee' },
          totalLateArrivals: { $sum: 1 },
          totalLateMinutes: { $sum: '$lateArrivalTracking.lateMinutes' },
          totalDeductionAmount: { $sum: '$lateArrivalTracking.deductionAmount' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$totalEmployees' }
        }
      },
      {
        $project: {
          department: '$_id',
          employeeCount: 1,
          totalLateArrivals: 1,
          totalLateMinutes: 1,
          totalDeductionAmount: 1,
          averageLatePerEmployee: { $round: [{ $divide: ['$totalLateArrivals', '$employeeCount'] }, 1] }
        }
      }
    ]);

    // Get overall summary
    const overallSummary = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalLateArrivals: { $sum: 1 },
          totalLateMinutes: { $sum: '$lateArrivalTracking.lateMinutes' },
          totalDeductionAmount: { $sum: '$lateArrivalTracking.deductionAmount' },
          uniqueEmployees: { $addToSet: '$employee' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$uniqueEmployees' }
        }
      },
      {
        $project: {
          totalLateArrivals: 1,
          totalLateMinutes: 1,
          totalDeductionAmount: 1,
          employeeCount: 1,
          averageLatePerEmployee: { $round: [{ $divide: ['$totalLateArrivals', '$employeeCount'] }, 1] }
        }
      }
    ]);

    res.json({
      success: true,
      message: 'Late arrival analytics retrieved successfully',
      period: { start, end },
      overallSummary: overallSummary[0] || {},
      departmentSummary,
      employeeAnalytics: analytics
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get late arrival analytics error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching late arrival analytics' 
    });
  }
};

// Get attendance analytics
const getAttendanceAnalytics = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, department } = req.query;
    
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = { date: { $gte: start, $lte: end } };

    // Filter by department if specified
    if (department && department !== 'all' && department !== 'undefined') {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    }

    // Get overall analytics
    const overallAnalytics = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalAttendances: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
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

    // Get department-wise analytics
    const departmentAnalytics = await Attendance.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employeeInfo.employment.department',
          totalAttendances: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          uniqueEmployees: { $addToSet: '$employee' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$uniqueEmployees' },
          attendanceRate: { 
            $multiply: [{ $divide: ['$presentDays', '$totalAttendances'] }, 100] 
          }
        }
      },
      {
        $project: {
          department: '$_id',
          totalAttendances: 1,
          presentDays: 1,
          absentDays: 1,
          lateDays: 1,
          halfDays: 1,
          totalHours: 1,
          totalOvertime: 1,
          employeeCount: 1,
          attendanceRate: { $round: ['$attendanceRate', 1] }
        }
      }
    ]);

    res.json({
      success: true,
      message: 'Attendance analytics retrieved successfully',
      period: { start, end },
      overall: overallAnalytics[0] || {},
      departmentAnalytics
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get attendance analytics error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching attendance analytics' 
    });
  }
};

// Get attendance trends
const getAttendanceTrends = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, department, granularity = 'daily' } = req.query;
    
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = { date: { $gte: start, $lte: end } };

    // Filter by department if specified
    if (department && department !== 'all' && department !== 'undefined') {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    }

    let groupFormat;
    switch (granularity) {
      case 'weekly':
        groupFormat = { $dateToString: { format: '%Y-%U', date: '$date' } };
        break;
      case 'monthly':
        groupFormat = { $dateToString: { format: '%Y-%m', date: '$date' } };
        break;
      default:
        groupFormat = { $dateToString: { format: '%Y-%m-%d', date: '$date' } };
    }

    // Get attendance trends
    const trends = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: groupFormat,
          totalAttendances: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          averageHours: { $avg: '$totalHours' },
          uniqueEmployees: { $addToSet: '$employee' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$uniqueEmployees' },
          attendanceRate: { 
            $multiply: [{ $divide: ['$presentDays', '$totalAttendances'] }, 100] 
          },
          period: '$_id'
        }
      },
      {
        $project: {
          period: 1,
          totalAttendances: 1,
          presentDays: 1,
          absentDays: 1,
          lateDays: 1,
          halfDays: 1,
          totalHours: { $round: ['$totalHours', 2] },
          totalOvertime: { $round: ['$totalOvertime', 2] },
          averageHours: { $round: ['$averageHours', 2] },
          employeeCount: 1,
          attendanceRate: { $round: ['$attendanceRate', 1] }
        }
      },
      { $sort: { period: 1 } }
    ]);

    res.json({
      success: true,
      message: 'Attendance trends retrieved successfully',
      period: { start, end },
      granularity,
      trends
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get attendance trends error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching attendance trends' 
    });
  }
};

// Get absence patterns
const getAbsencePatterns = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, department } = req.query;
    
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('month').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('month').toDate();

    let matchStage = {
      date: { $gte: start, $lte: end },
      status: { $in: ['absent', 'half-day'] }
    };

    // Filter by department if specified
    if (department && department !== 'all' && department !== 'undefined') {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    }

    // Get absence patterns by day of week
    const dayOfWeekPatterns = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { $dayOfWeek: '$date' },
          totalAbsences: { $sum: 1 },
          fullDayAbsences: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          halfDayAbsences: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } }
        }
      },
      {
        $project: {
          dayOfWeek: '$_id',
          totalAbsences: 1,
          fullDayAbsences: 1,
          halfDayAbsences: 1,
          dayName: {
            $let: {
              vars: { days: ['', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] },
              in: { $arrayElemAt: ['$$days', '$_id'] }
            }
          }
        }
      },
      { $sort: { dayOfWeek: 1 } }
    ]);

    // Get absence patterns by department
    const departmentPatterns = await Attendance.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employeeInfo.employment.department',
          totalAbsences: { $sum: 1 },
          fullDayAbsences: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          halfDayAbsences: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          uniqueEmployees: { $addToSet: '$employee' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$uniqueEmployees' },
          averageAbsencesPerEmployee: { $divide: ['$totalAbsences', '$employeeCount'] }
        }
      },
      {
        $project: {
          department: '$_id',
          totalAbsences: 1,
          fullDayAbsences: 1,
          halfDayAbsences: 1,
          employeeCount: 1,
          averageAbsencesPerEmployee: { $round: ['$averageAbsencesPerEmployee', 1] }
        }
      }
    ]);

    // Get employee absence patterns
    const employeePatterns = await Attendance.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'users',
          localField: 'employee',
          foreignField: '_id',
          as: 'employeeInfo'
        }
      },
      { $unwind: '$employeeInfo' },
      {
        $group: {
          _id: '$employee',
          employee: { $first: '$employeeInfo' },
          totalAbsences: { $sum: 1 },
          fullDayAbsences: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          halfDayAbsences: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          absenceDates: { $push: '$date' }
        }
      },
      {
        $project: {
          employee: {
            _id: '$employee._id',
            firstName: '$employee.profile.firstName',
            lastName: '$employee.profile.lastName',
            employeeId: '$employee.employment.employeeId',
            department: '$employee.employment.department'
          },
          totalAbsences: 1,
          fullDayAbsences: 1,
          halfDayAbsences: 1,
          absenceDates: 1
        }
      },
      { $sort: { totalAbsences: -1 } }
    ]);

    res.json({
      success: true,
      message: 'Absence patterns retrieved successfully',
      period: { start, end },
      dayOfWeekPatterns,
      departmentPatterns,
      employeePatterns
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get absence patterns error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching absence patterns' 
    });
  }
};

const getMonthlyAttendance = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { year, month, department, search } = req.query;
    
    const targetYear = parseInt(year) || moment().year();
    const targetMonth = parseInt(month) || moment().month() + 1;
    
    const start = moment([targetYear, targetMonth - 1, 1]).startOf('month').toDate();
    const end = moment([targetYear, targetMonth - 1, 1]).endOf('month').toDate();

    // Debug logging
    console.log('=== MONTHLY ATTENDANCE DEBUG ===');
    console.log('User role:', req.user.role);
    console.log('Requested year:', year, 'month:', month);
    console.log('Target year:', targetYear, 'target month:', targetMonth);
    console.log('Query start date:', start.toISOString());
    console.log('Query end date:', end.toISOString());
    console.log('Department filter:', department);
    console.log('Search filter:', search);

    let matchStage = { date: { $gte: start, $lte: end } };
    let employeeFilter = {};

    // Filter by department if specified
    if (department && department !== 'all' && department !== 'undefined') {
      // Use case-insensitive search for department
      const departmentEmployees = await User.find({ 
        'employment.department': { $regex: department, $options: 'i' } 
      }).select('_id employment.department');
      employeeFilter._id = { $in: departmentEmployees.map(e => e._id) };
      console.log('Department filter applied for:', department, 'employee count:', departmentEmployees.length);
      console.log('Departments found:', departmentEmployees.map(e => e.employment.department));
    } else {
      console.log('No department filter applied (department:', department, ')');
    }

    // Filter by search if specified (employee name or ID)
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i'); // Case-insensitive search
      
      // Search by employee name (first name, last name) or employee ID
      const searchEmployees = await User.find({
        $or: [
          { 'profile.firstName': searchRegex },
          { 'profile.lastName': searchRegex },
          { 'employment.employeeId': searchRegex }
        ]
      }).select('_id profile.firstName profile.lastName employment.employeeId');
      
      const searchEmployeeIds = searchEmployees.map(e => e._id);
      
      // Combine with existing employee filter if present
      if (employeeFilter._id) {
        // Intersection of department and search filters
        employeeFilter._id.$in = employeeFilter._id.$in.filter(id => searchEmployeeIds.includes(id));
      } else {
        employeeFilter._id = { $in: searchEmployeeIds };
      }
      
      console.log('Search filter applied for:', search, 'employee count:', searchEmployeeIds.length);
      console.log('Search results:', searchEmployees.map(e => `${e.profile.firstName} ${e.profile.lastName} (${e.employment.employeeId})`));
    }

    // Apply employee filter if any
    if (employeeFilter._id) {
      matchStage.employee = employeeFilter._id;
    }

    // Get monthly attendance with employee details
    const monthlyData = await Attendance.find(matchStage)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department')
      .sort({ date: 1, 'employee.employment.employeeId': 1 });

    console.log('Monthly data found:', monthlyData.length);
    monthlyData.forEach((att, index) => {
      if (index < 10) { // Log first 10 records to see departments
        console.log(`- ${index + 1}: Date: ${att.date.toISOString().split('T')[0]}, Employee: ${att.employee?.profile?.firstName} ${att.employee?.profile?.lastName}, Dept: ${att.employee?.employment?.department || 'Not Assigned'}, Status: ${att.status}`);
      }
    });

    // Format data for calendar view
    const calendarData = monthlyData.map(att => {
      const originalDate = att.date;
      // Use local formatting to avoid timezone issues
      const formattedDate = moment(att.date).local().format('YYYY-MM-DD');
      const utcDate = moment(att.date).utc().format('YYYY-MM-DD');
      const defaultDate = moment(att.date).format('YYYY-MM-DD');
      
      // Debug logging for date formatting
      if (formattedDate === '2026-03-21' || formattedDate === '2026-03-20') {
        console.log('🗓️ [DATE_DEBUG] Attendance record date formatting:');
        console.log('  - Original date:', originalDate);
        console.log('  - Original date ISO:', originalDate.toISOString());
        console.log('  - Formatted date (local):', formattedDate);
        console.log('  - UTC date:', utcDate);
        console.log('  - Default date:', defaultDate);
        console.log('  - Employee:', att.employee?.profile?.firstName, att.employee?.profile?.lastName);
      }
      
      return {
        date: formattedDate,
        employee: {
          _id: att.employee._id,
          name: `${att.employee.profile.firstName} ${att.employee.profile.lastName}`,
          employeeId: att.employee.employment.employeeId,
          department: att.employee.employment.department
        },
        status: att.status,
        clockIn: att.clockIn.time,
        clockOut: att.clockOut.time,
        totalHours: att.totalHours || 0,
        overtimeHours: att.overtimeHours || 0,
        isLate: att.shiftDetails?.isLate || false,
        lateMinutes: att.shiftDetails?.lateMinutes || 0,
        withinGeofence: att.geofencing?.withinGeofence || false,
        riskScore: att.riskAssessment?.riskScore || 0,
        requiresReview: att.riskAssessment?.requiresReview || false
      };
    });

    // Get monthly summary
    const summary = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          uniqueEmployees: { $addToSet: '$employee' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$uniqueEmployees' },
          attendanceRate: { 
            $multiply: [{ $divide: ['$presentDays', '$totalRecords'] }, 100] 
          }
        }
      }
    ]);

    console.log('Formatted calendar data length:', calendarData.length);
    console.log('Summary:', summary[0]);
    console.log('=== END DEBUG ===');

    res.json({
      success: true,
      message: 'Monthly attendance retrieved successfully',
      period: { year: targetYear, month: targetMonth },
      calendar: calendarData,
      summary: summary[0] || {}
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get monthly attendance error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching monthly attendance' 
    });
  }
};

// Get date range attendance data
const getDateRangeAttendance = async (req, res) => {
  try {
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ 
        success: false,
        message: 'Access denied' 
      });
    }

    const { startDate, endDate, department, employeeId } = req.query;
    
    if (!startDate || !endDate) {
      return res.status(400).json({ 
        success: false,
        message: 'Start date and end date are required' 
      });
    }

    const start = moment(startDate).startOf('day').toDate();
    const end = moment(endDate).endOf('day').toDate();

    let matchStage = { date: { $gte: start, $lte: end } };

    // Filter by department if specified
    if (department && department !== 'all' && department !== 'undefined') {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    }

    // Filter by specific employee if specified
    if (employeeId) {
      matchStage.employee = mongoose.Types.ObjectId(employeeId);
    }

    // Get attendance data for date range
    const attendanceData = await Attendance.find(matchStage)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department')
      .sort({ date: -1, 'clockIn.time': -1 });

    // Format data
    const formattedData = attendanceData.map(att => ({
      _id: att._id,
      date: moment(att.date).format('YYYY-MM-DD'),
      employee: {
        _id: att.employee._id,
        name: `${att.employee.profile.firstName} ${att.employee.profile.lastName}`,
        employeeId: att.employee.employment.employeeId,
        department: att.employee.employment.department
      },
      status: att.status,
      clockIn: att.clockIn.time,
      clockOut: att.clockOut.time,
      totalHours: att.totalHours || 0,
      overtimeHours: att.overtimeHours || 0,
      isLate: att.shiftDetails?.isLate || false,
      lateMinutes: att.shiftDetails?.lateMinutes || 0,
      withinGeofence: att.geofencing?.withinGeofence || false,
      riskScore: att.riskAssessment?.riskScore || 0,
      requiresReview: att.riskAssessment?.requiresReview || false,
      notes: att.notes || ''
    }));

    // Get summary statistics
    const summary = await Attendance.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          presentDays: { $sum: { $cond: [{ $or: [{ $eq: ['$status', 'present'] }, { $eq: ['$status', 'late'] }] }, 1, 0] } },
          absentDays: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
          lateDays: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } },
          halfDays: { $sum: { $cond: [{ $eq: ['$status', 'half-day'] }, 1, 0] } },
          totalHours: { $sum: '$totalHours' },
          totalOvertime: { $sum: '$overtimeHours' },
          uniqueEmployees: { $addToSet: '$employee' }
        }
      },
      {
        $addFields: {
          employeeCount: { $size: '$uniqueEmployees' },
          attendanceRate: { 
            $multiply: [{ $divide: ['$presentDays', '$totalRecords'] }, 100] 
          }
        }
      }
    ]);

    res.json({
      success: true,
      message: 'Date range attendance retrieved successfully',
      period: { start, end },
      attendance: formattedData,
      summary: summary[0] || {}
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get date range attendance error:', error);
    }
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching date range attendance' 
    });
  }
};

// Override attendance status (Manager/HR/Admin only)
const overrideAttendanceStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { newStatus, reason, notes } = req.body;
    const overrideBy = req.user._id;
    const userRole = req.user.role;

    // Validate permissions
    if (!['admin', 'hr', 'manager'].includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Admin, HR, or Managers can override attendance.'
      });
    }

    // Validate new status
    const validStatuses = ['present', 'absent', 'late', 'half-day', 'holiday', 'leave'];
    if (!validStatuses.includes(newStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be one of: ' + validStatuses.join(', ')
      });
    }

    // Find attendance record
    const attendance = await Attendance.findById(id).populate('employee', 'profile.firstName profile.lastName employment.manager employment.department');
    
    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found'
      });
    }

    // Check manager permissions (can only override their team members)
    if (userRole === 'manager') {
      const employeeManagerId = attendance.employee?.employment?.manager?.toString();
      if (employeeManagerId !== overrideBy) {
        return res.status(403).json({
          success: false,
          message: 'Access denied. Managers can only override attendance of their team members.'
        });
      }
    }

    // Store original status
    const originalStatus = attendance.status;

    // Update attendance record
    attendance.status = newStatus;
    attendance.manualOverride = {
      overriddenBy: overrideBy,
      overriddenAt: new Date(),
      originalStatus,
      newStatus,
      reason: reason || 'Status override by ' + userRole,
      notes: notes || '',
      approvedBy: overrideBy,
      approvedAt: new Date()
    };

    // If changing from absent to present, remove absent detection flags
    if (originalStatus === 'absent' && newStatus === 'present') {
      attendance.absentDetection = {
        isAutoMarked: false,
        detectedAt: null,
        detectionJobId: null,
        originalStatus: 'present'
      };

      // If there's no clock-in time, add a default one for present status
      if (!attendance.clockIn || !attendance.clockIn.time) {
        const shiftStart = attendance.shiftInfo?.start || '19:00';
        const [startHour, startMinute] = shiftStart.split(':').map(Number);
        const clockInTime = new Date(attendance.date);
        clockInTime.setHours(startHour, startMinute, 0, 0);
        
        attendance.clockIn = {
          time: clockInTime,
          device: 'System',
          ip: '127.0.0.1',
          notes: 'System-generated clock-in after status override'
        };
      }
    }

    await attendance.save();

    // Broadcast real-time update
    const io = global.io;
    if (io) {
      try {
        // Notify the employee
        io.to(`user-${attendance.employee._id}`).emit('attendance-override', {
          type: 'status_override',
          attendance: {
            id: attendance._id,
            date: attendance.date,
            originalStatus,
            newStatus,
            reason,
            notes
          },
          overriddenBy: {
            id: overrideBy,
            name: req.user.profile?.firstName + ' ' + req.user.profile?.lastName,
            role: userRole
          },
          timestamp: new Date()
        });

        // Notify manager if not the one who made the override
        if (attendance.employee?.employment?.manager && attendance.employee.employment.manager.toString() !== overrideBy) {
          io.to(`manager-${attendance.employee.employment.manager}`).emit('attendance-override', {
            type: 'team_member_override',
            employee: {
              id: attendance.employee._id,
              name: `${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName}`
            },
            attendance: {
              id: attendance._id,
              date: attendance.date,
              originalStatus,
              newStatus,
              reason
            },
            overriddenBy: {
              id: overrideBy,
              name: req.user.profile?.firstName + ' ' + req.user.profile?.lastName,
              role: userRole
            },
            timestamp: new Date()
          });
        }

        // Notify HR and Admin
        io.to('hr').emit('attendance-override', {
          type: 'employee_override',
          employee: {
            id: attendance.employee._id,
            name: `${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName}`,
            department: attendance.employee.employment.department
          },
          attendance: {
            id: attendance._id,
            date: attendance.date,
            originalStatus,
            newStatus,
            reason
          },
          overriddenBy: {
            id: overrideBy,
            name: req.user.profile?.firstName + ' ' + req.user.profile?.lastName,
            role: userRole
          },
          timestamp: new Date()
        });

        io.to('admin').emit('attendance-override', {
          type: 'employee_override',
          employee: {
            id: attendance.employee._id,
            name: `${attendance.employee.profile.firstName} ${attendance.employee.profile.lastName}`,
            department: attendance.employee.employment.department
          },
          attendance: {
            id: attendance._id,
            date: attendance.date,
            originalStatus,
            newStatus,
            reason
          },
          overriddenBy: {
            id: overrideBy,
            name: req.user.profile?.firstName + ' ' + req.user.profile?.lastName,
            role: userRole
          },
          timestamp: new Date()
        });

        console.log('Broadcasted attendance override event');
      } catch (broadcastError) {
        console.error('Error broadcasting attendance override:', broadcastError);
      }
    }

    res.json({
      success: true,
      message: `Attendance status successfully changed from ${originalStatus} to ${newStatus}`,
      attendance: await Attendance.findById(id).populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department'),
      override: {
        originalStatus,
        newStatus,
        overriddenBy: req.user.profile?.firstName + ' ' + req.user.profile?.lastName,
        overriddenAt: new Date(),
        reason,
        notes
      }
    });

  } catch (error) {
    console.error('Override attendance status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while overriding attendance status',
      error: error.message
    });
  }
};

// Get absent overrides history (Admin/HR/Manager only)
const getAbsentOverrides = async (req, res) => {
  try {
    const { page = 1, limit = 20, startDate, endDate } = req.query;
    
    // Build query for absent overrides
    const query = { 'absentDetection.isAutoMarked': true };
    
    // Add date range filter if provided
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    
    // Get team members if user is a manager
    let teamMemberIds = [];
    if (req.user.role === 'manager') {
      teamMemberIds = await getTeamMembers(req.user._id);
      query.employee = { $in: teamMemberIds };
    }
    
    const skip = (page - 1) * limit;
    
    const [overrides, total] = await Promise.all([
      Attendance.find(query)
        .populate('employee', 'name email profile.firstName profile.lastName')
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Attendance.countDocuments(query)
    ]);
    
    return res.json({
      success: true,
      overrides,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get absent overrides error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching absent overrides',
      error: error.message
    });
  }
};

// Manual trigger for absent detection (Admin only)
const manualAbsentDetection = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Admin can manually trigger absent detection.'
      });
    }

    const attendanceScheduler = require('../services/attendanceScheduler');
    await attendanceScheduler.manualAbsentDetection();

    res.json({
      success: true,
      message: 'Manual absent detection triggered successfully'
    });

  } catch (error) {
    console.error('Manual absent detection error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while triggering manual absent detection',
      error: error.message
    });
  }
};

// Retroactive absent detection for specific date ranges (Admin only)
const retroactiveAbsentDetection = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Admin can trigger retroactive absent detection.'
      });
    }

    const { startDate, endDate, shiftType, department } = req.body;
    
    // Validate required fields
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date and end date are required'
      });
    }

    // Validate date format and range
    const start = moment(startDate);
    const end = moment(endDate);
    
    if (!start.isValid() || !end.isValid()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format. Use YYYY-MM-DD format'
      });
    }

    if (start.isAfter(end)) {
      return res.status(400).json({
        success: false,
        message: 'Start date cannot be after end date'
      });
    }

    // Limit date range to prevent excessive processing
    const daysDiff = end.diff(start, 'days');
    if (daysDiff > 90) {
      return res.status(400).json({
        success: false,
        message: 'Date range cannot exceed 90 days'
      });
    }

    const attendanceScheduler = require('../services/attendanceScheduler');
    const results = await attendanceScheduler.retroactiveAbsentDetection(
      startDate, 
      endDate, 
      shiftType, 
      department
    );

    res.json({
      success: true,
      message: 'Retroactive absent detection completed successfully',
      data: {
        processedDays: results.processedDays,
        absentRecordsCreated: results.absentRecordsCreated,
        errors: results.errors,
        dateRange: {
          startDate,
          endDate,
          totalDays: daysDiff + 1
        },
        filters: {
          shiftType: shiftType || 'night (default)',
          department: department || 'all'
        }
      }
    });

  } catch (error) {
    console.error('Retroactive absent detection error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while processing retroactive absent detection',
      error: error.message
    });
  }
};

// Process absent detection for specific date ranges (Admin only)
const processAbsentRange = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Admin can process absent ranges.'
      });
    }

    const { startDate, endDate, shiftType = 'night', department = 'all' } = req.body;

    // Validate input
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: 'Start date and end date are required'
      });
    }

    const start = moment(startDate);
    const end = moment(endDate);

    if (!start.isValid() || !end.isValid()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid date format'
      });
    }

    if (start.isAfter(end)) {
      return res.status(400).json({
        success: false,
        message: 'Start date must be before end date'
      });
    }

    console.log(`🔧 Manual absent detection requested: ${startDate} to ${endDate}`);

    const attendanceScheduler = require('../services/attendanceScheduler');
    const results = await attendanceScheduler.retroactiveAbsentDetection(
      startDate, 
      endDate, 
      shiftType, 
      department
    );

    res.json({
      success: true,
      message: 'Absent range processing completed successfully',
      results: {
        processedDays: results.processedDays,
        absentRecordsCreated: results.absentRecordsCreated,
        errors: results.errors,
        dateRange: {
          startDate,
          endDate,
          totalDays: end.diff(start, 'days') + 1
        },
        filters: {
          shiftType,
          department
        }
      }
    });

  } catch (error) {
    console.error('Process absent range error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while processing absent range',
      error: error.message
    });
  }
};

// Manual trigger for auto clock-out (Admin only)
const manualAutoClockOut = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Admin can manually trigger auto clock-out.'
      });
    }

    const attendanceScheduler = require('../services/attendanceScheduler');
    await attendanceScheduler.manualAutoClockOut();

    res.json({
      success: true,
      message: 'Manual auto clock-out triggered successfully'
    });

  } catch (error) {
    console.error('Manual auto clock-out error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while triggering manual auto clock-out',
      error: error.message
    });
  }
};

// Get scheduler status (Admin only)
const getSchedulerStatus = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only Admin can view scheduler status.'
      });
    }

    // Get real-time scheduler status
    const schedulerStatus = {
      absentDetection: {
        running: true,
        scheduled: true,
        lastRun: new Date(),
        nextRun: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes from now
        jobCount: 0
      }
    };

    return res.json({
      success: true,
      scheduler: schedulerStatus,
      timestamp: new Date()
    });

  } catch (error) {
    console.error('Get scheduler status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching scheduler status',
      error: error.message
    });
  }
};

// Get employee attendance details (Admin/HR/Manager only)
const getEmployeeAttendance = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const { month, year, page = 1, limit = 50 } = req.query;
    
    // Validate employeeId format
    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required'
      });
    }
    
    // Check if employeeId is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid employee ID format'
      });
    }
    
    // Check if employee exists
    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }
    
    // Build date range for the specified month
    const targetMonth = parseInt(month) || new Date().getMonth() + 1;
    const targetYear = parseInt(year) || new Date().getFullYear();
    const startDate = moment(`${targetYear}-${targetMonth}-01`).startOf('month').toDate();
    const endDate = moment(`${targetYear}-${targetMonth}-01`).endOf('month').toDate();
    
    // Build query
    const query = {
      employee: employeeId,
      date: {
        $gte: startDate,
        $lte: endDate
      }
    };
    
    const skip = (page - 1) * limit;
    
    const [attendances, total] = await Promise.all([
      Attendance.find(query)
        .sort({ date: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .lean(),
      Attendance.countDocuments(query)
    ]);
    
    return res.json({
      success: true,
      attendances,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Get employee attendance error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching employee attendance',
      error: error.message
    });
  }
};

// Get employee attendance summary (Admin/HR/Manager only)
const getEmployeeAttendanceSummary = async (req, res) => {
  try {
    console.log('=== Get Employee Attendance Summary Debug ===');
    console.log('Request params:', req.params);
    console.log('Request query:', req.query);
    console.log('User:', req.user.email, 'Role:', req.user.role);
    
    const { employeeId } = req.params;
    const { month, year } = req.query;
    
    console.log('Extracted employeeId:', employeeId);
    console.log('Month/Year:', month, year);
    
    // Validate employeeId format
    if (!employeeId) {
      console.log('Error: Employee ID is required');
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required'
      });
    }
    
    // Check if employeeId is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      console.log('Error: Invalid employee ID format:', employeeId);
      return res.status(400).json({
        success: false,
        message: 'Invalid employee ID format'
      });
    }
    
    // Check if employee exists
    console.log('Checking if employee exists...');
    const employee = await User.findById(employeeId);
    if (!employee) {
      console.log('Error: Employee not found:', employeeId);
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }
    console.log('Employee found:', employee.email);
    
    // Build date range for the specified month
    const targetMonth = parseInt(month) || new Date().getMonth() + 1;
    const targetYear = parseInt(year) || new Date().getFullYear();
    console.log('Target month/year:', targetMonth, targetYear);
    
    const startDate = moment(`${targetYear}-${targetMonth}-01`).startOf('month').toDate();
    const endDate = moment(`${targetYear}-${targetMonth}-01`).endOf('month').toDate();
    console.log('Date range:', startDate, 'to', endDate);
    
    // Get attendance summary for the month
    console.log('Running attendance aggregation...');
    const summary = await Attendance.aggregate([
      {
        $match: {
          employee: new mongoose.Types.ObjectId(employeeId),
          date: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);
    console.log('Aggregation result:', summary);
    
    // Calculate totals
    const presentDays = (summary.find(s => s._id === 'present')?.count || 0) + (summary.find(s => s._id === 'late')?.count || 0);
    const absentDays = summary.find(s => s._id === 'absent')?.count || 0;
    const lateArrivals = summary.find(s => s._id === 'late')?.count || 0;
    const halfDays = summary.find(s => s._id === 'half_day')?.count || 0;
    const leaveDays = summary.find(s => s._id === 'on_leave')?.count || 0;
    
    console.log('Calculated days:', { presentDays, absentDays, lateArrivals, halfDays, leaveDays });
    
    // Calculate working hours
    console.log('Calculating working hours...');
    const attendanceRecords = await Attendance.find({
      employee: employeeId,
      date: { $gte: startDate, $lte: endDate },
      clockIn: { $exists: true },
      clockOut: { $exists: true }
    }).select('clockIn clockOut workDuration');
    
    console.log('Found attendance records for hours calculation:', attendanceRecords.length);

    let totalHours = 0;
    let totalMinutes = 0;
    
    attendanceRecords.forEach(att => {
      if (att.workDuration && typeof att.workDuration === 'string') {
        try {
          const parts = att.workDuration.split(':');
          if (parts.length >= 2) {
            const hours = parseInt(parts[0]) || 0;
            const minutes = parseInt(parts[1]) || 0;
            totalHours += hours;
            totalMinutes += minutes;
          }
        } catch (error) {
          console.warn('Invalid workDuration format:', att.workDuration, error);
        }
      }
    });
    
    totalHours += Math.floor(totalMinutes / 60);
    totalMinutes = totalMinutes % 60;
    
    const result = {
      success: true,
      presentDays,
      absentDays,
      lateArrivals,
      halfDays,
      leaveDays,
      totalWorkingHours: `${totalHours.toString().padStart(2, '0')}:${totalMinutes.toString().padStart(2, '0')}`,
      averageWorkingHours: attendanceRecords.length > 0 ? 
        `${Math.floor(totalHours / attendanceRecords.length).toString().padStart(2, '0')}:${Math.floor(totalMinutes / attendanceRecords.length).toString().padStart(2, '0')}` : '00:00'
    };
    
    console.log('Final result:', result);
    return res.json(result);

  } catch (error) {
    console.error('=== Get Employee Attendance Summary Error ===');
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    res.status(500).json({
      success: false,
      message: 'Server error while fetching employee attendance summary',
      error: error.message
    });
  }
};

// Temporary debug endpoint to check departments
const debugDepartments = async (req, res) => {
  try {
    console.log('🔍 [DEBUG_DEPARTMENTS] Checking all departments...');
    
    // Get all users with their departments
    const users = await User.find({}, 'profile.firstName profile.lastName employment.department employment.employeeId');
    console.log(`Total users: ${users.length}`);
    
    const departmentCounts = {};
    users.forEach(user => {
      const dept = user.employment?.department || 'Not Assigned';
      departmentCounts[dept] = (departmentCounts[dept] || 0) + 1;
    });

    console.log('Department counts:', departmentCounts);
    
    // Check specifically for Engineering department
    const engineeringUsers = await User.find({ 'employment.department': 'Engineering' }).select('profile.firstName profile.lastName employment.department');
    console.log(`Found ${engineeringUsers.length} users in Engineering department`);
    
    // Check case-insensitive for engineering
    const engineeringUsersCaseInsensitive = await User.find({ 
      'employment.department': { $regex: 'engineering', $options: 'i' } 
    }).select('profile.firstName profile.lastName employment.department');
    
    console.log(`Found ${engineeringUsersCaseInsensitive.length} users matching "engineering" (case-insensitive)`);
    
    res.json({
      success: true,
      totalUsers: users.length,
      departmentCounts,
      engineeringUsers: engineeringUsers.length,
      engineeringUsersCaseInsensitive: engineeringUsersCaseInsensitive.length,
      allDepartments: Object.keys(departmentCounts)
    });
    
  } catch (error) {
    console.error('Debug departments error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = {
  clockIn,
  clockOut,
  getAttendanceHistory,
  getTodayAttendance,
  addBreak,
  endBreak,
  getAttendanceStats,
  approveAttendance,
  getValidationStatus,
  getWorkDurationStatus,
  getAttendanceCalendar,
  getHighRiskAttendances,
  getAdminDashboard,
  exportAttendanceData,
  getPayrollSummary,
  getEmployeeLateArrivalSummary,
  getLateArrivalAnalytics,
  getAttendanceAnalytics,
  getAttendanceTrends,
  getAbsencePatterns,
  getMonthlyAttendance,
  getDateRangeAttendance,
  overrideAttendanceStatus,
  getAbsentOverrides,
  manualAbsentDetection,
  retroactiveAbsentDetection,
  processAbsentRange,
  manualAutoClockOut,
  getSchedulerStatus,
  getEmployeeAttendance,
  getEmployeeAttendanceSummary,
  debugDepartments
};
