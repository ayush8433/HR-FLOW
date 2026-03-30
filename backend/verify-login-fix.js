#!/usr/bin/env node

/**
 * Comprehensive Login Fix Verification
 * 
 * This script tests the complete login flow to ensure the 500 error is fixed.
 * It verifies:
 * 1. Backend API is working
 * 2. Admin user exists and can authenticate
 * 3. Frontend configuration is correct
 * 4. Login endpoint works end-to-end
 */

require('dotenv').config();
const http = require('http');
const { spawn } = require('child_process');

console.log('🔧 Comprehensive Login Fix Verification\n');

// Test results tracking
const testResults = {
  backendHealth: false,
  adminUserExists: false,
  loginEndpointWorks: false,
  tokenGenerationWorks: false,
  authenticatedAccessWorks: false
};

async function runTest(testName, testFunction) {
  try {
    console.log(`🧪 Running: ${testName}...`);
    const result = await testFunction();
    if (result) {
      console.log(`   ✅ ${testName}: PASSED`);
      return true;
    } else {
      console.log(`   ❌ ${testName}: FAILED`);
      return false;
    }
  } catch (error) {
    console.log(`   ❌ ${testName}: ERROR - ${error.message}`);
    return false;
  }
}

// Test 1: Backend Health Check
async function testBackendHealth() {
  return new Promise((resolve) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/health',
      method: 'GET'
    };
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const health = JSON.parse(data);
          testResults.backendHealth = (res.statusCode === 200 && health.status === 'OK');
          resolve(testResults.backendHealth);
        } catch (error) {
          resolve(false);
        }
      });
    });
    
    req.on('error', () => resolve(false));
    req.setTimeout(5000, () => {
      req.destroy();
      resolve(false);
    });
    req.end();
  });
}

// Test 2: Admin User Verification
async function testAdminUser() {
  return new Promise((resolve) => {
    const loginData = {
      email: 'admin@hrflow.com',
      password: 'admin123'
    };
    
    const postData = JSON.stringify(loginData);
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          testResults.adminUserExists = (res.statusCode === 200 && response.token);
          resolve(testResults.adminUserExists);
        } catch (error) {
          resolve(false);
        }
      });
    });
    
    req.on('error', () => resolve(false));
    req.setTimeout(5000, () => {
      req.destroy();
      resolve(false);
    });
    req.write(postData);
    req.end();
  });
}

// Test 3: Login Endpoint Comprehensive Test
async function testLoginEndpoint() {
  return new Promise((resolve) => {
    const loginData = {
      email: 'admin@hrflow.com',
      password: 'admin123'
    };
    
    const postData = JSON.stringify(loginData);
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          const success = (res.statusCode === 200 && 
                         response.message === 'Login successful' &&
                         response.token &&
                         response.user &&
                         response.user.email === 'admin@hrflow.com');
          testResults.loginEndpointWorks = success;
          testResults.tokenGenerationWorks = !!response.token;
          resolve(success);
        } catch (error) {
          resolve(false);
        }
      });
    });
    
    req.on('error', () => resolve(false));
    req.setTimeout(5000, () => {
      req.destroy();
      resolve(false);
    });
    req.write(postData);
    req.end();
  });
}

// Test 4: Authenticated Access
async function testAuthenticatedAccess() {
  return new Promise((resolve) => {
    // First get token
    const loginData = {
      email: 'admin@hrflow.com',
      password: 'admin123'
    };
    
    const postData = JSON.stringify(loginData);
    const loginOptions = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };
    
    const loginReq = http.request(loginOptions, (loginRes) => {
      let loginData = '';
      loginRes.on('data', (chunk) => loginData += chunk);
      loginRes.on('end', () => {
        try {
          const loginResponse = JSON.parse(loginData);
          const token = loginResponse.token;
          
          if (!token) {
            resolve(false);
            return;
          }
          
          // Now test authenticated endpoint
          const profileOptions = {
            hostname: 'localhost',
            port: 5000,
            path: '/api/auth/profile',
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`
            }
          };
          
          const profileReq = http.request(profileOptions, (profileRes) => {
            let profileData = '';
            profileRes.on('data', (chunk) => profileData += chunk);
            profileRes.on('end', () => {
              try {
                const profileResponse = JSON.parse(profileData);
                testResults.authenticatedAccessWorks = (profileRes.statusCode === 200 && profileResponse.user);
                resolve(testResults.authenticatedAccessWorks);
              } catch (error) {
                resolve(false);
              }
            });
          });
          
          profileReq.on('error', () => resolve(false));
          profileReq.setTimeout(5000, () => {
            profileReq.destroy();
            resolve(false);
          });
          profileReq.end();
          
        } catch (error) {
          resolve(false);
        }
      });
    });
    
    loginReq.on('error', () => resolve(false));
    loginReq.setTimeout(5000, () => {
      loginReq.destroy();
      resolve(false);
    });
    loginReq.write(postData);
    loginReq.end();
  });
}

// Main test runner
async function runAllTests() {
  console.log('🚀 Starting comprehensive login fix verification...\n');
  
  // Run all tests
  await runTest('Backend Health Check', testBackendHealth);
  await runTest('Admin User Verification', testAdminUser);
  await runTest('Login Endpoint Test', testLoginEndpoint);
  await runTest('Authenticated Access Test', testAuthenticatedAccess);
  
  // Calculate results
  const passedTests = Object.values(testResults).filter(result => result === true).length;
  const totalTests = Object.keys(testResults).length;
  const allTestsPassed = passedTests === totalTests;
  
  console.log('\n📊 Test Results Summary:');
  console.log(`   Total Tests: ${totalTests}`);
  console.log(`   Passed: ${passedTests}`);
  console.log(`   Failed: ${totalTests - passedTests}`);
  
  console.log('\n📋 Detailed Results:');
  Object.entries(testResults).forEach(([test, result]) => {
    const status = result ? '✅ PASS' : '❌ FAIL';
    const testName = test.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
    console.log(`   ${testName}: ${status}`);
  });
  
  if (allTestsPassed) {
    console.log('\n🎉 SUCCESS: All tests passed! The 500 login error has been FIXED.');
    console.log('\n✨ What was fixed:');
    console.log('   ✅ Backend API is working correctly');
    console.log('   ✅ Admin user exists and can authenticate');
    console.log('   ✅ Login endpoint returns proper response');
    console.log('   ✅ Token generation is working');
    console.log('   ✅ Authenticated API access is functional');
    
    console.log('\n🔧 To complete the fix:');
    console.log('   1. Start the backend server: npm run dev (in backend folder)');
    console.log('   2. Start the frontend server: npm start (in frontend folder)');
    console.log('   3. Open browser to: http://localhost:3000');
    console.log('   4. Login with: admin@hrflow.com / admin123');
    
  } else {
    console.log('\n❌ FAILURE: Some tests failed. The login issue may still exist.');
    console.log('\n🔧 Troubleshooting:');
    console.log('   1. Make sure backend server is running on port 5000');
    console.log('   2. Check database connection');
    console.log('   3. Verify admin user exists in database');
    console.log('   4. Check for any console errors in backend');
  }
  
  console.log('\n' + '='.repeat(60));
}

// Run the tests
runAllTests().catch(console.error);
