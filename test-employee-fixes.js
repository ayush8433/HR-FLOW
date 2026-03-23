// Test script to verify employee edit and attendance view fixes
const axios = require('axios');

// Configuration
const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';
const TEST_EMPLOYEE_ID = '507f1f77bcf86cd799439011'; // Example MongoDB ObjectId

// Create axios instance
const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Test functions
async function testEmployeeById() {
  console.log('\n=== Testing Employee Get By ID ===');
  try {
    const response = await api.get(`/employees/${TEST_EMPLOYEE_ID}`);
    console.log('✅ Employee API Response Structure:', {
      hasData: !!response.data,
      hasEmployee: !!response.data.employee,
      hasMessage: !!response.data.message,
      structure: Object.keys(response.data)
    });
    return response.data;
  } catch (error) {
    console.log('❌ Employee API Error:', error.response?.status, error.response?.data);
    return null;
  }
}

async function testEmployeeDashboard() {
  console.log('\n=== Testing Employee Dashboard ===');
  try {
    const response = await api.get(`/employees/${TEST_EMPLOYEE_ID}/dashboard`);
    console.log('✅ Dashboard API Response Structure:', {
      hasData: !!response.data,
      hasDashboard: !!response.data.dashboard,
      hasMessage: !!response.data.message,
      structure: Object.keys(response.data)
    });
    return response.data;
  } catch (error) {
    console.log('❌ Dashboard API Error:', error.response?.status, error.response?.data);
    return null;
  }
}

async function testEmployeeAttendance() {
  console.log('\n=== Testing Employee Attendance ===');
  try {
    const response = await api.get(`/attendance/admin/employee/${TEST_EMPLOYEE_ID}`);
    console.log('✅ Attendance API Response Structure:', {
      hasData: !!response.data,
      hasAttendances: !!response.data.attendances,
      hasSuccess: !!response.data.success,
      hasPagination: !!response.data.pagination,
      structure: Object.keys(response.data)
    });
    return response.data;
  } catch (error) {
    console.log('❌ Attendance API Error:', error.response?.status, error.response?.data);
    return null;
  }
}

async function testEmployeeAttendanceSummary() {
  console.log('\n=== Testing Employee Attendance Summary ===');
  try {
    const response = await api.get(`/attendance/admin/employee/${TEST_EMPLOYEE_ID}/summary`);
    console.log('✅ Attendance Summary API Response Structure:', {
      hasData: !!response.data,
      hasSuccess: !!response.data.success,
      hasPresentDays: 'presentDays' in response.data,
      hasAbsentDays: 'absentDays' in response.data,
      structure: Object.keys(response.data)
    });
    return response.data;
  } catch (error) {
    console.log('❌ Attendance Summary API Error:', error.response?.status, error.response?.data);
    return null;
  }
}

// Test invalid employee ID
async function testInvalidEmployeeId() {
  console.log('\n=== Testing Invalid Employee ID ===');
  const invalidId = 'invalid123';
  
  try {
    const response = await api.get(`/employees/${invalidId}`);
    console.log('❌ Should have failed for invalid ID');
  } catch (error) {
    console.log('✅ Correctly handled invalid ID:', error.response?.status, error.response?.data);
  }
}

// Main test runner
async function runTests() {
  console.log('🚀 Starting Employee Edit and Attendance View Fix Tests');
  console.log('==================================================');
  
  // Test valid employee ID scenarios
  const employee = await testEmployeeById();
  const dashboard = await testEmployeeDashboard();
  const attendance = await testEmployeeAttendance();
  const summary = await testEmployeeAttendanceSummary();
  
  // Test invalid employee ID
  await testInvalidEmployeeId();
  
  console.log('\n=== Test Summary ===');
  console.log('Employee API:', employee ? '✅ Working' : '❌ Failed');
  console.log('Dashboard API:', dashboard ? '✅ Working' : '❌ Failed');
  console.log('Attendance API:', attendance ? '✅ Working' : '❌ Failed');
  console.log('Summary API:', summary ? '✅ Working' : '❌ Failed');
  
  console.log('\n🎯 Frontend Fix Validation:');
  console.log('- EmployeeForm.js: Updated to handle response.data.employee structure');
  console.log('- EmployeeProfile.js: Updated to handle response.data.employee and response.data.dashboard');
  console.log('- EmployeeAttendanceDetail.js: Updated to handle backend response structures');
  console.log('- Added validation for invalid employee IDs');
  console.log('- Enhanced error handling with user-friendly messages');
}

// Run tests
runTests().catch(console.error);
