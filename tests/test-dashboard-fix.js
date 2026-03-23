const axios = require('axios');

// Test script to verify dashboard fixes
const API_BASE_URL = 'http://localhost:5001/api';

async function testDashboardAPIs() {
  console.log('🧪 Testing Dashboard API Endpoints...\n');
  
  const tests = [
    {
      name: 'Employee Stats',
      url: `${API_BASE_URL}/employees/stats`,
      method: 'GET'
    },
    {
      name: 'Attendance Stats', 
      url: `${API_BASE_URL}/attendance/stats`,
      method: 'GET'
    },
    {
      name: 'Leave Stats',
      url: `${API_BASE_URL}/leave/stats`,
      method: 'GET'
    },
    {
      name: 'Payroll Stats',
      url: `${API_BASE_URL}/payroll/stats`,
      method: 'GET'
    },
    {
      name: 'Today Attendance',
      url: `${API_BASE_URL}/attendance/today`,
      method: 'GET'
    }
  ];

  const results = [];
  
  for (const test of tests) {
    try {
      console.log(`Testing ${test.name}...`);
      const response = await axios({
        method: test.method,
        url: test.url,
        timeout: 5000
      });
      
      results.push({
        name: test.name,
        status: '✅ SUCCESS',
        statusCode: response.status,
        hasData: !!response.data
      });
      
      console.log(`  ✅ ${test.name}: ${response.status} - Data received: ${!!response.data}\n`);
      
    } catch (error) {
      const statusCode = error.response?.status || 'NO_RESPONSE';
      const message = error.response?.data?.message || error.message;
      
      // 401 is expected for protected endpoints without auth
      if (statusCode === 401) {
        results.push({
          name: test.name,
          status: '🔒 PROTECTED (Expected)',
          statusCode: statusCode,
          hasData: false
        });
        console.log(`  🔒 ${test.name}: ${statusCode} - Protected endpoint (expected)\n`);
      } else {
        results.push({
          name: test.name,
          status: '❌ ERROR',
          statusCode: statusCode,
          error: message
        });
        console.log(`  ❌ ${test.name}: ${statusCode} - ${message}\n`);
      }
    }
  }

  // Summary
  console.log('📊 Test Results Summary:');
  console.log('========================');
  
  const success = results.filter(r => r.status.includes('SUCCESS') || r.status.includes('PROTECTED')).length;
  const errors = results.filter(r => r.status.includes('ERROR')).length;
  
  results.forEach(result => {
    console.log(`${result.status} ${result.name}: ${result.statusCode}`);
    if (result.error) {
      console.log(`    Error: ${result.error}`);
    }
  });
  
  console.log(`\n🎯 Total: ${results.length} | ✅ Working: ${success} | ❌ Errors: ${errors}`);
  
  if (errors === 0) {
    console.log('\n🎉 All API endpoints are accessible! Dashboard should load properly.');
  } else {
    console.log('\n⚠️  Some endpoints have errors. Check the details above.');
  }
  
  return { success: errors === 0, results };
}

// Test if servers are running
async function testServers() {
  console.log('🔍 Checking if servers are running...\n');
  
  const servers = [
    { name: 'Backend Server', url: 'http://localhost:5001/api/health' },
    { name: 'Frontend Server', url: 'http://localhost:3002' }
  ];
  
  for (const server of servers) {
    try {
      const response = await axios.get(server.url, { timeout: 3000 });
      console.log(`✅ ${server.name}: Running (${response.status})`);
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        console.log(`❌ ${server.name}: Not running (Connection refused)`);
      } else {
        console.log(`⚠️  ${server.name}: Error - ${error.message}`);
      }
    }
  }
  console.log();
}

// Main test function
async function runTests() {
  try {
    await testServers();
    await testDashboardAPIs();
    
    console.log('\n🚀 Dashboard Fix Test Complete!');
    console.log('================================');
    console.log('If all tests pass, the dashboard should now load properly.');
    console.log('Open http://localhost:3002 in your browser to test the dashboard.');
    
  } catch (error) {
    console.error('Test script error:', error.message);
  }
}

// Run the tests
runTests();
