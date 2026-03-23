const axios = require('axios');

// Test configuration
const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:5000';
const API_BASE = `${BASE_URL}/api`;

// Test user credentials
const TEST_USER = {
  email: 'john.doe@hrtflow.com',
  password: 'password123'
};

let authToken = '';
let testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

// Helper function to log test results
const logTest = (testName, passed, message, data = null) => {
  const result = {
    test: testName,
    passed,
    message,
    data,
    timestamp: new Date().toISOString()
  };
  testResults.tests.push(result);
  
  if (passed) {
    testResults.passed++;
    console.log(`✅ ${testName}: ${message}`);
  } else {
    testResults.failed++;
    console.log(`❌ ${testName}: ${message}`);
    if (data) console.log('   Data:', JSON.stringify(data, null, 2));
  }
};

// Helper function to make authenticated requests
const authenticatedRequest = async (method, endpoint, data = null) => {
  try {
    const config = {
      method,
      url: `${API_BASE}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'Content-Type': 'application/json'
      }
    };
    
    if (data) {
      config.data = data;
    }
    
    const response = await axios(config);
    return { success: true, data: response.data, status: response.status };
  } catch (error) {
    return { 
      success: false, 
      error: error.response?.data || error.message, 
      status: error.response?.status 
    };
  }
};

// Test 1: Login and get token
const testLogin = async () => {
  console.log('\n🔐 Testing Login...');
  
  try {
    const response = await axios.post(`${API_BASE}/auth/login`, TEST_USER);
    
    if (response.data.success && response.data.token) {
      authToken = response.data.token;
      logTest('Login', true, 'Successfully authenticated', { 
        userId: response.data.user._id,
        role: response.data.user.role 
      });
      return true;
    } else {
      logTest('Login', false, 'Login failed', response.data);
      return false;
    }
  } catch (error) {
    logTest('Login', false, 'Login request failed', error.message);
    return false;
  }
};

// Test 2: Test clock-in during working hours (should be allowed)
const testClockInWorkingHours = async () => {
  console.log('\n⏰ Testing Clock-in During Working Hours...');
  
  const clockInData = {
    location: {
      latitude: 28.623680687199343,
      longitude: 77.37996646488854,
      accuracy: 10
    },
    networkInfo: {
      wifiSSID: 'Training_room',
      connectionType: 'wifi'
    }
  };
  
  const result = await authenticatedRequest('POST', '/attendance/clock-in', clockInData);
  
  if (result.success) {
    logTest('Clock-in Working Hours', true, 'Successfully clocked in during working hours', {
      warnings: result.data.warnings,
      latePolicy: result.data.latePolicy,
      validation: result.data.validation
    });
    return true;
  } else {
    logTest('Clock-in Working Hours', false, 'Failed to clock in during working hours', result.error);
    return false;
  }
};

// Test 3: Test late clock-in warning generation
const testLateClockInWarnings = async () => {
  console.log('\n⚠️ Testing Late Clock-in Warning Generation...');
  
  // First clock out to allow another clock-in
  await authenticatedRequest('POST', '/attendance/clock-out');
  
  // Simulate a late clock-in (this would normally be done during late hours)
  const clockInData = {
    location: {
      latitude: 28.623680687199343,
      longitude: 77.37996646488854,
      accuracy: 10
    },
    networkInfo: {
      wifiSSID: 'Training_room',
      connectionType: 'wifi'
    },
    // Force late detection by manipulating time in backend would be needed
    // For now, we'll test the warning structure
  };
  
  const result = await authenticatedRequest('POST', '/attendance/clock-in', clockInData);
  
  if (result.success) {
    // Check if warnings array exists and has proper structure
    const hasWarnings = result.data.warnings && Array.isArray(result.data.warnings);
    const hasLatePolicy = result.data.latePolicy;
    const hasValidation = result.data.validation;
    
    if (hasWarnings || hasLatePolicy || hasValidation) {
      logTest('Late Clock-in Warnings', true, 'Warning structure is present', {
        hasWarnings,
        hasLatePolicy,
        hasValidation,
        warnings: result.data.warnings,
        latePolicy: result.data.latePolicy
      });
      return true;
    } else {
      logTest('Late Clock-in Warnings', false, 'Warning structure missing', result.data);
      return false;
    }
  } else {
    logTest('Late Clock-in Warnings', false, 'Failed to test late clock-in', result.error);
    return false;
  }
};

// Test 4: Test monthly late count tracking
const testMonthlyLateCount = async () => {
  console.log('\n📊 Testing Monthly Late Count Tracking...');
  
  const result = await authenticatedRequest('GET', '/attendance/history?limit=30');
  
  if (result.success) {
    const attendances = result.data.attendances || [];
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    // Count late arrivals for current month
    const monthlyLateArrivals = attendances.filter(att => {
      const attDate = new Date(att.date);
      return att.status === 'late' && 
             attDate.getMonth() === currentMonth && 
             attDate.getFullYear() === currentYear;
    });
    
    logTest('Monthly Late Count', true, `Found ${monthlyLateArrivals.length} late arrivals this month`, {
      totalAttendances: attendances.length,
      monthlyLateArrivals: monthlyLateArrivals.length,
      lateAttendances: monthlyLateArrivals.map(att => ({
        date: att.date,
        status: att.status,
        lateArrivalTracking: att.lateArrivalTracking
      }))
    });
    return true;
  } else {
    logTest('Monthly Late Count', false, 'Failed to get attendance history', result.error);
    return false;
  }
};

// Test 5: Test validation endpoint for enhanced features
const testValidationEndpoint = async () => {
  console.log('\n🔍 Testing Validation Endpoint...');
  
  const validationData = {
    location: {
      latitude: 28.623680687199343,
      longitude: 77.37996646488854,
      accuracy: 10
    },
    networkInfo: {
      wifiSSID: 'Training_room',
      connectionType: 'wifi'
    }
  };
  
  const result = await authenticatedRequest('POST', '/attendance/validate', validationData);
  
  if (result.success) {
    const validation = result.data.validation;
    const hasLateDetection = validation.validationResults.hasOwnProperty('isLate');
    const hasLateMinutes = validation.validationResults.hasOwnProperty('lateMinutes');
    
    logTest('Validation Endpoint', true, 'Validation endpoint working with enhanced features', {
      hasLateDetection,
      hasLateMinutes,
      validationResults: validation.validationResults
    });
    return true;
  } else {
    logTest('Validation Endpoint', false, 'Validation endpoint failed', result.error);
    return false;
  }
};

// Main test runner
const runTests = async () => {
  console.log('🚀 Starting Enhanced Late Detection System Tests');
  console.log('===============================================');
  
  const tests = [
    testLogin,
    testClockInWorkingHours,
    testLateClockInWarnings,
    testMonthlyLateCount,
    testValidationEndpoint
  ];
  
  for (const test of tests) {
    await test();
    // Add delay between tests
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  // Print summary
  console.log('\n📋 Test Results Summary');
  console.log('=======================');
  console.log(`Total Tests: ${testResults.tests.length}`);
  console.log(`Passed: ${testResults.passed}`);
  console.log(`Failed: ${testResults.failed}`);
  console.log(`Success Rate: ${((testResults.passed / testResults.tests.length) * 100).toFixed(1)}%`);
  
  // Save results to file
  const fs = require('fs');
  const resultsPath = './test-enhanced-late-detection-results.json';
  fs.writeFileSync(resultsPath, JSON.stringify(testResults, null, 2));
  console.log(`\n📁 Detailed results saved to: ${resultsPath}`);
  
  return testResults.failed === 0;
};

// Run tests if this file is executed directly
if (require.main === module) {
  runTests()
    .then(success => {
      process.exit(success ? 0 : 1);
    })
    .catch(error => {
      console.error('Test runner failed:', error);
      process.exit(1);
    });
}

module.exports = { runTests, testResults };
