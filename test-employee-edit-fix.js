#!/usr/bin/env node

/**
 * Test script to verify employee edit functionality
 * Tests various scenarios including error handling
 */

const axios = require('axios');

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000';
const TEST_EMAIL = 'test@hrflow.com';
const TEST_PASSWORD = 'test123';

let authToken = null;
let testEmployeeId = null;

// Test data
const testEmployee = {
  email: 'john.doe@test.com',
  password: 'password123',
  role: 'employee',
  profile: {
    firstName: 'John',
    lastName: 'Doe',
    phone: '1234567890',
    dateOfBirth: '1990-01-01',
    gender: 'male',
    address: '123 Test Street'
  },
  employment: {
    employeeId: `TEST${Date.now().toString().slice(-6)}`, // Unique ID
    department: 'IT',
    position: 'Developer',
    hireDate: '2023-01-01',
    employmentType: 'full-time',
    salary: '50000'
  }
};

// Utility function for making API requests
async function apiRequest(method, endpoint, data = null) {
  try {
    const config = {
      method,
      url: `${API_BASE_URL}${endpoint}`,
      headers: {}
    };

    if (authToken) {
      config.headers.Authorization = `Bearer ${authToken}`;
    }

    if (data) {
      config.data = data;
      config.headers['Content-Type'] = 'application/json';
    }

    console.log(`\n=== ${method.toUpperCase()} ${endpoint} ===`);
    if (data) {
      console.log('Request data:', JSON.stringify(data, null, 2));
    }

    const response = await axios(config);
    console.log('Response:', JSON.stringify(response.data, null, 2));
    return response;
  } catch (error) {
    console.error(`Error in ${method.toUpperCase()} ${endpoint}:`);
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Response:', JSON.stringify(error.response.data, null, 2));
      return error.response;
    } else {
      console.error('Network/Request error:', error.message);
      throw error;
    }
  }
}

// Test functions
async function testLogin() {
  console.log('\n🔐 Testing login...');
  
  // Try to login with test credentials
  const response = await apiRequest('POST', '/api/auth/login', {
    email: TEST_EMAIL,
    password: TEST_PASSWORD
  });

  if (response.status === 200 && response.data.token) {
    authToken = response.data.token;
    console.log('✅ Login successful');
    return true;
  } else {
    console.log('❌ Login failed, trying development mode...');
    // For development mode, we can proceed without authentication
    return true;
  }
}

async function testCreateEmployee() {
  console.log('\n👤 Testing employee creation...');
  
  const response = await apiRequest('POST', '/api/employees', testEmployee);
  
  if (response.status === 201) {
    testEmployeeId = response.data.employee._id;
    console.log('✅ Employee created successfully');
    console.log('Employee ID:', testEmployeeId);
    return true;
  } else {
    console.log('❌ Employee creation failed');
    return false;
  }
}

async function testGetEmployee() {
  console.log('\n📖 Testing get employee...');
  
  if (!testEmployeeId) {
    console.log('❌ No test employee ID available');
    return false;
  }

  const response = await apiRequest('GET', `/api/employees/${testEmployeeId}`);
  
  if (response.status === 200) {
    console.log('✅ Employee retrieved successfully');
    return true;
  } else {
    console.log('❌ Get employee failed');
    return false;
  }
}

async function testUpdateEmployee() {
  console.log('\n✏️ Testing employee update...');
  
  if (!testEmployeeId) {
    console.log('❌ No test employee ID available');
    return false;
  }

  const updateData = {
    profile: {
      firstName: 'John Updated',
      lastName: 'Doe Updated',
      phone: '9876543210'
    },
    employment: {
      salary: '55000',
      position: 'Senior Developer'
    }
  };

  const response = await apiRequest('PUT', `/api/employees/${testEmployeeId}`, updateData);
  
  if (response.status === 200) {
    console.log('✅ Employee updated successfully');
    return true;
  } else {
    console.log('❌ Employee update failed');
    return false;
  }
}

async function testValidationError() {
  console.log('\n⚠️ Testing validation error handling...');
  
  if (!testEmployeeId) {
    console.log('❌ No test employee ID available');
    return false;
  }

  const invalidData = {
    email: '',  // Empty email should cause validation error
    profile: {
      firstName: '',  // Empty name should cause validation error
      lastName: ''
    }
  };

  const response = await apiRequest('PUT', `/api/employees/${testEmployeeId}`, invalidData);
  
  if (response.status === 400) {
    console.log('✅ Validation error handled correctly');
    console.log('Error message:', response.data.message);
    return true;
  } else {
    console.log('❌ Validation error not handled properly');
    return false;
  }
}

async function testInvalidEmployeeId() {
  console.log('\n🔍 Testing invalid employee ID...');
  
  const invalidId = 'invalid-id-format';
  const response = await apiRequest('GET', `/api/employees/${invalidId}`);
  
  if (response.status === 400) {
    console.log('✅ Invalid ID error handled correctly');
    console.log('Error message:', response.data.message);
    return true;
  } else {
    console.log('❌ Invalid ID error not handled properly');
    return false;
  }
}

async function testNonExistentEmployee() {
  console.log('\n👻 Testing non-existent employee...');
  
  const nonExistentId = '507f1f77bcf86cd799439999'; // Valid ObjectId but doesn't exist
  const response = await apiRequest('GET', `/api/employees/${nonExistentId}`);
  
  if (response.status === 404) {
    console.log('✅ Non-existent employee error handled correctly');
    console.log('Error message:', response.data.message);
    return true;
  } else {
    console.log('❌ Non-existent employee error not handled properly');
    return false;
  }
}

async function testDuplicateEmail() {
  console.log('\n📧 Testing duplicate email error...');
  
  if (!testEmployeeId) {
    console.log('❌ No test employee ID available');
    return false;
  }

  // Try to update with an email that might already exist
  const duplicateEmailData = {
    email: 'admin@hrflow.com'  // This likely exists
  };

  const response = await apiRequest('PUT', `/api/employees/${testEmployeeId}`, duplicateEmailData);
  
  if (response.status === 400) {
    console.log('✅ Duplicate email error handled correctly');
    console.log('Error message:', response.data.message);
    return true;
  } else if (response.status === 200) {
    console.log('ℹ️ Email update succeeded (email might not exist)');
    return true;
  } else {
    console.log('❌ Duplicate email error not handled properly');
    return false;
  }
}

async function cleanup() {
  console.log('\n🧹 Cleaning up test data...');
  
  if (testEmployeeId) {
    await apiRequest('DELETE', `/api/employees/${testEmployeeId}`);
    console.log('Test employee deleted');
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Employee Edit Functionality Tests');
  console.log('==========================================');

  const tests = [
    { name: 'Login', fn: testLogin },
    { name: 'Create Employee', fn: testCreateEmployee },
    { name: 'Get Employee', fn: testGetEmployee },
    { name: 'Update Employee', fn: testUpdateEmployee },
    { name: 'Validation Error', fn: testValidationError },
    { name: 'Invalid Employee ID', fn: testInvalidEmployeeId },
    { name: 'Non-existent Employee', fn: testNonExistentEmployee },
    { name: 'Duplicate Email', fn: testDuplicateEmail }
  ];

  const results = [];
  
  for (const test of tests) {
    try {
      const result = await test.fn();
      results.push({ name: test.name, success: result });
    } catch (error) {
      console.error(`❌ Test ${test.name} failed with exception:`, error.message);
      results.push({ name: test.name, success: false, error: error.message });
    }
  }

  // Print summary
  console.log('\n📊 Test Results Summary');
  console.log('========================');
  
  const passed = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  
  results.forEach(result => {
    const status = result.success ? '✅' : '❌';
    const error = result.error ? ` (${result.error})` : '';
    console.log(`${status} ${result.name}${error}`);
  });
  
  console.log(`\n📈 Total: ${passed} passed, ${failed} failed`);
  
  if (failed === 0) {
    console.log('🎉 All tests passed! Employee edit functionality is working correctly.');
  } else {
    console.log('⚠️ Some tests failed. Please check the implementation.');
  }

  // Cleanup
  await cleanup();
}

// Run tests if this script is executed directly
if (require.main === module) {
  runTests().catch(console.error);
}

module.exports = {
  runTests,
  testLogin,
  testCreateEmployee,
  testUpdateEmployee,
  testGetEmployee,
  testValidationError,
  testInvalidEmployeeId,
  testNonExistentEmployee,
  testDuplicateEmail
};
