// Comprehensive Hierarchy Testing Script
// Tests all 12 users for clock-in functionality and role-based visibility

const fetch = require('node-fetch');
const BASE_URL = 'http://localhost:5000/api';

// All 12 test users with expected visibility counts
const testUsers = [
  { id: '1', email: 'admin@hrflow.com', role: 'admin', expectedVisible: 12, name: 'Admin' },
  { id: '2', email: 'hr.manager@hrflow.com', role: 'hr', expectedVisible: 12, name: 'HR Manager' },
  { id: '3', email: 'team.lead@hrflow.com', role: 'manager', expectedVisible: 3, name: 'Engineering Manager' },
  { id: '4', email: 'developer1@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Developer 1' },
  { id: '5', email: 'developer2@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Developer 2' },
  { id: '6', email: 'manager.sales@hrflow.com', role: 'manager', expectedVisible: 4, name: 'Sales Manager' },
  { id: '7', email: 'manager.marketing@hrflow.com', role: 'manager', expectedVisible: 3, name: 'Marketing Manager' },
  { id: '8', email: 'sales.exec1@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Sales Executive 1' },
  { id: '9', email: 'sales.exec2@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Sales Executive 2' },
  { id: '10', email: 'sales.exec3@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Sales Executive 3' },
  { id: '11', email: 'marketing.spec1@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Marketing Specialist 1' },
  { id: '12', email: 'marketing.spec2@hrflow.com', role: 'employee', expectedVisible: 1, name: 'Marketing Specialist 2' }
];

// Test results tracking
const testResults = {
  loginTests: [],
  clockInTests: [],
  visibilityTests: [],
  crossTeamTests: [],
  summary: {}
};

async function login(user) {
  try {
    console.log(`\n🔐 Testing login for ${user.name} (${user.email})...`);
    
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'admin123' })
    });
    
    if (!response.ok) {
      throw new Error(`Login failed: ${response.status} ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log(`✅ ${user.name} login successful`);
    testResults.loginTests.push({ user: user.name, success: true, token: data.token });
    return data.token;
  } catch (error) {
    console.log(`❌ ${user.name} login failed:`, error.message);
    testResults.loginTests.push({ user: user.name, success: false, error: error.message });
    return null;
  }
}

async function testClockIn(token, user) {
  try {
    console.log(`\n⏰ Testing clock-in for ${user.name}...`);
    
    // Check today's attendance first
    const todayResponse = await fetch(`${BASE_URL}/attendance/today`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    let alreadyClockedIn = false;
    if (todayResponse.ok) {
      const todayData = await todayResponse.json();
      alreadyClockedIn = todayData.attendances && todayData.attendances.length > 0;
      if (alreadyClockedIn) {
        console.log(`ℹ️  ${user.name} already clocked in today`);
        testResults.clockInTests.push({ user: user.name, success: true, status: 'already_clocked_in' });
        return true;
      }
    }
    
    // Attempt clock in
    const clockInResponse = await fetch(`${BASE_URL}/attendance/clock-in`, {
      method: 'POST',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        location: {
          latitude: 28.623680687199343,
          longitude: 77.37996646488854,
          address: 'Test Office Location'
        },
        notes: `Test clock-in for ${user.name}`
      })
    });
    
    if (!clockInResponse.ok) {
      const errorData = await clockInResponse.json();
      throw new Error(`Clock-in failed: ${errorData.message || clockInResponse.statusText}`);
    }
    
    const clockInData = await clockInResponse.json();
    console.log(`✅ ${user.name} clocked in successfully`);
    testResults.clockInTests.push({ user: user.name, success: true, status: 'clocked_in', data: clockInData });
    return true;
    
  } catch (error) {
    console.log(`❌ ${user.name} clock-in failed:`, error.message);
    testResults.clockInTests.push({ user: user.name, success: false, error: error.message });
    return false;
  }
}

async function testVisibility(token, user) {
  try {
    console.log(`\n👁️  Testing visibility for ${user.name} (should see ${user.expectedVisible} records)...`);
    
    // Test different endpoints based on role
    let endpoints = [];
    
    if (user.role === 'admin' || user.role === 'hr') {
      endpoints.push(
        { name: 'admin/dashboard', url: `${BASE_URL}/attendance/admin/dashboard` },
        { name: 'admin/all', url: `${BASE_URL}/attendance/admin` },
        { name: 'admin/today', url: `${BASE_URL}/attendance/admin/today` }
      );
    } else if (user.role === 'manager') {
      endpoints.push(
        { name: 'today', url: `${BASE_URL}/attendance/today` },
        { name: 'history', url: `${BASE_URL}/attendance/history` }
      );
    } else {
      endpoints.push(
        { name: 'today', url: `${BASE_URL}/attendance/today` },
        { name: 'history', url: `${BASE_URL}/attendance/history` }
      );
    }
    
    const visibilityResults = [];
    
    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint.url, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (!response.ok) {
          if (response.status === 403) {
            visibilityResults.push({ endpoint: endpoint.name, status: 'access_denied', expected: true });
          } else {
            throw new Error(`${endpoint.name}: ${response.status} ${response.statusText}`);
          }
        } else {
          const data = await response.json();
          let visibleCount = 0;
          
          if (data.attendances) {
            visibleCount = Array.isArray(data.attendances) ? data.attendances.length : 1;
          } else if (data.data) {
            visibleCount = Array.isArray(data.data) ? data.data.length : 1;
          } else if (data.employees) {
            visibleCount = Array.isArray(data.employees) ? data.employees.length : 1;
          }
          
          visibilityResults.push({ 
            endpoint: endpoint.name, 
            status: 'success', 
            visibleCount,
            expectedCount: user.expectedVisible
          });
        }
      } catch (error) {
        visibilityResults.push({ endpoint: endpoint.name, status: 'error', error: error.message });
      }
    }
    
    // Check if visibility matches expectations
    const visibilityMatch = visibilityResults.some(r => 
      r.visibleCount === user.expectedVisible || 
      (user.role === 'admin' && r.visibleCount >= 12) // Admin might see aggregated data
    );
    
    if (visibilityMatch) {
      console.log(`✅ ${user.name} visibility correct (${visibilityResults[0]?.visibleCount || 'N/A'} records)`);
      testResults.visibilityTests.push({ 
        user: user.name, 
        success: true, 
        expected: user.expectedVisible,
        actual: visibilityResults[0]?.visibleCount || 'N/A',
        results: visibilityResults
      });
    } else {
      console.log(`❌ ${user.name} visibility mismatch - Expected: ${user.expectedVisible}, Got: ${visibilityResults[0]?.visibleCount || 'N/A'}`);
      testResults.visibilityTests.push({ 
        user: user.name, 
        success: false, 
        expected: user.expectedVisible,
        actual: visibilityResults[0]?.visibleCount || 'N/A',
        results: visibilityResults
      });
    }
    
  } catch (error) {
    console.log(`❌ ${user.name} visibility test failed:`, error.message);
    testResults.visibilityTests.push({ user: user.name, success: false, error: error.message });
  }
}

async function testCrossTeamAccess() {
  console.log('\n🔒 Testing cross-team access restrictions...');
  
  // Test Sales Manager trying to access Marketing team data
  const salesManagerToken = await login(testUsers.find(u => u.id === '6'));
  if (salesManagerToken) {
    try {
      // Try to access marketing manager's attendance directly
      const response = await fetch(`${BASE_URL}/attendance/history?employee=7`, {
        headers: { 'Authorization': `Bearer ${salesManagerToken}` }
      });
      
      if (response.status === 403) {
        console.log('✅ Cross-team access properly blocked for Sales Manager');
        testResults.crossTeamTests.push({ test: 'Sales Manager to Marketing', success: true });
      } else {
        console.log('❌ Cross-team access not properly blocked for Sales Manager');
        testResults.crossTeamTests.push({ test: 'Sales Manager to Marketing', success: false });
      }
    } catch (error) {
      console.log('❌ Cross-team test error:', error.message);
      testResults.crossTeamTests.push({ test: 'Sales Manager to Marketing', success: false, error: error.message });
    }
  }
  
  // Test Marketing Manager trying to access Engineering team data
  const marketingManagerToken = await login(testUsers.find(u => u.id === '7'));
  if (marketingManagerToken) {
    try {
      const response = await fetch(`${BASE_URL}/attendance/history?employee=4`, {
        headers: { 'Authorization': `Bearer ${marketingManagerToken}` }
      });
      
      if (response.status === 403) {
        console.log('✅ Cross-team access properly blocked for Marketing Manager');
        testResults.crossTeamTests.push({ test: 'Marketing Manager to Engineering', success: true });
      } else {
        console.log('❌ Cross-team access not properly blocked for Marketing Manager');
        testResults.crossTeamTests.push({ test: 'Marketing Manager to Engineering', success: false });
      }
    } catch (error) {
      console.log('❌ Cross-team test error:', error.message);
      testResults.crossTeamTests.push({ test: 'Marketing Manager to Engineering', success: false, error: error.message });
    }
  }
}

async function generateReport() {
  console.log('\n📊 Generating Test Report...');
  
  const summary = {
    totalUsers: testUsers.length,
    loginSuccess: testResults.loginTests.filter(t => t.success).length,
    clockInSuccess: testResults.clockInTests.filter(t => t.success).length,
    visibilitySuccess: testResults.visibilityTests.filter(t => t.success).length,
    crossTeamSuccess: testResults.crossTeamTests.filter(t => t.success).length,
    overallSuccess: false
  };
  
  summary.overallSuccess = 
    summary.loginSuccess === summary.totalUsers &&
    summary.clockInSuccess >= summary.totalUsers * 0.8 && // Allow 80% success for clock-in (some may already be clocked in)
    summary.visibilitySuccess === summary.totalUsers &&
    summary.crossTeamSuccess === testResults.crossTeamTests.length;
  
  testResults.summary = summary;
  
  console.log('\n' + '='.repeat(60));
  console.log('📋 COMPREHENSIVE HIERARCHY TEST RESULTS');
  console.log('='.repeat(60));
  console.log(`Total Users Tested: ${summary.totalUsers}`);
  console.log(`Login Success: ${summary.loginSuccess}/${summary.totalUsers}`);
  console.log(`Clock-in Success: ${summary.clockInSuccess}/${summary.totalUsers}`);
  console.log(`Visibility Success: ${summary.visibilitySuccess}/${summary.totalUsers}`);
  console.log(`Cross-team Access Tests: ${summary.crossTeamSuccess}/${testResults.crossTeamTests.length}`);
  console.log(`\nOverall Result: ${summary.overallSuccess ? '✅ PASS' : '❌ FAIL'}`);
  
  // Detailed failures
  const failedLogins = testResults.loginTests.filter(t => !t.success);
  const failedClockIns = testResults.clockInTests.filter(t => !t.success);
  const failedVisibility = testResults.visibilityTests.filter(t => !t.success);
  
  if (failedLogins.length > 0) {
    console.log('\n❌ Failed Logins:');
    failedLogins.forEach(f => console.log(`  - ${f.user}: ${f.error}`));
  }
  
  if (failedClockIns.length > 0) {
    console.log('\n❌ Failed Clock-ins:');
    failedClockIns.forEach(f => console.log(`  - ${f.user}: ${f.error}`));
  }
  
  if (failedVisibility.length > 0) {
    console.log('\n❌ Visibility Issues:');
    failedVisibility.forEach(f => console.log(`  - ${f.user}: Expected ${f.expected}, Got ${f.actual}`));
  }
  
  console.log('='.repeat(60));
  
  return summary;
}

async function runAllTests() {
  console.log('🚀 Starting Comprehensive Hierarchy Testing...');
  console.log(`Testing ${testUsers.length} users with expanded hierarchy\n`);
  
  // Phase 1: Test all logins
  console.log('\n📋 PHASE 1: LOGIN TESTING');
  for (const user of testUsers) {
    await login(user);
  }
  
  // Phase 2: Test clock-ins for successful logins
  console.log('\n📋 PHASE 2: CLOCK-IN TESTING');
  for (const testResult of testResults.loginTests) {
    if (testResult.success && testResult.token) {
      const user = testUsers.find(u => u.name === testResult.user);
      await testClockIn(testResult.token, user);
    }
  }
  
  // Phase 3: Test visibility
  console.log('\n📋 PHASE 3: VISIBILITY TESTING');
  for (const testResult of testResults.loginTests) {
    if (testResult.success && testResult.token) {
      const user = testUsers.find(u => u.name === testResult.user);
      await testVisibility(testResult.token, user);
    }
  }
  
  // Phase 4: Test cross-team access restrictions
  console.log('\n📋 PHASE 4: CROSS-TEAM ACCESS TESTING');
  await testCrossTeamAccess();
  
  // Generate final report
  return await generateReport();
}

// Run tests if this file is executed directly
if (require.main === module) {
  runAllTests().catch(console.error);
}

module.exports = {
  runAllTests,
  testUsers,
  testResults
};
