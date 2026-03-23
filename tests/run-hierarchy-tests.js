// Master Test Runner for Comprehensive Hierarchy Testing
// Orchestrates all test phases and generates final report

const { runAllTests } = require('./test-comprehensive-hierarchy');
const { runAdminTests } = require('./test-admin-dashboard');
const { runPerformanceTests } = require('./test-performance-stress');

const testPhases = {
  phase1: { name: 'Individual Clock-in/Out Testing', status: 'pending', results: null },
  phase2: { name: 'Role-Based Visibility Testing', status: 'pending', results: null },
  phase3: { name: 'Admin Dashboard Testing', status: 'pending', results: null },
  phase4: { name: 'Performance & Stress Testing', status: 'pending', results: null }
};

const overallResults = {
  startTime: new Date(),
  endTime: null,
  totalDuration: null,
  phaseResults: {},
  overallSuccess: false,
  summary: {
    totalUsers: 12,
    successfulLogins: 0,
    successfulClockIns: 0,
    visibilityCorrect: 0,
    adminDashboardWorking: false,
    performanceAcceptable: false,
    criticalIssues: [],
    warnings: []
  }
};

async function runPhase1() {
  console.log('\n' + '='.repeat(80));
  console.log('🚀 STARTING PHASE 1: INDIVIDUAL CLOCK-IN/OUT TESTING');
  console.log('='.repeat(80));
  
  testPhases.phase1.status = 'running';
  const startTime = Date.now();
  
  try {
    const results = await runAllTests();
    testPhases.phase1.results = results;
    testPhases.phase1.status = results.overallSuccess ? 'passed' : 'failed';
    
    overallResults.phaseResults.phase1 = results;
    overallResults.summary.successfulLogins = results.loginSuccess;
    overallResults.summary.successfulClockIns = results.clockInSuccess;
    overallResults.summary.visibilityCorrect = results.visibilitySuccess;
    
    const endTime = Date.now();
    console.log(`\n⏱️  Phase 1 completed in ${endTime - startTime}ms`);
    console.log(`Result: ${results.overallSuccess ? '✅ PASSED' : '❌ FAILED'}`);
    
  } catch (error) {
    testPhases.phase1.status = 'error';
    testPhases.phase1.results = { error: error.message };
    overallResults.summary.criticalIssues.push(`Phase 1 Error: ${error.message}`);
    console.log('❌ Phase 1 failed with error:', error.message);
  }
}

async function runPhase2() {
  console.log('\n' + '='.repeat(80));
  console.log('🚀 STARTING PHASE 2: ADMIN DASHBOARD TESTING');
  console.log('='.repeat(80));
  
  testPhases.phase2.status = 'running';
  const startTime = Date.now();
  
  try {
    const results = await runAdminTests();
    testPhases.phase2.results = results;
    testPhases.phase2.status = results.overallSuccess ? 'passed' : 'failed';
    
    overallResults.phaseResults.phase2 = results;
    overallResults.summary.adminDashboardWorking = results.overallSuccess;
    
    const endTime = Date.now();
    console.log(`\n⏱️  Phase 2 completed in ${endTime - startTime}ms`);
    console.log(`Result: ${results.overallSuccess ? '✅ PASSED' : '❌ FAILED'}`);
    
  } catch (error) {
    testPhases.phase2.status = 'error';
    testPhases.phase2.results = { error: error.message };
    overallResults.summary.criticalIssues.push(`Phase 2 Error: ${error.message}`);
    console.log('❌ Phase 2 failed with error:', error.message);
  }
}

async function runPhase3() {
  console.log('\n' + '='.repeat(80));
  console.log('🚀 STARTING PHASE 3: PERFORMANCE & STRESS TESTING');
  console.log('='.repeat(80));
  
  testPhases.phase3.status = 'running';
  const startTime = Date.now();
  
  try {
    const results = await runPerformanceTests();
    testPhases.phase3.results = results;
    testPhases.phase3.status = results.overallSuccess ? 'passed' : 'failed';
    
    overallResults.phaseResults.phase3 = results;
    overallResults.summary.performanceAcceptable = results.overallSuccess;
    
    const endTime = Date.now();
    console.log(`\n⏱️  Phase 3 completed in ${endTime - startTime}ms`);
    console.log(`Result: ${results.overallSuccess ? '✅ PASSED' : '❌ FAILED'}`);
    
  } catch (error) {
    testPhases.phase3.status = 'error';
    testPhases.phase3.results = { error: error.message };
    overallResults.summary.criticalIssues.push(`Phase 3 Error: ${error.message}`);
    console.log('❌ Phase 3 failed with error:', error.message);
  }
}

function analyzeResults() {
  console.log('\n' + '='.repeat(80));
  console.log('📊 ANALYZING OVERALL RESULTS');
  console.log('='.repeat(80));
  
  // Determine overall success
  const phase1Success = testPhases.phase1.status === 'passed';
  const phase2Success = testPhases.phase2.status === 'passed';
  const phase3Success = testPhases.phase3.status === 'passed';
  
  overallResults.overallSuccess = phase1Success && phase2Success && phase3Success;
  
  // Analyze specific issues
  if (overallResults.summary.successfulLogins < 12) {
    overallResults.summary.criticalIssues.push(`${12 - overallResults.summary.successfulLogins} users failed to login`);
  }
  
  if (overallResults.summary.successfulClockIns < 10) { // Allow some to already be clocked in
    overallResults.summary.criticalIssues.push('Clock-in functionality has issues');
  }
  
  if (overallResults.summary.visibilityCorrect < 12) {
    overallResults.summary.criticalIssues.push('Role-based visibility not working correctly');
  }
  
  if (!overallResults.summary.adminDashboardWorking) {
    overallResults.summary.criticalIssues.push('Admin dashboard has issues');
  }
  
  if (!overallResults.summary.performanceAcceptable) {
    overallResults.summary.warnings.push('Performance metrics below acceptable thresholds');
  }
}

function generateFinalReport() {
  console.log('\n' + '='.repeat(80));
  console.log('📋 COMPREHENSIVE HIERARCHY TESTING - FINAL REPORT');
  console.log('='.repeat(80));
  
  overallResults.endTime = new Date();
  overallResults.totalDuration = overallResults.endTime - overallResults.startTime;
  
  console.log(`\n📅 Test Duration: ${Math.round(overallResults.totalDuration / 1000)} seconds`);
  console.log(`👥 Total Users Tested: ${overallResults.summary.totalUsers}`);
  
  console.log('\n📊 Phase Results:');
  Object.entries(testPhases).forEach(([phaseKey, phase]) => {
    const status = phase.status === 'passed' ? '✅ PASSED' : 
                   phase.status === 'failed' ? '❌ FAILED' : 
                   phase.status === 'error' ? '⚠️  ERROR' : '⏳ PENDING';
    console.log(`  ${phase.name}: ${status}`);
  });
  
  console.log('\n🎯 Key Metrics:');
  console.log(`  Successful Logins: ${overallResults.summary.successfulLogins}/${overallResults.summary.totalUsers}`);
  console.log(`  Successful Clock-ins: ${overallResults.summary.successfulClockIns}/${overallResults.summary.totalUsers}`);
  console.log(`  Correct Visibility: ${overallResults.summary.visibilityCorrect}/${overallResults.summary.totalUsers}`);
  console.log(`  Admin Dashboard: ${overallResults.summary.adminDashboardWorking ? '✅ Working' : '❌ Issues'}`);
  console.log(`  Performance: ${overallResults.summary.performanceAcceptable ? '✅ Acceptable' : '❌ Poor'}`);
  
  if (overallResults.summary.criticalIssues.length > 0) {
    console.log('\n🚨 Critical Issues:');
    overallResults.summary.criticalIssues.forEach((issue, index) => {
      console.log(`  ${index + 1}. ${issue}`);
    });
  }
  
  if (overallResults.summary.warnings.length > 0) {
    console.log('\n⚠️  Warnings:');
    overallResults.summary.warnings.forEach((warning, index) => {
      console.log(`  ${index + 1}. ${warning}`);
    });
  }
  
  console.log(`\n🏆 Overall Result: ${overallResults.overallSuccess ? '✅ SYSTEM READY FOR PRODUCTION' : '❌ SYSTEM NEEDS FIXES'}`);
  
  if (overallResults.overallSuccess) {
    console.log('\n🎉 All tests passed! The expanded hierarchy is working correctly.');
    console.log('✅ All 12 users can clock in/out independently');
    console.log('✅ Role-based visibility is properly enforced');
    console.log('✅ Admin dashboard functions correctly');
    console.log('✅ Performance meets acceptable standards');
  } else {
    console.log('\n🔧 Some tests failed. Please review the issues above and fix before deployment.');
  }
  
  console.log('='.repeat(80));
  
  return overallResults;
}

async function runAllTestPhases() {
  console.log('🚀 STARTING COMPREHENSIVE HIERARCHY TESTING SUITE');
  console.log('Testing expanded 12-user hierarchy with full functionality verification\n');
  
  try {
    // Run all test phases
    await runPhase1();
    await new Promise(resolve => setTimeout(resolve, 2000)); // Brief pause between phases
    
    await runPhase2();
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    await runPhase3();
    
    // Analyze and report
    analyzeResults();
    return generateFinalReport();
    
  } catch (error) {
    console.log('❌ Test suite failed with critical error:', error.message);
    overallResults.summary.criticalIssues.push(`Test Suite Error: ${error.message}`);
    return generateFinalReport();
  }
}

// Check if server is running before starting tests
async function checkServerStatus() {
  try {
    console.log('🔍 Checking if server is running...');
    const response = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@test.com', password: 'test' })
    });
    
    // We expect this to fail, but not to crash
    if (response.status === 400 || response.status === 401) {
      console.log('✅ Server is running and responding');
      return true;
    } else {
      console.log('⚠️  Server responding but unexpected behavior');
      return true;
    }
  } catch (error) {
    console.log('❌ Server is not running or not accessible');
    console.log('Please start the backend server on localhost:5000');
    console.log('Run: cd backend && npm run dev');
    return false;
  }
}

// Main execution
async function main() {
  const serverRunning = await checkServerStatus();
  if (!serverRunning) {
    process.exit(1);
  }
  
  const results = await runAllTestPhases();
  
  // Exit with appropriate code
  process.exit(results.overallSuccess ? 0 : 1);
}

// Run if executed directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  runAllTestPhases,
  overallResults,
  testPhases
};
