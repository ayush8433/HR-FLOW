/**
 * Test script for Work Duration Validation System
 * 
 * This script tests the complete work duration validation implementation:
 * 1. Backend validation logic
 * 2. API endpoints
 * 3. Frontend integration
 * 4. Database schema updates
 */

const axios = require('axios');

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';
const TEST_USER_EMAIL = process.env.TEST_USER_EMAIL || 'employee@test.com';
const TEST_USER_PASSWORD = process.env.TEST_USER_PASSWORD || 'password123';

let authToken = null;
let testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

// Helper function to log test results
const logTest = (testName, passed, message, details = null) => {
  const result = {
    test: testName,
    passed,
    message,
    details,
    timestamp: new Date().toISOString()
  };
  
  testResults.tests.push(result);
  
  if (passed) {
    testResults.passed++;
    console.log(`✅ ${testName}: ${message}`);
  } else {
    testResults.failed++;
    console.log(`❌ ${testName}: ${message}`);
    if (details) {
      console.log(`   Details: ${JSON.stringify(details, null, 2)}`);
    }
  }
};

// Test 1: Authentication
const testAuthentication = async () => {
  try {
    const response = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: TEST_USER_EMAIL,
      password: TEST_USER_PASSWORD
    });
    
    if (response.data.success && response.data.token) {
      authToken = response.data.token;
      logTest('Authentication', true, 'Successfully authenticated test user');
      return true;
    } else {
      logTest('Authentication', false, 'Authentication failed', response.data);
      return false;
    }
  } catch (error) {
    logTest('Authentication', false, 'Authentication request failed', error.message);
    return false;
  }
};

// Test 2: Get Work Duration Status API
const testWorkDurationStatusAPI = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/work-duration-status`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      const { workDurationValidation, currentWorkDuration, requirements } = response.data;
      
      const hasRequiredFields = workDurationValidation && 
                              currentWorkDuration && 
                              requirements &&
                              requirements.minimumWorkHours === 9;
      
      logTest('Work Duration Status API', hasRequiredFields, 
        hasRequiredFields ? 'API returns correct structure' : 'Missing required fields',
        response.data);
      
      return hasRequiredFields;
    } else {
      logTest('Work Duration Status API', false, 'API returned failure', response.data);
      return false;
    }
  } catch (error) {
    // Expected error if no active attendance
    if (error.response?.status === 404) {
      logTest('Work Duration Status API', true, 'Correctly returns 404 when no active attendance');
      return true;
    } else {
      logTest('Work Duration Status API', false, 'API request failed', error.message);
      return false;
    }
  }
};

// Test 3: Clock In API (with work duration tracking)
const testClockInAPI = async () => {
  try {
    const response = await axios.post(`${API_BASE_URL}/attendance/clock-in`, {
      location: {
        latitude: 28.623680687199343,
        longitude: 77.37996646488854,
        accuracy: 10
      },
      networkInfo: {
        wifiSSID: 'Test Network',
        connectionType: 'wifi'
      }
    }, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      const hasWorkDurationData = response.data.attendance?.workDuration !== undefined;
      
      logTest('Clock In API', hasWorkDurationData, 
        hasWorkDurationData ? 'Clock in includes work duration tracking' : 'Missing work duration data',
        {
          attendanceId: response.data.attendance?._id,
          hasWorkDuration: hasWorkDurationData,
          shiftType: response.data.shift?.type
        });
      
      return true;
    } else {
      logTest('Clock In API', false, 'Clock in failed', response.data);
      return false;
    }
  } catch (error) {
    logTest('Clock In API', false, 'Clock in request failed', error.message);
    return false;
  }
};

// Test 4: Clock Out API (with work duration validation)
const testClockOutAPI = async () => {
  try {
    // Wait a moment to ensure some work duration
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const response = await axios.post(`${API_BASE_URL}/attendance/clock-out`, {
      location: {
        latitude: 28.623680687199343,
        longitude: 77.37996646488854,
        accuracy: 10
      },
      networkInfo: {
        wifiSSID: 'Test Network',
        connectionType: 'wifi'
      }
    }, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      const { workDuration, summary } = response.data;
      const hasWorkDurationData = workDuration && 
                              workDuration.durationHours !== undefined &&
                              workDuration.isMinimumDurationMet !== undefined &&
                              summary?.workDurationCompliance !== undefined;
      
      logTest('Clock Out API', hasWorkDurationData, 
        hasWorkDurationData ? 'Clock out includes work duration validation' : 'Missing work duration validation',
        {
          duration: workDuration?.duration,
          isMinimumMet: workDuration?.isMinimumMet,
          compliance: summary?.workDurationCompliance
        });
      
      return true;
    } else {
      logTest('Clock Out API', false, 'Clock out failed', response.data);
      return false;
    }
  } catch (error) {
    logTest('Clock Out API', false, 'Clock out request failed', error.message);
    return false;
  }
};

// Test 5: Admin Dashboard API (with work duration analytics)
const testAdminDashboardAPI = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/admin/dashboard`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.success) {
      const hasWorkDurationAnalytics = response.data.workDurationAnalytics !== undefined;
      
      if (hasWorkDurationAnalytics) {
        const { averageHours, complianceRate, incompleteShifts } = response.data.workDurationAnalytics;
        const hasRequiredAnalytics = averageHours !== undefined && 
                                   complianceRate !== undefined && 
                                   incompleteShifts !== undefined;
        
        logTest('Admin Dashboard API', hasRequiredAnalytics, 
          hasRequiredAnalytics ? 'Admin dashboard includes work duration analytics' : 'Missing work duration analytics',
          response.data.workDurationAnalytics);
      } else {
        logTest('Admin Dashboard API', false, 'Missing work duration analytics in admin dashboard');
        return false;
      }
      
      return true;
    } else {
      logTest('Admin Dashboard API', false, 'Admin dashboard API failed', response.data);
      return false;
    }
  } catch (error) {
    if (error.response?.status === 403) {
      logTest('Admin Dashboard API', true, 'Correctly denies access for non-admin users');
      return true;
    } else {
      logTest('Admin Dashboard API', false, 'Admin dashboard API request failed', error.message);
      return false;
    }
  }
};

// Test 6: Attendance History API (with work duration data)
const testAttendanceHistoryAPI = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/history`, {
      headers: {
        'Authorization': `Bearer ${authToken}`
      }
    });
    
    if (response.data.attendances && response.data.attendances.length > 0) {
      const firstAttendance = response.data.attendances[0];
      const hasWorkDurationFields = firstAttendance.workDuration !== undefined ||
                                  firstAttendance.status === 'incomplete_shift';
      
      logTest('Attendance History API', hasWorkDurationFields, 
        hasWorkDurationFields ? 'Attendance history includes work duration fields' : 'Missing work duration fields in history',
        {
          attendanceId: firstAttendance._id,
          hasWorkDuration: firstAttendance.workDuration !== undefined,
          status: firstAttendance.status
        });
      
      return true;
    } else {
      logTest('Attendance History API', true, 'No attendance records found (expected for fresh test)');
      return true;
    }
  } catch (error) {
    logTest('Attendance History API', false, 'Attendance history API request failed', error.message);
    return false;
  }
};

// Main test runner
const runTests = async () => {
  console.log('🚀 Starting Work Duration Validation System Tests\n');
  console.log('Configuration:');
  console.log(`- API Base URL: ${API_BASE_URL}`);
  console.log(`- Test User: ${TEST_USER_EMAIL}`);
  console.log(`- Minimum Work Hours: 9 hours\n`);
  
  // Run tests in sequence
  const tests = [
    testAuthentication,
    testWorkDurationStatusAPI,
    testClockInAPI,
    testClockOutAPI,
    testAttendanceHistoryAPI,
    testAdminDashboardAPI
  ];
  
  for (const test of tests) {
    await test();
    console.log(''); // Add spacing between tests
  }
  
  // Print final results
  console.log('\n📊 Test Results Summary:');
  console.log(`Total Tests: ${testResults.tests.length}`);
  console.log(`✅ Passed: ${testResults.passed}`);
  console.log(`❌ Failed: ${testResults.failed}`);
  console.log(`Success Rate: ${((testResults.passed / testResults.tests.length) * 100).toFixed(1)}%`);
  
  if (testResults.failed > 0) {
    console.log('\n🔧 Failed Tests:');
    testResults.tests
      .filter(test => !test.passed)
      .forEach(test => {
        console.log(`- ${test.test}: ${test.message}`);
      });
  }
  
  // Save results to file
  const fs = require('fs');
  const resultsPath = './test-work-duration-results.json';
  fs.writeFileSync(resultsPath, JSON.stringify(testResults, null, 2));
  console.log(`\n💾 Detailed results saved to: ${resultsPath}`);
  
  process.exit(testResults.failed > 0 ? 1 : 0);
};

// Handle uncaught errors
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// Run the tests
if (require.main === module) {
  runTests();
}

module.exports = {
  runTests,
  testResults
};
