/**
 * Test script to verify clock-in to clock-out flow and button visibility
 * This script tests the complete attendance workflow to ensure the clock-out button
 * appears correctly after clock-in.
 */

const axios = require('axios');

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';
const TEST_USER_CREDENTIALS = {
  email: process.env.TEST_USER_EMAIL || 'employee@test.com',
  password: process.env.TEST_USER_PASSWORD || 'password123'
};

let authToken = null;
let testUserId = null;

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Test helper functions
const log = (message, type = 'INFO') => {
  console.log(`[${type}] ${message}`);
};

const logSuccess = (message) => log(message, 'SUCCESS');
const logError = (message) => log(message, 'ERROR');
const logWarning = (message) => log(message, 'WARNING');

// Authenticate test user
const authenticate = async () => {
  try {
    log('Authenticating test user...');
    const response = await api.post('/api/auth/login', TEST_USER_CREDENTIALS);
    
    if (response.data.success && response.data.token) {
      authToken = response.data.token;
      testUserId = response.data.user._id || response.data.user.id;
      
      // Set auth header for subsequent requests
      api.defaults.headers.common['Authorization'] = `Bearer ${authToken}`;
      
      logSuccess(`Authenticated successfully. User ID: ${testUserId}`);
      return true;
    } else {
      logError('Authentication failed: ' + JSON.stringify(response.data));
      return false;
    }
  } catch (error) {
    logError('Authentication error: ' + error.message);
    return false;
  }
};

// Get today's attendance data
const getTodayAttendance = async () => {
  try {
    log('Fetching today\'s attendance data...');
    const response = await api.get('/api/attendance/today');
    
    if (response.data.attendances) {
      logSuccess(`Retrieved ${response.data.attendances.length} attendance records`);
      
      // Find the test user's attendance
      const userAttendance = response.data.attendances.find(att => {
        if (typeof att.employee === 'object') {
          return att.employee._id === testUserId || att.employee.id === testUserId;
        }
        return att.employee === testUserId;
      });
      
      if (userAttendance) {
        logSuccess('Found test user attendance record');
        log(`Clock In: ${userAttendance.clockIn?.time || 'Not clocked in'}`);
        log(`Clock Out: ${userAttendance.clockOut?.time || 'Not clocked out'}`);
        log(`Status: ${userAttendance.status || 'No status'}`);
        
        return userAttendance;
      } else {
        logWarning('No attendance record found for test user');
        return null;
      }
    } else {
      logError('Invalid attendance data structure');
      return null;
    }
  } catch (error) {
    logError('Error fetching attendance: ' + error.message);
    return null;
  }
};

// Test clock-in
const testClockIn = async () => {
  try {
    log('Testing clock-in...');
    
    const clockInData = {
      location: {
        latitude: 40.7128,
        longitude: -74.0060,
        accuracy: 10
      },
      networkInfo: {
        wifiSSID: 'TestNetwork',
        connectionType: 'wifi'
      }
    };
    
    const response = await api.post('/api/attendance/clock-in', clockInData);
    
    if (response.data.success) {
      logSuccess('Clock-in successful');
      log(`Message: ${response.data.message}`);
      
      if (response.data.warnings) {
        logWarning(`Warnings: ${JSON.stringify(response.data.warnings)}`);
      }
      
      return true;
    } else {
      logError('Clock-in failed: ' + JSON.stringify(response.data));
      return false;
    }
  } catch (error) {
    logError('Clock-in error: ' + error.message);
    if (error.response?.data) {
      logError('Error details: ' + JSON.stringify(error.response.data));
    }
    return false;
  }
};

// Test clock-out
const testClockOut = async () => {
  try {
    log('Testing clock-out...');
    
    const clockOutData = {
      location: {
        latitude: 40.7128,
        longitude: -74.0060,
        accuracy: 10
      },
      networkInfo: {
        wifiSSID: 'TestNetwork',
        connectionType: 'wifi'
      }
    };
    
    const response = await api.post('/api/attendance/clock-out', clockOutData);
    
    if (response.data.success) {
      logSuccess('Clock-out successful');
      log(`Message: ${response.data.message}`);
      
      if (response.data.totalHours) {
        log(`Total hours: ${response.data.totalHours.toFixed(2)}h`);
      }
      
      return true;
    } else {
      logError('Clock-out failed: ' + JSON.stringify(response.data));
      return false;
    }
  } catch (error) {
    logError('Clock-out error: ' + error.message);
    if (error.response?.data) {
      logError('Error details: ' + JSON.stringify(error.response.data));
    }
    return false;
  }
};

// Verify isClockedIn calculation
const verifyIsClockedIn = (attendance) => {
  if (!attendance) {
    log('No attendance record - isClockedIn should be false');
    return false;
  }
  
  const hasClockIn = !!attendance.clockIn?.time;
  const hasClockOut = !!attendance.clockOut?.time;
  const isClockedIn = hasClockIn && !hasClockOut;
  
  log(`Clock In exists: ${hasClockIn}`);
  log(`Clock Out exists: ${hasClockOut}`);
  log(`isClockedIn calculation: ${isClockedIn}`);
  
  return isClockedIn;
};

// Main test flow
const runTest = async () => {
  log('Starting Clock Out Button Visibility Test');
  log('==========================================');
  
  // Step 1: Authenticate
  const authSuccess = await authenticate();
  if (!authSuccess) {
    logError('Test aborted due to authentication failure');
    return;
  }
  
  // Step 2: Check initial state
  log('\n--- Step 2: Checking Initial State ---');
  const initialAttendance = await getTodayAttendance();
  const initialIsClockedIn = verifyIsClockedIn(initialAttendance);
  
  if (initialIsClockedIn) {
    logWarning('User is already clocked in - testing clock-out first');
    
    // Test clock-out first
    const clockOutSuccess = await testClockOut();
    if (!clockOutSuccess) {
      logError('Failed to clock out - cannot proceed with test');
      return;
    }
    
    // Wait a moment for data to update
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Check state after clock-out
    const afterClockOutAttendance = await getTodayAttendance();
    const afterClockOutIsClockedIn = verifyIsClockedIn(afterClockOutAttendance);
    
    if (afterClockOutIsClockedIn) {
      logError('Still showing as clocked in after clock-out - BUG DETECTED');
    } else {
      logSuccess('Correctly shows as not clocked in after clock-out');
    }
  }
  
  // Step 3: Test clock-in
  log('\n--- Step 3: Testing Clock-In ---');
  const clockInSuccess = await testClockIn();
  if (!clockInSuccess) {
    logError('Clock-in failed - cannot test button visibility');
    return;
  }
  
  // Wait for data to update
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Step 4: Check state after clock-in
  log('\n--- Step 4: Checking State After Clock-In ---');
  const afterClockInAttendance = await getTodayAttendance();
  const afterClockInIsClockedIn = verifyIsClockedIn(afterClockInAttendance);
  
  if (!afterClockInIsClockedIn) {
    logError('Not showing as clocked in after clock-in - BUG DETECTED');
    logError('This means the clock-out button will NOT be visible');
    return;
  } else {
    logSuccess('Correctly shows as clocked in after clock-in');
    logSuccess('Clock-out button should now be VISIBLE');
  }
  
  // Step 5: Test clock-out
  log('\n--- Step 5: Testing Clock-Out ---');
  const clockOutSuccess = await testClockOut();
  if (!clockOutSuccess) {
    logError('Clock-out failed');
    return;
  }
  
  // Wait for data to update
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Step 6: Check final state
  log('\n--- Step 6: Checking Final State ---');
  const finalAttendance = await getTodayAttendance();
  const finalIsClockedIn = verifyIsClockedIn(finalAttendance);
  
  if (finalIsClockedIn) {
    logError('Still showing as clocked in after clock-out - BUG DETECTED');
  } else {
    logSuccess('Correctly shows as not clocked in after clock-out');
    logSuccess('Clock-in button should now be VISIBLE');
  }
  
  // Test Summary
  log('\n--- Test Summary ---');
  log('Clock Out Button Visibility Test completed');
  log('If all steps show SUCCESS, the clock-out button visibility issue is FIXED');
  log('If any step shows ERROR or BUG DETECTED, further investigation is needed');
};

// Run the test
if (require.main === module) {
  runTest().catch(error => {
    logError('Test execution failed: ' + error.message);
    process.exit(1);
  });
}

module.exports = {
  runTest,
  authenticate,
  getTodayAttendance,
  testClockIn,
  testClockOut,
  verifyIsClockedIn
};
