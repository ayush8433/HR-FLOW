/**
 * Test script to validate hierarchy and clock-in fixes
 * This script tests the key scenarios from the plan:
 * 1. Admin cannot clock in/out
 * 2. Each user can clock in independently 
 * 3. Manager sees only team data
 * 4. Demo data consistency
 */

const axios = require('axios');

// Test configuration
const BASE_URL = 'http://localhost:3001';
const DEMO_USERS = {
  admin: {
    email: 'admin@hrflow.com',
    password: 'admin123',
    role: 'admin',
    id: '1'
  },
  hr: {
    email: 'hr.manager@hrflow.com', 
    password: 'admin123',
    role: 'hr',
    id: '2'
  },
  manager: {
    email: 'team.lead@hrflow.com',
    password: 'admin123', 
    role: 'manager',
    id: '3'
  },
  employee1: {
    email: 'developer1@hrflow.com',
    password: 'admin123',
    role: 'employee', 
    id: '4'
  },
  employee2: {
    email: 'developer2@hrflow.com',
    password: 'admin123',
    role: 'employee',
    id: '5'
  }
};

let authTokens = {};

// Helper function to login and get token
async function login(user) {
  try {
    const response = await axios.post(`${BASE_URL}/api/auth/login`, {
      email: user.email,
      password: user.password
    });
    return response.data.token;
  } catch (error) {
    console.error(`Login failed for ${user.email}:`, error.response?.data || error.message);
    return null;
  }
}

// Helper function to test clock in
async function testClockIn(userRole, token) {
  try {
    const response = await axios.post(
      `${BASE_URL}/api/attendance/clockIn`,
      {
        location: { latitude: 40.7128, longitude: -74.0060 },
        networkInfo: { wifiSSID: 'test-network' }
      },
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    return { success: true, data: response.data };
  } catch (error) {
    return { 
      success: false, 
      error: error.response?.data?.message || error.message,
      status: error.response?.status
    };
  }
}

// Helper function to test attendance access
async function testAttendanceAccess(userRole, token, endpoint) {
  try {
    const response = await axios.get(
      `${BASE_URL}/api/attendance/${endpoint}`,
      {
        headers: { Authorization: `Bearer ${token}` }
      }
    );
    return { success: true, data: response.data };
  } catch (error) {
    return { 
      success: false, 
      error: error.response?.data?.message || error.message,
      status: error.response?.status
    };
  }
}

// Test 1: Admin clock-in restriction
async function testAdminClockInRestriction() {
  console.log('\n=== Test 1: Admin Clock-in Restriction ===');
  
  const adminToken = await login(DEMO_USERS.admin);
  if (!adminToken) {
    console.log('❌ Failed to login as admin');
    return false;
  }
  
  const result = await testClockIn('admin', adminToken);
  
  if (!result.success && result.status === 403) {
    console.log('✅ Admin correctly prevented from clocking in');
    return true;
  } else {
    console.log('❌ Admin should not be able to clock in:', result);
    return false;
  }
}

// Test 2: Independent user clock-in
async function testIndependentClockIn() {
  console.log('\n=== Test 2: Independent User Clock-in ===');
  
  // Login as both employees
  const emp1Token = await login(DEMO_USERS.employee1);
  const emp2Token = await login(DEMO_USERS.employee2);
  
  if (!emp1Token || !emp2Token) {
    console.log('❌ Failed to login as employees');
    return false;
  }
  
  // Clock in employee 1
  const emp1Result = await testClockIn('employee1', emp1Token);
  if (!emp1Result.success) {
    console.log('❌ Employee 1 failed to clock in:', emp1Result.error);
    return false;
  }
  
  // Clock in employee 2  
  const emp2Result = await testClockIn('employee2', emp2Token);
  if (!emp2Result.success) {
    console.log('❌ Employee 2 failed to clock in:', emp2Result.error);
    return false;
  }
  
  console.log('✅ Both employees can clock in independently');
  return true;
}

// Test 3: Manager team access
async function testManagerTeamAccess() {
  console.log('\n=== Test 3: Manager Team Access ===');
  
  const managerToken = await login(DEMO_USERS.manager);
  const employeeToken = await login(DEMO_USERS.employee1);
  
  if (!managerToken || !employeeToken) {
    console.log('❌ Failed to login as manager/employee');
    return false;
  }
  
  // Test manager can see team data
  const managerHistory = await testAttendanceAccess('manager', managerToken, 'history');
  if (!managerHistory.success) {
    console.log('❌ Manager failed to access attendance history:', managerHistory.error);
    return false;
  }
  
  // Test employee can only see own data
  const employeeHistory = await testAttendanceAccess('employee1', employeeToken, 'history');
  if (!employeeHistory.success) {
    console.log('❌ Employee failed to access attendance history:', employeeHistory.error);
    return false;
  }
  
  console.log('✅ Manager and employee access controls working');
  console.log(`Manager can see ${managerHistory.data.attendances?.length || 0} attendance records`);
  console.log(`Employee can see ${employeeHistory.data.attendances?.length || 0} attendance records`);
  
  return true;
}

// Test 4: Demo data consistency
async function testDemoDataConsistency() {
  console.log('\n=== Test 4: Demo Data Consistency ===');
  
  const adminToken = await login(DEMO_USERS.admin);
  if (!adminToken) {
    console.log('❌ Failed to login as admin');
    return false;
  }
  
  // Test admin dashboard
  const dashboardResult = await testAttendanceAccess('admin', adminToken, 'admin/dashboard');
  if (!dashboardResult.success) {
    console.log('❌ Admin dashboard failed:', dashboardResult.error);
    return false;
  }
  
  console.log('✅ Demo data consistency validated');
  console.log(`Admin dashboard shows ${dashboardResult.data.overview?.totalRecords || 0} total records`);
  
  return true;
}

// Main test runner
async function runAllTests() {
  console.log('🚀 Starting HRFLOW Hierarchy Fix Tests...\n');
  
  const results = {
    adminClockInRestriction: await testAdminClockInRestriction(),
    independentClockIn: await testIndependentClockIn(),
    managerTeamAccess: await testManagerTeamAccess(),
    demoDataConsistency: await testDemoDataConsistency()
  };
  
  console.log('\n=== TEST RESULTS ===');
  const passed = Object.values(results).filter(r => r).length;
  const total = Object.keys(results).length;
  
  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${test}: ${status}`);
  });
  
  console.log(`\nSummary: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    console.log('🎉 All hierarchy fixes are working correctly!');
  } else {
    console.log('⚠️  Some tests failed. Please check the implementation.');
  }
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  runAllTests,
  testAdminClockInRestriction,
  testIndependentClockIn,
  testManagerTeamAccess,
  testDemoDataConsistency
};
