// Test script to verify employee update 500 error fix
const axios = require('axios');

// Configuration
const BASE_URL = 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json'
    // No Authorization header - should trigger development bypass
  }
});

// Test functions
async function testHealthCheck() {
  console.log('\n=== Testing Health Check ===');
  try {
    const response = await api.get('/health');
    console.log('✅ Health check passed');
    console.log('Database status:', response.data.database.status);
    return true;
  } catch (error) {
    console.log('❌ Health check failed:', error.message);
    return false;
  }
}

async function testEmployeeCreation() {
  console.log('\n=== Testing Employee Creation ===');
  try {
    const timestamp = Date.now();
    const testEmployee = {
      email: `test.update.${timestamp}@example.com`,
      password: 'password123',
      role: 'employee',
      profile: {
        firstName: 'Test',
        lastName: 'Update',
        phone: '123-456-7890',
        gender: 'male',
        address: '123 Test Street',
        emergencyContact: {
          name: 'Emergency Contact',
          relationship: 'Spouse',
          phone: '098-765-4321'
        }
      },
      employment: {
        employeeId: `TEST${timestamp}`,
        department: 'IT',
        position: 'Developer',
        hireDate: '2023-01-01',
        employmentType: 'full-time',
        salary: 75000,
        shiftAssignment: 'day',
        shiftEligibility: ['day']
      },
      status: 'active'
    };

    const response = await api.post('/employees', testEmployee);
    console.log('✅ Employee created successfully');
    console.log('Employee ID:', response.data.employee._id);
    return response.data.employee._id;
  } catch (error) {
    console.log('❌ Employee creation failed:', error.response?.status, error.response?.data);
    return null;
  }
}

async function testEmployeeUpdate(employeeId) {
  console.log('\n=== Testing Employee Update (Main Issue) ===');
  
  const timestamp = Date.now();
  const updateData = {
    email: `test.update.${timestamp}@example.com`, // Use unique email
    role: 'employee',
    profile: {
      firstName: 'Updated',
      lastName: 'Employee',
      phone: '123-456-7890',
      gender: 'male',
      address: '123 Updated Street',
      emergencyContact: {
        name: 'Updated Emergency Contact',
        relationship: 'Spouse',
        phone: '098-765-4321'
      }
    },
    employment: {
      employeeId: `TEST${timestamp}`, // Use unique employee ID
      department: 'IT',
      position: 'Senior Developer',
      hireDate: '2023-01-01',
      employmentType: 'full-time',
      salary: 85000,
      shiftAssignment: 'day',
      shiftEligibility: ['day']
    },
    status: 'active'
  };

  try {
    console.log('Sending PUT request to:', `/employees/${employeeId}`);
    console.log('Update data:', JSON.stringify(updateData, null, 2));
    
    const response = await api.put(`/employees/${employeeId}`, updateData);
    console.log('✅ Employee updated successfully');
    console.log('Updated name:', `${response.data.employee.profile.firstName} ${response.data.employee.profile.lastName}`);
    console.log('Updated position:', response.data.employee.employment.position);
    console.log('Updated salary:', response.data.employee.employment.salary);
    return true;
  } catch (error) {
    console.log('❌ Employee update failed');
    console.log('Status:', error.response?.status);
    console.log('Error details:', error.response?.data);
    
    if (error.response?.status === 500) {
      console.log('🔍 500 Error Details:');
      console.log('- Message:', error.response.data.message);
      if (error.response.data.error) {
        console.log('- Development error:', error.response.data.error);
      }
    }
    
    return false;
  }
}

async function testEmployeeRetrieval(employeeId) {
  console.log('\n=== Testing Employee Retrieval ===');
  try {
    const response = await api.get(`/employees/${employeeId}`);
    console.log('✅ Employee retrieved successfully');
    console.log('Response structure:', {
      hasMessage: !!response.data.message,
      hasEmployee: !!response.data.employee,
      employeeName: response.data.employee ? 
        `${response.data.employee.profile.firstName} ${response.data.employee.profile.lastName}` : 'N/A'
    });
    return response.data;
  } catch (error) {
    console.log('❌ Employee retrieval failed:', error.response?.status, error.response?.data);
    return null;
  }
}

async function cleanup(employeeId) {
  console.log('\n=== Cleaning Up Test Employee ===');
  try {
    await api.delete(`/employees/${employeeId}`);
    console.log('✅ Test employee cleaned up');
  } catch (error) {
    console.log('❌ Cleanup failed:', error.response?.status, error.response?.data);
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Testing Employee Update 500 Error Fix');
  console.log('========================================');
  
  let employeeId = null;
  
  try {
    // Test health check first
    const healthOk = await testHealthCheck();
    if (!healthOk) {
      console.log('❌ Cannot proceed - health check failed');
      return;
    }

    // Test creation
    employeeId = await testEmployeeCreation();
    
    if (!employeeId) {
      console.log('❌ Cannot proceed with update tests - creation failed');
      return;
    }

    // Test retrieval before update
    await testEmployeeRetrieval(employeeId);

    // Test update (this was the main issue)
    const updateSuccess = await testEmployeeUpdate(employeeId);
    
    if (updateSuccess) {
      // Test retrieval after update
      await testEmployeeRetrieval(employeeId);
      console.log('\n🎉 EMPLOYEE UPDATE 500 ERROR IS FIXED!');
    } else {
      console.log('\n❌ Employee update still has issues');
    }

  } finally {
    // Cleanup
    if (employeeId) {
      await cleanup(employeeId);
    }
  }
  
  console.log('\n🎯 Summary of Fixes Applied:');
  console.log('1. ✅ Enhanced error handling in checkEmployeeAccess middleware');
  console.log('2. ✅ Fixed demo user ObjectId format');
  console.log('3. ✅ Added try-catch blocks to prevent unhandled errors');
  console.log('4. ✅ Improved permission checking with better field selection');
  console.log('5. ✅ Added validation for employee ID parameter');
}

// Run tests
runTests().catch(console.error);
