// Multi-Shift Attendance System Test Suite
// Tests for Day Shift (9:30 AM - 6:30 PM) and Night Shift (7:00 PM - 4:00 AM)

// Simulate the OFFICE_CONFIG structure
const OFFICE_CONFIG = {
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
  }
};

// Simulate detectShift function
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

// Simulate calculateWorkDay function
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

// Simulate validateWorkingHours function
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
    
    // Check if within working hours (excluding grace period)
    // For overnight shift, valid times are from after grace period until midnight, then from midnight until end time (exclusive)
    isLate = !isWithinGracePeriod && 
             ((currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes > graceEndTime && currentTimeInMinutes < 1440) || 
              (currentTimeInMinutes >= 0 && currentTimeInMinutes < endTimeInMinutes));
    
  } else {
    // Same day shift
    isWithinGracePeriod = currentTimeInMinutes > startTimeInMinutes && currentTimeInMinutes <= graceEndTime;
    isLate = !isWithinGracePeriod && 
             (currentTimeInMinutes >= startTimeInMinutes && currentTimeInMinutes <= endTimeInMinutes);
  }
  
  return {
    isValid: isWithinGracePeriod || isLate,
    isWithinGracePeriod,
    isLate,
    shift: shift,
    shiftType: shift.shiftType
  };
};

// Test Suite
function runMultiShiftTests() {
  console.log('='.repeat(80));
  console.log('MULTI-SHIFT ATTENDANCE SYSTEM TEST SUITE');
  console.log('='.repeat(80));
  console.log('Day Shift: 9:30 AM - 6:30 PM (15 min grace)');
  console.log('Night Shift: 7:00 PM - 4:00 AM (15 min grace)');
  console.log('='.repeat(80) + '\n');

  // Test 1: Shift Detection
  console.log('1. SHIFT DETECTION TESTS\n');
  const shiftDetectionTests = [
    { time: '08:00', expected: 'day', description: 'Before day shift - next shift is day' },
    { time: '09:30', expected: 'day', description: 'Day shift start' },
    { time: '12:00', expected: 'day', description: 'Middle of day shift' },
    { time: '18:30', expected: 'day', description: 'Day shift end' },
    { time: '19:00', expected: 'night', description: 'Night shift start' },
    { time: '23:00', expected: 'night', description: 'Middle of night shift' },
    { time: '03:00', expected: 'night', description: 'Before night shift end' },
    { time: '04:00', expected: 'day', description: 'Night shift end (exclusive) - should be day shift' },
    { time: '06:00', expected: 'day', description: 'Between shifts - next is day' }
  ];

  shiftDetectionTests.forEach((test, index) => {
    const [hour, minute] = test.time.split(':').map(Number);
    const testDate = new Date();
    testDate.setHours(hour, minute, 0, 0);
    
    const result = detectShift(testDate);
    const isCorrect = result.shiftType === test.expected;
    
    console.log(`  Test ${index + 1}: ${test.description}`);
    console.log(`    Time: ${test.time}`);
    console.log(`    Expected: ${test.expected} shift`);
    console.log(`    Result: ${result.shiftType} shift`);
    console.log(`    Status: ${isCorrect ? '✅ PASS' : '❌ FAIL'}\n`);
  });

  // Test 2: Work Day Calculation
  console.log('2. WORK DAY CALCULATION TESTS\n');
  const workDayTests = [
    { time: '10:00', shift: 'day', expected: 'today', description: 'Day shift - work day is today' },
    { time: '15:00', shift: 'day', expected: 'today', description: 'Day shift afternoon - work day is today' },
    { time: '20:00', shift: 'night', expected: 'today', description: 'Night shift after 7 PM - work day is today' },
    { time: '02:00', shift: 'night', expected: 'previous', description: 'Night shift before 7 PM - work day is yesterday' },
    { time: '06:00', shift: 'night', expected: 'previous', description: 'Night shift early morning - work day is yesterday' }
  ];

  workDayTests.forEach((test, index) => {
    const [hour, minute] = test.time.split(':').map(Number);
    const testDate = new Date();
    testDate.setHours(hour, minute, 0, 0);
    
    const workDay = calculateWorkDay(testDate, test.shift);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const isCorrect = (test.expected === 'today' && workDay.getDate() === today.getDate()) ||
                    (test.expected === 'previous' && workDay.getDate() === today.getDate() - 1);
    
    console.log(`  Test ${index + 1}: ${test.description}`);
    console.log(`    Time: ${test.time} (${test.shift} shift)`);
    console.log(`    Expected: ${test.expected} day`);
    console.log(`    Result: ${workDay.toLocaleDateString()}`);
    console.log(`    Status: ${isCorrect ? '✅ PASS' : '❌ FAIL'}\n`);
  });

  // Test 3: Time Validation for Day Shift
  console.log('3. DAY SHIFT TIME VALIDATION TESTS\n');
  const dayShiftTests = [
    { time: '09:15', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'Before day shift start' },
    { time: '09:30', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Day shift start - not in grace period' },
    { time: '09:40', expected: { isValid: true, isWithinGracePeriod: true, isLate: false }, description: 'Within day shift grace period' },
    { time: '09:46', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Late for day shift' },
    { time: '12:00', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Middle of day shift' },
    { time: '18:30', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Day shift end' },
    { time: '19:00', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'After day shift end' }
  ];

  dayShiftTests.forEach((test, index) => {
    const [hour, minute] = test.time.split(':').map(Number);
    const testDate = new Date();
    testDate.setHours(hour, minute, 0, 0);
    
    const result = validateWorkingHours(testDate, OFFICE_CONFIG.shifts.day);
    const isCorrect = JSON.stringify({
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate
    }) === JSON.stringify(test.expected);
    
    console.log(`  Test ${index + 1}: ${test.description}`);
    console.log(`    Time: ${test.time}`);
    console.log(`    Expected: ${JSON.stringify(test.expected)}`);
    console.log(`    Result: ${JSON.stringify({ isValid: result.isValid, isWithinGracePeriod: result.isWithinGracePeriod, isLate: result.isLate })}`);
    console.log(`    Status: ${isCorrect ? '✅ PASS' : '❌ FAIL'}\n`);
  });

  // Test 4: Time Validation for Night Shift
  console.log('4. NIGHT SHIFT TIME VALIDATION TESTS\n');
  const nightShiftTests = [
    { time: '18:45', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'Before night shift start' },
    { time: '19:00', expected: { isValid: true, isWithinGracePeriod: true, isLate: false }, description: 'Night shift start - in grace period' },
    { time: '19:10', expected: { isValid: true, isWithinGracePeriod: true, isLate: false }, description: 'Within night shift grace period' },
    { time: '19:16', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Late for night shift' },
    { time: '23:00', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Middle of night shift' },
    { time: '03:00', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Before night shift end' },
    { time: '04:00', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'At night shift end - invalid' }
  ];

  nightShiftTests.forEach((test, index) => {
    const [hour, minute] = test.time.split(':').map(Number);
    const testDate = new Date();
    testDate.setHours(hour, minute, 0, 0);
    
    const result = validateWorkingHours(testDate, OFFICE_CONFIG.shifts.night);
    const isCorrect = JSON.stringify({
      isValid: result.isValid,
      isWithinGracePeriod: result.isWithinGracePeriod,
      isLate: result.isLate
    }) === JSON.stringify(test.expected);
    
    console.log(`  Test ${index + 1}: ${test.description}`);
    console.log(`    Time: ${test.time}`);
    console.log(`    Expected: ${JSON.stringify(test.expected)}`);
    console.log(`    Result: ${JSON.stringify({ isValid: result.isValid, isWithinGracePeriod: result.isWithinGracePeriod, isLate: result.isLate })}`);
    console.log(`    Status: ${isCorrect ? '✅ PASS' : '❌ FAIL'}\n`);
  });

  // Test 5: Edge Cases
  console.log('5. EDGE CASE TESTS\n');
  const edgeCaseTests = [
    { time: '00:00', expected: 'night', description: 'Midnight - should be night shift' },
    { time: '12:00', expected: 'day', description: 'Noon - should be day shift' },
    { time: '18:45', expected: 'night', description: 'Between shifts - next is night' },
    { time: '09:00', expected: 'day', description: 'Before day shift - next is day' }
  ];

  edgeCaseTests.forEach((test, index) => {
    const [hour, minute] = test.time.split(':').map(Number);
    const testDate = new Date();
    testDate.setHours(hour, minute, 0, 0);
    
    const result = detectShift(testDate);
    const isCorrect = result.shiftType === test.expected;
    
    console.log(`  Test ${index + 1}: ${test.description}`);
    console.log(`    Time: ${test.time}`);
    console.log(`    Expected: ${test.expected} shift`);
    console.log(`    Result: ${result.shiftType} shift`);
    console.log(`    Status: ${isCorrect ? '✅ PASS' : '❌ FAIL'}\n`);
  });

  console.log('='.repeat(80));
  console.log('MULTI-SHIFT TEST SUITE COMPLETED');
  console.log('='.repeat(80));
}

// Run the tests
runMultiShiftTests();
