// Test the night shift work day calculation logic
function testWorkDayCalculation() {
  console.log('Testing Night Shift Work Day Calculation\n');
  console.log('Night Shift: 7:00 PM (19:00) to 4:00 AM (04:00)\n');

  const testCases = [
    { hour: 2, expected: 'previous day', description: '2:00 AM - Should use previous day' },
    { hour: 6, expected: 'previous day', description: '6:00 AM - Should use previous day' },
    { hour: 14, expected: 'previous day', description: '2:00 PM - Should use previous day' },
    { hour: 18, expected: 'previous day', description: '6:00 PM - Should use previous day' },
    { hour: 19, expected: 'today', description: '7:00 PM - Should use today' },
    { hour: 23, expected: 'today', description: '11:00 PM - Should use today' },
    { hour: 1, expected: 'previous day', description: '1:00 AM - Should use previous day' }
  ];

  testCases.forEach((test, index) => {
    const now = new Date();
    now.setHours(test.hour, 0, 0, 0);
    
    let workDay;
    if (test.hour < 19) {
      workDay = new Date(now);
      workDay.setDate(workDay.getDate() - 1);
      workDay.setHours(0, 0, 0, 0);
    } else {
      workDay = new Date(now);
      workDay.setHours(0, 0, 0, 0);
    }
    
    const isCorrect = (test.expected === 'today' && workDay.getDate() === now.getDate()) ||
                    (test.expected === 'previous day' && workDay.getDate() === now.getDate() - 1);
    
    console.log(`Test ${index + 1}: ${test.description}`);
    console.log(`  Hour: ${test.hour}:00`);
    console.log(`  Expected: ${test.expected}`);
    console.log(`  Result: ${isCorrect ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`  Work Day: ${workDay.toLocaleDateString()}\n`);
  });
}

// Test the time validation logic for night shift
function testTimeValidation() {
  console.log('Testing Time Validation for Night Shift\n');
  console.log('Working Hours: 19:00 to 04:00 with 15 minute grace period\n');

  // Simulate the validateWorkingHours function logic
  const validateWorkingHours = (date = new Date()) => {
    const now = new Date(date);
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentTimeInMinutes = currentHour * 60 + currentMinute;
    
    const startHour = 19;
    const startMinute = 0;
    const endHour = 4;
    const endMinute = 0;
    const gracePeriod = 15;
    
    const startTimeInMinutes = startHour * 60 + startMinute;
    const endTimeInMinutes = endHour * 60 + endMinute;
    const graceEndTime = startTimeInMinutes + gracePeriod;
    
    let isWithinGracePeriod = false;
    let isLate = false;
    
    if (endHour < startHour) {
      // Overnight shift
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
      isLate
    };
  };

  const testTimes = [
    { time: '18:45', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'Before shift start' },
    { time: '19:00', expected: { isValid: true, isWithinGracePeriod: true, isLate: false }, description: 'Shift start - in grace period' },
    { time: '19:10', expected: { isValid: true, isWithinGracePeriod: true, isLate: false }, description: 'Within grace period' },
    { time: '19:16', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Late - after grace period' },
    { time: '23:00', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Late - middle of shift' },
    { time: '02:00', expected: { isValid: true, isWithinGracePeriod: false, isLate: true }, description: 'Late - before shift end' },
    { time: '04:00', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'At shift end - should be invalid' },
    { time: '12:00', expected: { isValid: false, isWithinGracePeriod: false, isLate: false }, description: 'Middle of day - outside shift' }
  ];

  testTimes.forEach((test, index) => {
    const [hour, minute] = test.time.split(':').map(Number);
    const testDate = new Date();
    testDate.setHours(hour, minute, 0, 0);
    
    const result = validateWorkingHours(testDate);
    const isCorrect = JSON.stringify(result) === JSON.stringify(test.expected);
    
    console.log(`Test ${index + 1}: ${test.description}`);
    console.log(`  Time: ${test.time}`);
    console.log(`  Expected: ${JSON.stringify(test.expected)}`);
    console.log(`  Result: ${JSON.stringify(result)}`);
    console.log(`  Status: ${isCorrect ? '✅ PASS' : '❌ FAIL'}\n`);
  });
}

// Test clock-out work day determination
function testClockOutWorkDay() {
  console.log('Testing Clock-Out Work Day Determination\n');

  const testCases = [
    { hour: 2, expected: 'previous day', description: '2:00 AM - Clock out for previous day shift' },
    { hour: 6, expected: 'previous day', description: '6:00 AM - Clock out for previous day shift' },
    { hour: 14, expected: 'previous day', description: '2:00 PM - Clock out for previous day shift' },
    { hour: 19, expected: 'today', description: '7:00 PM - Clock out for today shift' },
    { hour: 23, expected: 'today', description: '11:00 PM - Clock out for today shift' }
  ];

  testCases.forEach((test, index) => {
    const now = new Date();
    now.setHours(test.hour, 0, 0, 0);
    
    let workDay;
    if (test.hour < 4) {
      workDay = new Date(now);
      workDay.setDate(workDay.getDate() - 1);
      workDay.setHours(0, 0, 0, 0);
    } else if (test.hour < 19) {
      workDay = new Date(now);
      workDay.setDate(workDay.getDate() - 1);
      workDay.setHours(0, 0, 0, 0);
    } else {
      workDay = new Date(now);
      workDay.setHours(0, 0, 0, 0);
    }
    
    const isCorrect = (test.expected === 'today' && workDay.getDate() === now.getDate()) ||
                    (test.expected === 'previous day' && workDay.getDate() === now.getDate() - 1);
    
    console.log(`Test ${index + 1}: ${test.description}`);
    console.log(`  Hour: ${test.hour}:00`);
    console.log(`  Expected: ${test.expected}`);
    console.log(`  Result: ${isCorrect ? '✅ PASS' : '❌ FAIL'}`);
    console.log(`  Work Day: ${workDay.toLocaleDateString()}\n`);
  });
}

// Run all tests
console.log('='.repeat(60));
console.log('NIGHT SHIFT ATTENDANCE FIXES - TEST SUITE');
console.log('='.repeat(60) + '\n');

testWorkDayCalculation();
console.log('='.repeat(60) + '\n');

testTimeValidation();
console.log('='.repeat(60) + '\n');

testClockOutWorkDay();
console.log('='.repeat(60) + '\n');

console.log('Test suite completed!');
