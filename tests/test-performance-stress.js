// Performance and Stress Testing Script
// Tests system performance under concurrent load with all 12 users

const fetch = require('node-fetch');
const BASE_URL = 'http://localhost:5000/api';

const testUsers = [
  { id: '1', email: 'admin@hrflow.com', name: 'Admin' },
  { id: '2', email: 'hr.manager@hrflow.com', name: 'HR Manager' },
  { id: '3', email: 'team.lead@hrflow.com', name: 'Engineering Manager' },
  { id: '4', email: 'developer1@hrflow.com', name: 'Developer 1' },
  { id: '5', email: 'developer2@hrflow.com', name: 'Developer 2' },
  { id: '6', email: 'manager.sales@hrflow.com', name: 'Sales Manager' },
  { id: '7', email: 'manager.marketing@hrflow.com', name: 'Marketing Manager' },
  { id: '8', email: 'sales.exec1@hrflow.com', name: 'Sales Executive 1' },
  { id: '9', email: 'sales.exec2@hrflow.com', name: 'Sales Executive 2' },
  { id: '10', email: 'sales.exec3@hrflow.com', name: 'Sales Executive 3' },
  { id: '11', email: 'marketing.spec1@hrflow.com', name: 'Marketing Specialist 1' },
  { id: '12', email: 'marketing.spec2@hrflow.com', name: 'Marketing Specialist 2' }
];

const performanceResults = {
  loginTimes: [],
  clockInTimes: [],
  dashboardLoadTimes: [],
  concurrentOperations: [],
  memoryUsage: [],
  errorRates: {},
  summary: {}
};

async function measureLoginPerformance(user) {
  const startTime = Date.now();
  
  try {
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'admin123' })
    });
    
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    if (response.ok) {
      performanceResults.loginTimes.push({ 
        user: user.name, 
        responseTime, 
        success: true,
        token: (await response.json()).token 
      });
      console.log(`✅ ${user.name} login: ${responseTime}ms`);
      return { success: true, responseTime, token: (await response.json()).token };
    } else {
      performanceResults.loginTimes.push({ 
        user: user.name, 
        responseTime, 
        success: false,
        error: `${response.status} ${response.statusText}`
      });
      console.log(`❌ ${user.name} login failed: ${responseTime}ms`);
      return { success: false, responseTime };
    }
    
  } catch (error) {
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    performanceResults.loginTimes.push({ 
      user: user.name, 
      responseTime, 
      success: false,
      error: error.message
    });
    console.log(`❌ ${user.name} login error: ${responseTime}ms`);
    return { success: false, responseTime, error: error.message };
  }
}

async function measureClockInPerformance(token, user) {
  const startTime = Date.now();
  
  try {
    const response = await fetch(`${BASE_URL}/attendance/clock-in`, {
      method: 'POST',
      headers: { 
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        location: {
          latitude: 28.623680687199343,
          longitude: 77.37996646488854,
          address: 'Performance Test Location'
        }
      })
    });
    
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    if (response.ok) {
      performanceResults.clockInTimes.push({ 
        user: user.name, 
        responseTime, 
        success: true 
      });
      console.log(`✅ ${user.name} clock-in: ${responseTime}ms`);
      return { success: true, responseTime };
    } else {
      performanceResults.clockInTimes.push({ 
        user: user.name, 
        responseTime, 
        success: false,
        error: `${response.status} ${response.statusText}`
      });
      console.log(`❌ ${user.name} clock-in failed: ${responseTime}ms`);
      return { success: false, responseTime };
    }
    
  } catch (error) {
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    performanceResults.clockInTimes.push({ 
      user: user.name, 
      responseTime, 
      success: false,
      error: error.message
    });
    console.log(`❌ ${user.name} clock-in error: ${responseTime}ms`);
    return { success: false, responseTime, error: error.message };
  }
}

async function measureDashboardPerformance(token, user) {
  const startTime = Date.now();
  
  try {
    let endpoint = `${BASE_URL}/attendance/today`;
    if (user.role === 'admin' || user.role === 'hr') {
      endpoint = `${BASE_URL}/attendance/admin/dashboard`;
    }
    
    const response = await fetch(endpoint, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    if (response.ok) {
      performanceResults.dashboardLoadTimes.push({ 
        user: user.name, 
        responseTime, 
        success: true,
        dataSize: JSON.stringify(await response.json()).length
      });
      console.log(`✅ ${user.name} dashboard: ${responseTime}ms`);
      return { success: true, responseTime };
    } else {
      performanceResults.dashboardLoadTimes.push({ 
        user: user.name, 
        responseTime, 
        success: false,
        error: `${response.status} ${response.statusText}`
      });
      console.log(`❌ ${user.name} dashboard failed: ${responseTime}ms`);
      return { success: false, responseTime };
    }
    
  } catch (error) {
    const endTime = Date.now();
    const responseTime = endTime - startTime;
    
    performanceResults.dashboardLoadTimes.push({ 
      user: user.name, 
      responseTime, 
      success: false,
      error: error.message
    });
    console.log(`❌ ${user.name} dashboard error: ${responseTime}ms`);
    return { success: false, responseTime, error: error.message };
  }
}

async function testConcurrentOperations() {
  console.log('\n🚀 Testing concurrent operations...');
  
  // Get tokens for all users first
  const loginPromises = testUsers.map(user => measureLoginPerformance(user));
  const loginResults = await Promise.all(loginPromises);
  
  const validTokens = loginResults
    .filter(result => result.success)
    .map(result => result.token);
  
  console.log(`\n✅ ${validTokens.length} users logged in successfully`);
  
  // Test concurrent clock-ins
  const clockInPromises = loginResults
    .filter((result, index) => result.success && testUsers[index].role !== 'admin')
    .map((result, index) => {
      const user = testUsers[index];
      return measureClockInPerformance(result.token, user);
    });
  
  const concurrentStart = Date.now();
  const clockInResults = await Promise.all(clockInPromises);
  const concurrentEnd = Date.now();
  
  performanceResults.concurrentOperations.push({
    type: 'concurrent_clock_ins',
    totalOperations: clockInPromises.length,
    successfulOperations: clockInResults.filter(r => r.success).length,
    totalTime: concurrentEnd - concurrentStart,
    averageTime: clockInResults.reduce((sum, r) => sum + r.responseTime, 0) / clockInResults.length
  });
  
  console.log(`✅ Concurrent clock-ins completed: ${clockInResults.filter(r => r.success).length}/${clockInPromises.length} successful`);
  
  // Test concurrent dashboard loads
  const dashboardPromises = validTokens.slice(0, 6).map((token, index) => {
    const user = testUsers[index];
    return measureDashboardPerformance(token, user);
  });
  
  const dashboardStart = Date.now();
  const dashboardResults = await Promise.all(dashboardPromises);
  const dashboardEnd = Date.now();
  
  performanceResults.concurrentOperations.push({
    type: 'concurrent_dashboard_loads',
    totalOperations: dashboardPromises.length,
    successfulOperations: dashboardResults.filter(r => r.success).length,
    totalTime: dashboardEnd - dashboardStart,
    averageTime: dashboardResults.reduce((sum, r) => sum + r.responseTime, 0) / dashboardResults.length
  });
  
  console.log(`✅ Concurrent dashboard loads completed: ${dashboardResults.filter(r => r.success).length}/${dashboardPromises.length} successful`);
}

async function testMemoryUsage() {
  console.log('\n💾 Testing memory usage...');
  
  const initialMemory = process.memoryUsage();
  console.log(`Initial memory: ${Math.round(initialMemory.heapUsed / 1024 / 1024)}MB`);
  
  // Perform multiple operations
  for (let i = 0; i < 50; i++) {
    const user = testUsers[i % testUsers.length];
    await measureLoginPerformance(user);
    
    if (i % 10 === 0) {
      const memory = process.memoryUsage();
      performanceResults.memoryUsage.push({
        iteration: i,
        heapUsed: Math.round(memory.heapUsed / 1024 / 1024),
        heapTotal: Math.round(memory.heapTotal / 1024 / 1024),
        external: Math.round(memory.external / 1024 / 1024)
      });
      console.log(`Memory at iteration ${i}: ${Math.round(memory.heapUsed / 1024 / 1024)}MB`);
    }
  }
  
  const finalMemory = process.memoryUsage();
  console.log(`Final memory: ${Math.round(finalMemory.heapUsed / 1024 / 1024)}MB`);
  console.log(`Memory growth: ${Math.round((finalMemory.heapUsed - initialMemory.heapUsed) / 1024 / 1024)}MB`);
}

function calculatePerformanceMetrics() {
  console.log('\n📊 Calculating performance metrics...');
  
  const metrics = {
    login: {
      averageTime: 0,
      minTime: Infinity,
      maxTime: 0,
      successRate: 0
    },
    clockIn: {
      averageTime: 0,
      minTime: Infinity,
      maxTime: 0,
      successRate: 0
    },
    dashboard: {
      averageTime: 0,
      minTime: Infinity,
      maxTime: 0,
      successRate: 0
    }
  };
  
  // Calculate login metrics
  const successfulLogins = performanceResults.loginTimes.filter(t => t.success);
  if (successfulLogins.length > 0) {
    metrics.login.averageTime = successfulLogins.reduce((sum, t) => sum + t.responseTime, 0) / successfulLogins.length;
    metrics.login.minTime = Math.min(...successfulLogins.map(t => t.responseTime));
    metrics.login.maxTime = Math.max(...successfulLogins.map(t => t.responseTime));
    metrics.login.successRate = (successfulLogins.length / performanceResults.loginTimes.length) * 100;
  }
  
  // Calculate clock-in metrics
  const successfulClockIns = performanceResults.clockInTimes.filter(t => t.success);
  if (successfulClockIns.length > 0) {
    metrics.clockIn.averageTime = successfulClockIns.reduce((sum, t) => sum + t.responseTime, 0) / successfulClockIns.length;
    metrics.clockIn.minTime = Math.min(...successfulClockIns.map(t => t.responseTime));
    metrics.clockIn.maxTime = Math.max(...successfulClockIns.map(t => t.responseTime));
    metrics.clockIn.successRate = (successfulClockIns.length / performanceResults.clockInTimes.length) * 100;
  }
  
  // Calculate dashboard metrics
  const successfulDashboards = performanceResults.dashboardLoadTimes.filter(t => t.success);
  if (successfulDashboards.length > 0) {
    metrics.dashboard.averageTime = successfulDashboards.reduce((sum, t) => sum + t.responseTime, 0) / successfulDashboards.length;
    metrics.dashboard.minTime = Math.min(...successfulDashboards.map(t => t.responseTime));
    metrics.dashboard.maxTime = Math.max(...successfulDashboards.map(t => t.responseTime));
    metrics.dashboard.successRate = (successfulDashboards.length / performanceResults.dashboardLoadTimes.length) * 100;
  }
  
  return metrics;
}

function generatePerformanceReport(metrics) {
  console.log('\n' + '='.repeat(60));
  console.log('📊 PERFORMANCE & STRESS TEST RESULTS');
  console.log('='.repeat(60));
  
  console.log('\n🔐 Login Performance:');
  console.log(`  Success Rate: ${metrics.login.successRate.toFixed(1)}%`);
  console.log(`  Average Time: ${metrics.login.averageTime.toFixed(0)}ms`);
  console.log(`  Min Time: ${metrics.login.minTime}ms`);
  console.log(`  Max Time: ${metrics.login.maxTime}ms`);
  console.log(`  Target: <2000ms ${metrics.login.averageTime < 2000 ? '✅' : '❌'}`);
  
  console.log('\n⏰ Clock-in Performance:');
  console.log(`  Success Rate: ${metrics.clockIn.successRate.toFixed(1)}%`);
  console.log(`  Average Time: ${metrics.clockIn.averageTime.toFixed(0)}ms`);
  console.log(`  Min Time: ${metrics.clockIn.minTime}ms`);
  console.log(`  Max Time: ${metrics.clockIn.maxTime}ms`);
  console.log(`  Target: <2000ms ${metrics.clockIn.averageTime < 2000 ? '✅' : '❌'}`);
  
  console.log('\n📋 Dashboard Performance:');
  console.log(`  Success Rate: ${metrics.dashboard.successRate.toFixed(1)}%`);
  console.log(`  Average Time: ${metrics.dashboard.averageTime.toFixed(0)}ms`);
  console.log(`  Min Time: ${metrics.dashboard.minTime}ms`);
  console.log(`  Max Time: ${metrics.dashboard.maxTime}ms`);
  console.log(`  Target: <3000ms ${metrics.dashboard.averageTime < 3000 ? '✅' : '❌'}`);
  
  // Concurrent operations
  console.log('\n🚀 Concurrent Operations:');
  performanceResults.concurrentOperations.forEach(op => {
    console.log(`  ${op.type}:`);
    console.log(`    Success Rate: ${(op.successfulOperations / op.totalOperations * 100).toFixed(1)}%`);
    console.log(`    Total Time: ${op.totalTime}ms`);
    console.log(`    Average Time: ${op.averageTime.toFixed(0)}ms`);
  });
  
  // Memory usage
  if (performanceResults.memoryUsage.length > 0) {
    console.log('\n💾 Memory Usage:');
    const initialMemory = performanceResults.memoryUsage[0];
    const finalMemory = performanceResults.memoryUsage[performanceResults.memoryUsage.length - 1];
    const memoryGrowth = finalMemory.heapUsed - initialMemory.heapUsed;
    
    console.log(`  Initial: ${initialMemory.heapUsed}MB`);
    console.log(`  Final: ${finalMemory.heapUsed}MB`);
    console.log(`  Growth: ${memoryGrowth}MB`);
    console.log(`  Memory Leak: ${memoryGrowth > 50 ? '❌ Potential Issue' : '✅ Acceptable'}`);
  }
  
  // Overall assessment
  const overallSuccess = 
    metrics.login.successRate >= 95 &&
    metrics.clockIn.successRate >= 95 &&
    metrics.dashboard.successRate >= 95 &&
    metrics.login.averageTime < 2000 &&
    metrics.clockIn.averageTime < 2000 &&
    metrics.dashboard.averageTime < 3000;
  
  console.log(`\n🎯 Overall Performance: ${overallSuccess ? '✅ PASS' : '❌ FAIL'}`);
  console.log('='.repeat(60));
  
  return {
    metrics,
    overallSuccess,
    performanceResults
  };
}

async function runPerformanceTests() {
  console.log('🚀 Starting Performance & Stress Testing...\n');
  
  // Phase 1: Individual performance measurements
  console.log('📋 PHASE 1: INDIVIDUAL PERFORMANCE MEASUREMENTS');
  
  // Test login performance for all users
  console.log('\n🔐 Measuring login performance...');
  for (const user of testUsers) {
    await measureLoginPerformance(user);
    // Small delay to avoid overwhelming the server
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Test clock-in performance for non-admin users
  console.log('\n⏰ Measuring clock-in performance...');
  const loginResults = performanceResults.loginTimes.filter(t => t.success);
  for (let i = 0; i < Math.min(loginResults.length, testUsers.length - 1); i++) {
    const user = testUsers.find(u => u.name === loginResults[i].user);
    if (user && user.role !== 'admin') {
      await measureClockInPerformance(loginResults[i].token, user);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  
  // Test dashboard performance
  console.log('\n📋 Measuring dashboard performance...');
  for (let i = 0; i < Math.min(loginResults.length, 6); i++) {
    const user = testUsers.find(u => u.name === loginResults[i].user);
    if (user) {
      await measureDashboardPerformance(loginResults[i].token, user);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  
  // Phase 2: Concurrent operations
  console.log('\n📋 PHASE 2: CONCURRENT OPERATIONS');
  await testConcurrentOperations();
  
  // Phase 3: Memory usage
  console.log('\n📋 PHASE 3: MEMORY USAGE TESTING');
  await testMemoryUsage();
  
  // Generate final report
  const metrics = calculatePerformanceMetrics();
  return generatePerformanceReport(metrics);
}

// Run tests if this file is executed directly
if (require.main === module) {
  runPerformanceTests().catch(console.error);
}

module.exports = {
  runPerformanceTests,
  performanceResults
};
