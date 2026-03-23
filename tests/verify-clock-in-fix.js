// Test script to verify clock-in bug fix
// Tests multiple users to ensure no cross-user data leakage

const fetch = require('node-fetch');
const BASE_URL = 'http://localhost:5000/api';

// Test users for the fix
const testUsers = [
  { id: '4', email: 'developer1@hrflow.com', name: 'Developer 1' },
  { id: '8', email: 'sales.exec1@hrflow.com', name: 'Sales Executive 1' },
  { id: '11', email: 'marketing.spec1@hrflow.com', name: 'Marketing Specialist 1' }
];

async function testUserIsolation(user) {
  console.log(`\n🧪 Testing user isolation for ${user.name}...`);
  
  try {
    // Step 1: Login
    const loginResponse = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'admin123' })
    });
    
    if (!loginResponse.ok) {
      throw new Error(`Login failed: ${loginResponse.statusText}`);
    }
    
    const loginData = await loginResponse.json();
    const token = loginData.token;
    console.log(`✅ ${user.name} logged in successfully`);
    
    // Step 2: Check today's attendance
    const todayResponse = await fetch(`${BASE_URL}/attendance/today`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!todayResponse.ok) {
      throw new Error(`Today's attendance failed: ${todayResponse.statusText}`);
    }
    
    const todayData = await todayResponse.json();
    console.log(`📊 Today's attendance records: ${todayData.attendances?.length || 0}`);
    
    // Step 3: Verify records belong to current user
    if (todayData.attendances && todayData.attendances.length > 0) {
      const ownRecords = todayData.attendances.filter(att => 
        att.employee && att.employee.toString() === user.id
      );
      
      console.log(`📋 Records belonging to ${user.name}: ${ownRecords.length}`);
      console.log(`📋 Records belonging to other users: ${todayData.attendances.length - ownRecords.length}`);
      
      if (ownRecords.length === todayData.attendances.length) {
        console.log(`✅ ${user.name} only sees their own records - ISOLATION WORKING`);
        return true;
      } else {
        console.log(`❌ ${user.name} sees other users' records - ISOLATION BROKEN`);
        return false;
      }
    } else {
      console.log(`✅ ${user.name} has no attendance records (expected for new user)`);
      return true;
    }
    
  } catch (error) {
    console.log(`❌ Error testing ${user.name}:`, error.message);
    return false;
  }
}

async function testClockInAfterFix(user) {
  console.log(`\n⏰ Testing clock-in for ${user.name} after fix...`);
  
  try {
    // Login first
    const loginResponse = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: user.email, password: 'admin123' })
    });
    
    if (!loginResponse.ok) {
      throw new Error(`Login failed: ${loginResponse.statusText}`);
    }
    
    const loginData = await loginResponse.json();
    const token = loginData.token;
    
    // Check current status
    const todayResponse = await fetch(`${BASE_URL}/attendance/today`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    const todayData = await todayResponse.json();
    const existingRecord = todayData.attendances?.find(att => 
      att.employee && att.employee.toString() === user.id
    );
    
    if (existingRecord && existingRecord.clockIn) {
      console.log(`ℹ️  ${user.name} already has attendance record - should not be able to clock in again`);
      
      // Try to clock in (should fail)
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
            address: 'Test Location'
          }
        })
      });
      
      if (clockInResponse.status === 400) {
        console.log(`✅ ${user.name} correctly prevented from duplicate clock-in`);
        return true;
      } else {
        console.log(`❌ ${user.name} was allowed to clock-in again - BUG!`);
        return false;
      }
    } else {
      console.log(`✅ ${user.name} has no existing record - should be able to clock in`);
      
      // Try to clock in (should succeed)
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
            address: 'Test Location'
          }
        })
      });
      
      if (clockInResponse.ok) {
        console.log(`✅ ${user.name} successfully clocked in`);
        return true;
      } else {
        const errorData = await clockInResponse.json();
        console.log(`❌ ${user.name} failed to clock in:`, errorData.message);
        return false;
      }
    }
    
  } catch (error) {
    console.log(`❌ Error in clock-in test for ${user.name}:`, error.message);
    return false;
  }
}

async function runIsolationTests() {
  console.log('🚀 Starting User Isolation Tests...\n');
  
  const results = [];
  
  // Test 1: User isolation
  for (const user of testUsers) {
    const isolationResult = await testUserIsolation(user);
    results.push({ user: user.name, test: 'isolation', result: isolationResult });
  }
  
  // Test 2: Clock-in functionality after fix
  for (const user of testUsers) {
    const clockInResult = await testClockInAfterFix(user);
    results.push({ user: user.name, test: 'clock-in', result: clockInResult });
  }
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('📊 USER ISOLATION TEST RESULTS');
  console.log('='.repeat(60));
  
  const isolationPassed = results.filter(r => r.test === 'isolation' && r.result).length;
  const clockInPassed = results.filter(r => r.test === 'clock-in' && r.result).length;
  
  console.log(`User Isolation Tests: ${isolationPassed}/${testUsers.length} passed`);
  console.log(`Clock-in Tests: ${clockInPassed}/${testUsers.length} passed`);
  
  const overallSuccess = isolationPassed === testUsers.length && clockInPassed === testUsers.length;
  
  console.log(`\n🎯 Overall Result: ${overallSuccess ? '✅ FIX SUCCESSFUL' : '❌ FIX FAILED'}`);
  
  if (overallSuccess) {
    console.log('\n🎉 All tests passed! The clock-in bug has been fixed.');
    console.log('✅ Users only see their own attendance records');
    console.log('✅ New users can clock in without "already clocked in" error');
    console.log('✅ Existing users still prevented from duplicate clock-ins');
  } else {
    console.log('\n🔧 Some tests failed. Further investigation needed.');
    results.filter(r => !r.result).forEach(failure => {
      console.log(`❌ ${failure.user} ${failure.test}: FAILED`);
    });
  }
  
  console.log('='.repeat(60));
  
  return overallSuccess;
}

// Run tests if this file is executed directly
if (require.main === module) {
  runIsolationTests().catch(console.error);
}

module.exports = {
  runIsolationTests,
  testUsers
};
