const crypto = require('crypto');

// Office configuration
const OFFICE_CONFIG = {
  location: {
    latitude: 28.623680687199343,
    longitude: 77.37996646488854
  },
  geofenceRadius: 100, // meters
  allowedIPs: ['122.161.52.76'],
  allowedWiFiNetworks: [
    'Training_room',
    'AIEDIAL_5G',
    'Developers',
    'Airtel_Shef Inc',
    'Airtel_Shef Inc_5G'
  ],
  // Multiple shifts configuration
  shifts: {
    day: {
      name: 'Day Shift',
      start: '09:30', // 9:30 AM
      end: '18:30',   // 6:30 PM
      gracePeriod: 15, // minutes
      type: 'day'
    },
    night: {
      name: 'Night Shift',
      start: '19:00', // 7:00 PM
      end: '04:00',   // 4:00 AM (next day)
      gracePeriod: 15, // minutes
      type: 'night'
    }
  },
  // Default shift (for backward compatibility)
  workingHours: {
    start: '19:00', // 7:00 PM
    end: '04:00',   // 4:00 AM (next day)
    gracePeriod: 15 // minutes
  },
  latePolicy: {
    maxLateEntriesPerMonth: 3,
    salaryDeductionPercentage: 50,
    deductionAppliesToAllDays: true
  },
  // Work duration validation configuration
  workDuration: {
    minimumHours: 9, // 9 hours minimum work duration
    earlyClockOutThreshold: 30, // 30 minutes warning before early clock-out
    enforceMinimumDuration: true // Enable enforcement
  }
};

// Generate device fingerprint
const generateDeviceFingerprint = (req) => {
  const userAgent = req.headers['user-agent'] || '';
  const acceptLanguage = req.headers['accept-language'] || '';
  const acceptEncoding = req.headers['accept-encoding'] || '';
  const ip = req.ip || req.connection.remoteAddress;
  
  const fingerprint = crypto.createHash('sha256')
    .update(userAgent + acceptLanguage + acceptEncoding + ip)
    .digest('hex');
  
  return fingerprint;
};

// Validate IP address
const validateIPAddress = (ip) => {
  return OFFICE_CONFIG.allowedIPs.includes(ip);
};

// Validate WiFi network (client-side provided)
const validateWiFiNetwork = (wifiSSID) => {
  return OFFICE_CONFIG.allowedWiFiNetworks.includes(wifiSSID);
};

// Calculate distance between two GPS coordinates
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

// Validate GPS location
const validateLocation = (latitude, longitude) => {
  if (!latitude || !longitude) return false;
  
  const distance = calculateDistance(
    latitude, longitude,
    OFFICE_CONFIG.location.latitude,
    OFFICE_CONFIG.location.longitude
  );
  
  return distance <= OFFICE_CONFIG.geofenceRadius;
};

// Detect shift based on clock-in time and employee assignment
const detectShift = (clockInTime = new Date()) => {
  const now = new Date(clockInTime);
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTimeInMinutes = currentHour * 60 + currentMinute;
  
  // Day shift: 9:30 AM (570) to 6:30 PM (1110)
  const dayStart = 9 * 60 + 30; // 570
  const dayEnd = 18 * 60 + 30;   // 1110
  
  // Night shift: 7:00 PM (1140) to 4:00 AM (240) next day
  const nightStart = 19 * 60;    // 1140
  const nightEnd = 4 * 60;       // 240
  
  // Check if within day shift hours
  if (currentTimeInMinutes >= dayStart && currentTimeInMinutes <= dayEnd) {
    return {
      ...OFFICE_CONFIG.shifts.day,
      isActive: true,
      shiftType: 'day'
    };
  }
  
  // Check if within night shift hours
  if (currentTimeInMinutes >= nightStart || currentTimeInMinutes < nightEnd) {
    return {
      ...OFFICE_CONFIG.shifts.night,
      isActive: true,
      shiftType: 'night'
    };
  }
  
  // Outside working hours - return closest upcoming shift
  if (currentTimeInMinutes < dayStart) {
    // Before day shift - day shift is next
    return {
      ...OFFICE_CONFIG.shifts.day,
      isActive: false,
      shiftType: 'day',
      nextShift: true
    };
  } else if (currentTimeInMinutes > dayEnd && currentTimeInMinutes < nightStart) {
    // Between shifts - night shift is next
    return {
      ...OFFICE_CONFIG.shifts.night,
      isActive: false,
      shiftType: 'night',
      nextShift: true
    };
  } else {
    // After night shift start - night shift is current
    return {
      ...OFFICE_CONFIG.shifts.night,
      isActive: true,
      shiftType: 'night'
    };
  }
};

// Enhanced shift detection with employee assignment awareness
const detectShiftWithAssignment = (clockInTime = new Date(), employee) => {
  if (!employee || !employee.employment) {
    return detectShift(clockInTime);
  }
  
  const { shiftAssignment, shiftEligibility, department } = employee.employment;
  const now = new Date(clockInTime);
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTimeInMinutes = currentHour * 60 + currentMinute;
  
  // Early clock-in allowances (1 hour before shift start)
  const dayEarlyStart = 8 * 60 + 30;  // 8:30 AM
  const nightEarlyStart = 18 * 60;    // 6:00 PM
  
  // Day shift time ranges
  const dayStart = 9 * 60 + 30;      // 9:30 AM
  const dayEnd = 18 * 60 + 30;       // 6:30 PM
  
  // Night shift time ranges
  const nightStart = 19 * 60;         // 7:00 PM
  const nightEnd = 4 * 60;            // 4:00 AM
  
  switch (shiftAssignment) {
    case 'day':
      // Day shift employees can clock in from 8:30 AM to 6:30 PM
      if (currentTimeInMinutes >= dayEarlyStart && currentTimeInMinutes <= dayEnd) {
        const isEarly = currentTimeInMinutes < dayStart;
        return {
          ...OFFICE_CONFIG.shifts.day,
          isActive: true,
          shiftType: 'day',
          earlyClockIn: isEarly,
          earlyClockInMinutes: isEarly ? (dayStart - currentTimeInMinutes) : 0,
          eligible: true
        };
      }
      return {
        ...OFFICE_CONFIG.shifts.day,
        isActive: false,
        shiftType: 'day',
        eligible: false,
        message: 'Day shift employees can only clock in between 8:30 AM and 6:30 PM'
      };
      
    case 'night':
      // Night shift employees can clock in from 6:00 PM to 4:00 AM
      if (currentTimeInMinutes >= nightEarlyStart || currentTimeInMinutes < nightEnd) {
        const isEarly = currentTimeInMinutes >= nightEarlyStart && currentTimeInMinutes < nightStart;
        return {
          ...OFFICE_CONFIG.shifts.night,
          isActive: true,
          shiftType: 'night',
          earlyClockIn: isEarly,
          earlyClockInMinutes: isEarly ? (nightStart - currentTimeInMinutes) : 0,
          eligible: true
        };
      }
      return {
        ...OFFICE_CONFIG.shifts.night,
        isActive: false,
        shiftType: 'night',
        eligible: false,
        message: 'Night shift employees can only clock in between 6:00 PM and 4:00 AM'
      };
      
    case 'flexible':
      // IT department defaults to day-only even with flexible assignment
      if (department === 'IT') {
        if (currentTimeInMinutes >= dayEarlyStart && currentTimeInMinutes <= dayEnd) {
          const isEarly = currentTimeInMinutes < dayStart;
          return {
            ...OFFICE_CONFIG.shifts.day,
            isActive: true,
            shiftType: 'day',
            earlyClockIn: isEarly,
            earlyClockInMinutes: isEarly ? (dayStart - currentTimeInMinutes) : 0,
            eligible: true
          };
        }
        return {
          ...OFFICE_CONFIG.shifts.day,
          isActive: false,
          shiftType: 'day',
          eligible: false,
          message: 'IT department employees can only work day shift (8:30 AM - 6:30 PM)'
        };
      }
      
      // Other flexible employees: use current time-based detection with early allowance
      if (currentTimeInMinutes >= dayEarlyStart && currentTimeInMinutes <= dayEnd) {
        const isEarly = currentTimeInMinutes < dayStart;
        return {
          ...OFFICE_CONFIG.shifts.day,
          isActive: true,
          shiftType: 'day',
          earlyClockIn: isEarly,
          earlyClockInMinutes: isEarly ? (dayStart - currentTimeInMinutes) : 0,
          eligible: shiftEligibility.includes('day')
        };
      }
      
      if (currentTimeInMinutes >= nightEarlyStart || currentTimeInMinutes < nightEnd) {
        const isEarly = currentTimeInMinutes >= nightEarlyStart && currentTimeInMinutes < nightStart;
        return {
          ...OFFICE_CONFIG.shifts.night,
          isActive: true,
          shiftType: 'night',
          earlyClockIn: isEarly,
          earlyClockInMinutes: isEarly ? (nightStart - currentTimeInMinutes) : 0,
          eligible: shiftEligibility.includes('night')
        };
      }
      
      // Outside working hours
      if (currentTimeInMinutes < dayEarlyStart) {
        return {
          ...OFFICE_CONFIG.shifts.day,
          isActive: false,
          shiftType: 'day',
          nextShift: true,
          eligible: shiftEligibility.includes('day')
        };
      } else {
        return {
          ...OFFICE_CONFIG.shifts.night,
          isActive: false,
          shiftType: 'night',
          nextShift: true,
          eligible: shiftEligibility.includes('night')
        };
      }
      
    default:
      return detectShift(clockInTime);
  }
};

// Calculate work day based on shift and clock-in time
const calculateWorkDay = (clockInTime = new Date(), shiftType) => {
  const now = new Date(clockInTime);
  const currentHour = now.getHours();
  const workDay = new Date(now);
  
  if (shiftType === 'day') {
    // Day shift: work day is always the calendar day
    workDay.setHours(0, 0, 0, 0);
  } else if (shiftType === 'night') {
    // Night shift: if clock-in is before 7:00 PM, work day is previous day
    if (currentHour < 19) {
      workDay.setDate(workDay.getDate() - 1);
    }
    workDay.setHours(0, 0, 0, 0);
  }
  
  return workDay;
};

// Validate time within working hours for multiple shifts - Enhanced to allow late clock-in with warnings
const validateWorkingHours = (date = new Date(), shiftConfig = null) => {
  const now = new Date(date);
  const currentHour = now.getHours();
  const currentMinute = now.getMinutes();
  const currentTimeInMinutes = currentHour * 60 + currentMinute;
  
  // If no shift config provided, detect the shift
  const shift = shiftConfig || detectShift(now);
  
  // Parse working hours from the shift
  const [startHour, startMinute] = shift.start.split(':').map(Number);
  const [endHour, endMinute] = shift.end.split(':').map(Number);
  
  const startTimeInMinutes = startHour * 60 + startMinute;
  const endTimeInMinutes = endHour * 60 + endMinute;
  
  // Check grace period first (only applies after start time)
  const graceEndTime = startTimeInMinutes + shift.gracePeriod;
  let isWithinGracePeriod = false;
  let isLate = false;
  let lateMinutes = 0;
  
  if (endHour < startHour) {
    // Overnight shift (e.g., 19:00 to 04:00)
    // Grace period applies after start time, even if it crosses midnight
    if (graceEndTime >= 1440) {
      // Grace period crosses midnight
      isWithinGracePeriod = (currentTimeInMinutes >= startTimeInMinutes) || 
                           (currentTimeInMinutes <= (graceEndTime - 1440));
    } else {
      // Grace period doesn't cross midnight
      isWithinGracePeriod = (currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes <= graceEndTime);
    }
    
    // Calculate late minutes if after grace period
    if (!isWithinGracePeriod) {
      if (currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes > graceEndTime && currentTimeInMinutes < 1440) {
        // Late on same day after grace period
        lateMinutes = currentTimeInMinutes - graceEndTime;
        isLate = true;
      } else if (currentTimeInMinutes >= 0 && currentTimeInMinutes < endTimeInMinutes) {
        // Late after midnight
        lateMinutes = (1440 - graceEndTime) + currentTimeInMinutes;
        isLate = true;
      }
    }
    
  } else {
    // Same day shift
    isWithinGracePeriod = currentTimeInMinutes > startTimeInMinutes && currentTimeInMinutes <= graceEndTime;
    
    // Calculate late minutes if after grace period
    if (currentTimeInMinutes > graceEndTime && currentTimeInMinutes <= endTimeInMinutes) {
      lateMinutes = currentTimeInMinutes - graceEndTime;
      isLate = true;
    }
  }
  
  // Always allow clock-in during working hours (including late), just mark as late
  const isValid = isWithinGracePeriod || isLate;
  
  return {
    isValid,
    isWithinGracePeriod,
    isLate,
    lateMinutes,
    shift,
    shiftType: shift.shiftType
  };
};

// Multi-factor authentication validation with employee shift awareness
const validateAttendance = (req, res, next) => {
  try {
    const { location, networkInfo } = req.body;
    
    // More robust IP extraction
    let clientIP = req.ip || 
                   req.connection?.remoteAddress || 
                   req.socket?.remoteAddress ||
                   req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
                   '127.0.0.1'; // fallback
    
    // Clean up IPv6-mapped IPv4 addresses
    if (clientIP.startsWith('::ffff:')) {
      clientIP = clientIP.substring(7);
    }
    
    console.log('Client IP:', clientIP); // Debug log
    
    const deviceFingerprint = generateDeviceFingerprint(req);
    
    // Get employee information for shift-aware validation
    const employee = req.user; // Assuming user is attached by auth middleware
    
    // Use employee-aware shift detection
    const shiftDetection = employee ? 
      detectShiftWithAssignment(new Date(), employee) : 
      detectShift(new Date());
    
    // Check shift eligibility
    if (!shiftDetection.eligible) {
      return res.status(403).json({
        success: false,
        message: shiftDetection.message || 'Not eligible for clock-in at this time',
        shift: shiftDetection,
        validation: {
          isValid: false,
          reason: 'shift_eligibility',
          shiftDetection
        }
      });
    }
    
    // Initialize validation results
    const validationResults = {
      ipValid: validateIPAddress(clientIP),
      locationValid: false,
      networkValid: false,
      timeValid: false,
      withinGracePeriod: false
    };
    
    // Validate time first (required) - use employee-aware shift detection
    const timeValidation = validateWorkingHours(new Date(), shiftDetection);
    validationResults.timeValid = timeValidation.isValid;
    validationResults.withinGracePeriod = timeValidation.isWithinGracePeriod;
    validationResults.isLate = timeValidation.isLate;
    validationResults.lateMinutes = timeValidation.lateMinutes;
    
    // Add shift information to validation results
    validationResults.shiftType = shiftDetection.shiftType;
    validationResults.shift = shiftDetection;
    validationResults.earlyClockIn = shiftDetection.earlyClockIn || false;
    validationResults.earlyClockInMinutes = shiftDetection.earlyClockInMinutes || 0;
    
    // Validate location if provided
    if (location && location.latitude && location.longitude) {
      validationResults.locationValid = validateLocation(
        location.latitude, 
        location.longitude
      );
    }
    
    // Validate WiFi network if provided
    if (networkInfo && networkInfo.wifiSSID) {
      validationResults.networkValid = validateWiFiNetwork(networkInfo.wifiSSID);
    }
    
    // Determine validation method and risk assessment
    let validationMethod = 'fallback';
    let requiresReview = false;
    
    if (validationResults.locationValid && validationResults.networkValid && validationResults.ipValid) {
      validationMethod = 'gps';
    } else if (validationResults.networkValid && validationResults.ipValid) {
      validationMethod = 'wifi';
    } else if (validationResults.ipValid) {
      validationMethod = 'ip';
    } else {
      requiresReview = true;
    }
    
    // Calculate risk score
    let riskScore = 0;
    const riskFactors = [];
    
    if (!validationResults.locationValid) {
      riskScore += 30;
      riskFactors.push('invalid_location');
    }
    
    if (!validationResults.networkValid) {
      riskScore += 25;
      riskFactors.push('invalid_network');
    }
    
    if (!validationResults.ipValid) {
      riskScore += 20;
      riskFactors.push('invalid_ip');
    }
    
    if (!validationResults.timeValid) {
      riskScore += 15;
      riskFactors.push('invalid_time');
    }
    
    if (validationResults.withinGracePeriod) {
      riskScore += 5;
      riskFactors.push('grace_period');
    }
    
    // Attach validation data to request
    req.attendanceValidation = {
      validationResults,
      validationMethod,
      riskAssessment: {
        riskScore,
        requiresReview: riskScore > 50 || requiresReview,
        riskFactors,
        validationMethod
      },
      deviceFingerprint,
      clientIP,
      timestamp: new Date(),
      // Add shift information
      shift: timeValidation.shift,
      shiftType: timeValidation.shiftType
    };
    
    // Enhanced validation logic with configurable strictness
    const STRICT_VALIDATION = process.env.STRICT_ATTENDANCE_VALIDATION === 'true';
    console.log('Strict validation mode:', STRICT_VALIDATION); // Debug log
    
    let canClockIn = false;
    let accessLevel = 'blocked';
    
    if (!validationResults.timeValid) {
      // Always block if outside working hours
      canClockIn = false;
      accessLevel = 'blocked';
    } else if (STRICT_VALIDATION) {
      // Strict mode: require at least one location-based validation
      canClockIn = validationResults.locationValid || validationResults.networkValid || validationResults.ipValid;
      accessLevel = canClockIn ? 'full' : 'limited';
      
      // In strict mode, if no location validation passes, block clock-in
      if (!canClockIn) {
        accessLevel = 'blocked';
      }
    } else {
      // Relaxed mode (current behavior): only check time
      canClockIn = validationResults.timeValid;
      accessLevel = validationResults.timeValid ? 'limited' : 'blocked';
    }
    
    // Admin location override for approved remote work
    if (req.body.locationOverride && req.user && ['admin', 'hr'].includes(req.user.role)) {
      canClockIn = validationResults.timeValid;
      accessLevel = 'override';
      console.log('Admin location override applied'); // Debug log
    }
    
    // Attach access level to validation data for frontend use
    req.attendanceValidation.accessLevel = accessLevel;
    
    console.log('Validation results:', validationResults); // Debug log
    console.log('Can clock in:', canClockIn); // Debug log
    console.log('Access level:', accessLevel); // Debug log
    
    if (!canClockIn) {
      // Build detailed error messages based on access level and validation failures
      const shiftInfo = shiftDetection;
      const timeRange = `${shiftInfo.start} - ${shiftInfo.end}`;
      const errorMessages = {
        time: !validationResults.timeValid ? `Outside working hours for ${shiftInfo.name} (${timeRange})` : null,
        shift: !shiftDetection.eligible ? shiftDetection.message || 'Not eligible for this shift' : null,
        location: !validationResults.locationValid ? 'Outside office geofence (100m radius)' : null,
        network: !validationResults.networkValid ? 'Not connected to approved WiFi network' : null,
        ip: !validationResults.ipValid ? 'Not from approved IP address' : null
      };
      
      // Add specific guidance based on access level
      let message = 'Attendance validation failed';
      if (accessLevel === 'blocked' && !shiftDetection.eligible) {
        message = shiftDetection.message || 'Not eligible for clock-in at this time';
      } else if (accessLevel === 'blocked' && !validationResults.timeValid) {
        message = `Access denied - Outside ${shiftInfo.name} hours (${timeRange})`;
      } else if (accessLevel === 'blocked' && STRICT_VALIDATION) {
        message = 'Location validation required - You must be within office geofence or connected to office network';
      } else if (accessLevel === 'limited' && STRICT_VALIDATION) {
        message = 'Location validation required - You must be within office geofence or connected to office network';
      }
      
      return res.status(403).json({
        success: false,
        message,
        accessLevel,
        strictMode: STRICT_VALIDATION,
        errors: errorMessages,
        validationResults,
        shift: {
          type: shiftDetection.shiftType,
          name: shiftInfo.name,
          hours: timeRange,
          gracePeriod: `${shiftInfo.gracePeriod} minutes`,
          eligible: shiftDetection.eligible,
          earlyClockIn: shiftDetection.earlyClockIn,
          earlyClockInMinutes: shiftDetection.earlyClockInMinutes
        },
        guidance: {
          location: 'Please ensure you are within 100 meters of office location',
          network: 'Connect to approved office WiFi: Training_room, AIEDIAL_5G, Developers, Airtel_Shef Inc',
          time: `${shiftInfo.name} hours: ${timeRange} with ${shiftInfo.gracePeriod}-minute grace period`,
          admin: 'Contact admin for remote work approval'
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('Attendance validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Validation server error'
    });
  }
};

// Middleware to check for duplicate clock-ins
const checkDuplicateClockIn = async (req, res, next) => {
  try {
    console.log('Starting duplicate check...'); // Debug log
    
    // Check if we're using demo database
    if (process.env.MONGODB_URI === 'demo' || !process.env.MONGODB_URI) {
      console.log('Using demo database - skipping duplicate check'); // Debug log
      return next();
    }
    
    const Attendance = require('../models/Attendance');
    const employeeId = req.user.id;
    console.log('Employee ID:', employeeId); // Debug log
    
    const now = new Date();
    
    // Get employee information for shift-aware detection
    const User = require('../models/User');
    const employee = await User.findById(employeeId);
    
    // Use employee-aware shift detection
    const shiftDetection = employee ? 
      detectShiftWithAssignment(now, employee) : 
      detectShift(now);
    
    const workDay = calculateWorkDay(now, shiftDetection.shiftType);
    
    console.log('Detected shift:', shiftDetection.name); // Debug log
    console.log('Shift type:', shiftDetection.shiftType); // Debug log
    console.log('Work day (UTC):', workDay.toISOString()); // Debug log
    
    console.log('Querying for existing attendance...'); // Debug log
    const existingAttendance = await Attendance.findOne({
      employee: employeeId,
      date: workDay,
      shiftType: shiftDetection.shiftType,
      'clockIn.time': { $exists: true }
    });
    
    console.log('Existing attendance found:', existingAttendance ? 'Yes' : 'No'); // Debug log
    if (existingAttendance) {
      console.log('Existing attendance details:', {
        id: existingAttendance._id,
        date: existingAttendance.date,
        shiftType: existingAttendance.shiftType,
        clockInTime: existingAttendance.clockIn?.time,
        clockOutTime: existingAttendance.clockOut?.time
      });
    }
    
    if (existingAttendance && !existingAttendance.clockOut?.time) {
      return res.status(400).json({
        success: false,
        message: `Already clocked in for ${shiftDetection.name}. Please clock out first.`,
        existingRecord: existingAttendance._id,
        shift: {
          type: shiftDetection.shiftType,
          name: shiftDetection.name
        }
      });
    }
    
    next();
  } catch (error) {
    console.error('Duplicate check error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during duplicate check'
    });
  }
};

// Find the most recent active attendance record for clock-out
const findActiveAttendance = async (employeeId, clockOutTime) => {
  const Attendance = require('../models/Attendance');
  const now = new Date(clockOutTime);
  
  // Check for today's day shift first (if clocking out during day hours)
  const dayWorkDay = new Date(now);
  dayWorkDay.setHours(0, 0, 0, 0);
  
  const dayShiftAttendance = await Attendance.findOne({
    employee: employeeId,
    date: dayWorkDay,
    'clockIn.time': { $exists: true },
    'clockOut.time': { $exists: false },
    shiftType: 'day'
  });
  
  if (dayShiftAttendance) {
    return dayShiftAttendance;
  }
  
  // Check for night shift - could be from yesterday or today
  const currentHour = now.getHours();
  let nightWorkDay;
  
  if (currentHour < 19) {
    // Before 7:00 PM, look for yesterday's night shift
    nightWorkDay = new Date(now);
    nightWorkDay.setDate(nightWorkDay.getDate() - 1);
    nightWorkDay.setHours(0, 0, 0, 0);
  } else {
    // 7:00 PM or later, look for today's night shift
    nightWorkDay = new Date(now);
    nightWorkDay.setHours(0, 0, 0, 0);
  }
  
  const nightShiftAttendance = await Attendance.findOne({
    employee: employeeId,
    date: nightWorkDay,
    'clockIn.time': { $exists: true },
    'clockOut.time': { $exists: false },
    shiftType: 'night'
  });
  
  return nightShiftAttendance;
};

// Calculate work duration between clock-in and clock-out
const calculateWorkDuration = (clockInTime, clockOutTime) => {
  if (!clockInTime || !clockOutTime) return null;
  
  const clockIn = new Date(clockInTime);
  const clockOut = new Date(clockOutTime);
  const durationMs = clockOut - clockInTime;
  const durationHours = durationMs / (1000 * 60 * 60);
  
  return {
    durationMs,
    durationHours,
    durationMinutes: durationMs / (1000 * 60),
    formattedDuration: formatDuration(durationMs)
  };
};

// Format duration in human-readable format
const formatDuration = (durationMs) => {
  const hours = Math.floor(durationMs / (1000 * 60 * 60));
  const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
};

// Validate work duration against minimum requirements
const validateWorkDuration = (clockInTime, clockOutTime, shiftType = null) => {
  const workDuration = calculateWorkDuration(clockInTime, clockOutTime);
  if (!workDuration) return null;
  
  const minimumHours = OFFICE_CONFIG.workDuration.minimumHours;
  const earlyThreshold = OFFICE_CONFIG.workDuration.earlyClockOutThreshold;
  
  // Calculate expected clock-out time based on shift
  let expectedClockOutTime;
  if (shiftType && OFFICE_CONFIG.shifts[shiftType]) {
    const shift = OFFICE_CONFIG.shifts[shiftType];
    const [endHour, endMinute] = shift.end.split(':').map(Number);
    expectedClockOutTime = new Date(clockInTime);
    expectedClockOutTime.setHours(endHour, endMinute, 0, 0);
    
    // Handle overnight shifts
    if (endHour < parseInt(clockInTime.getHours())) {
      expectedClockOutTime.setDate(expectedClockOutTime.getDate() + 1);
    }
  } else {
    // Default to 9 hours from clock-in
    expectedClockOutTime = new Date(clockInTime.getTime() + (minimumHours * 60 * 60 * 1000));
  }
  
  const isEarlyClockOut = clockOutTime < expectedClockOutTime;
  const earlyClockOutMinutes = isEarlyClockOut ? 
    Math.floor((expectedClockOutTime - clockOutTime) / (1000 * 60)) : 0;
  
  const isMinimumDurationMet = workDuration.durationHours >= minimumHours;
  const durationShortfall = isMinimumDurationMet ? 0 : minimumHours - workDuration.durationHours;
  
  return {
    ...workDuration,
    minimumHours,
    isMinimumDurationMet,
    durationShortfall,
    expectedClockOutTime,
    isEarlyClockOut,
    earlyClockOutMinutes,
    shouldBlockClockOut: !isMinimumDurationMet && OFFICE_CONFIG.workDuration.enforceMinimumDuration,
    warnings: generateWorkDurationWarnings(workDuration.durationHours, minimumHours, earlyClockOutMinutes)
  };
};

// Generate work duration warnings
const generateWorkDurationWarnings = (actualHours, minimumHours, earlyClockOutMinutes) => {
  const warnings = [];
  
  if (actualHours < minimumHours) {
    const shortfall = minimumHours - actualHours;
    warnings.push({
      type: 'insufficient_duration',
      message: `Work duration is ${actualHours.toFixed(1)} hours. Minimum required is ${minimumHours} hours.`,
      severity: 'error',
      shortfallHours: shortfall
    });
  }
  
  if (earlyClockOutMinutes > 0 && earlyClockOutMinutes <= OFFICE_CONFIG.workDuration.earlyClockOutThreshold) {
    warnings.push({
      type: 'early_clock_out_warning',
      message: `Consider working ${earlyClockOutMinutes} more minutes to meet the ${minimumHours}-hour requirement.`,
      severity: 'warning'
    });
  }
  
  if (actualHours >= minimumHours && actualHours < minimumHours + 0.5) {
    warnings.push({
      type: 'minimum_met_warning',
      message: `Minimum work duration met (${actualHours.toFixed(1)} hours). Consider staying a bit longer for optimal productivity.`,
      severity: 'info'
    });
  }
  
  return warnings;
};

// Middleware to validate clock-out with work duration check
const validateClockOutWithWorkDuration = async (req, res, next) => {
  try {
    const Attendance = require('../models/Attendance');
    const employeeId = req.user.id;
    const now = new Date();
    
    // Find the most recent active attendance record
    const existingAttendance = await findActiveAttendance(employeeId, now);
    
    if (!existingAttendance) {
      return res.status(400).json({
        success: false,
        message: 'No active clock-in found. Please clock in first.'
      });
    }
    
    // Validate work duration
    const workDurationValidation = validateWorkDuration(
      existingAttendance.clockIn.time,
      now,
      existingAttendance.shiftType
    );
    
    // Attach work duration validation to request
    req.workDurationValidation = workDurationValidation;
    
    // Block clock-out if minimum duration not met and enforcement is enabled
    if (workDurationValidation.shouldBlockClockOut) {
      return res.status(400).json({
        success: false,
        message: 'Minimum work duration not met',
        workDuration: workDurationValidation,
        requirements: {
          minimumHours: OFFICE_CONFIG.workDuration.minimumHours,
          actualHours: workDurationValidation.durationHours,
          shortfall: workDurationValidation.durationShortfall
        },
        warnings: workDurationValidation.warnings,
        guidance: {
          message: `Please work at least ${OFFICE_CONFIG.workDuration.minimumHours} hours to complete your shift.`,
          suggestedClockOutTime: workDurationValidation.expectedClockOutTime
        }
      });
    }
    
    req.attendanceRecord = existingAttendance;
    next();
  } catch (error) {
    console.error('Clock out validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during clock out validation'
    });
  }
};

// Middleware to validate clock-out (original, for backward compatibility)
const validateClockOut = async (req, res, next) => {
  try {
    const Attendance = require('../models/Attendance');
    const employeeId = req.user.id;
    const now = new Date();
    
    // Find the most recent active attendance record
    const existingAttendance = await findActiveAttendance(employeeId, now);
    
    if (!existingAttendance) {
      return res.status(400).json({
        success: false,
        message: 'No active clock-in found. Please clock in first.'
      });
    }
    
    req.attendanceRecord = existingAttendance;
    next();
  } catch (error) {
    console.error('Clock out validation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during clock out validation'
    });
  }
};

module.exports = {
  validateAttendance,
  validateIPAddress,
  validateLocation,
  validateWiFiNetwork,
  validateWorkingHours,
  detectShift,
  detectShiftWithAssignment,
  calculateWorkDay,
  checkDuplicateClockIn,
  validateClockOut,
  validateClockOutWithWorkDuration,
  findActiveAttendance,
  calculateWorkDuration,
  validateWorkDuration,
  formatDuration,
  generateWorkDurationWarnings,
  OFFICE_CONFIG
};
