/**
 * Test Calendar Search Functionality
 * This script tests the calendar search feature implementation
 */

const axios = require('axios');

// Configuration
const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:5000/api';
let authToken = '';

// Test data
const testCredentials = {
  email: 'admin@hrflow.com',
  password: 'admin123'
};

async function login() {
  try {
    console.log('🔐 Logging in as admin...');
    const response = await axios.post(`${API_BASE_URL}/auth/login`, testCredentials);
    authToken = response.data.token;
    console.log('✅ Login successful');
    return true;
  } catch (error) {
    console.error('❌ Login failed:', error.response?.data || error.message);
    return false;
  }
}

async function testCalendarSearch() {
  const headers = { Authorization: `Bearer ${authToken}` };
  
  console.log('\n📅 Testing Calendar Search Functionality');
  console.log('==========================================');

  // Test 1: Get monthly attendance without search
  console.log('\n🔍 Test 1: Get monthly attendance without search');
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/admin/monthly-attendance`, {
      headers,
      params: {
        year: 2026,
        month: 3
      }
    });
    
    const totalRecords = response.data.calendar?.length || 0;
    console.log(`✅ Retrieved ${totalRecords} attendance records without search filter`);
    
    if (totalRecords > 0) {
      console.log('📋 Sample records:');
      response.data.calendar.slice(0, 3).forEach((record, index) => {
        console.log(`  ${index + 1}. ${record.employee.name} (${record.employee.employeeId}) - ${record.date}`);
      });
    }
  } catch (error) {
    console.error('❌ Failed to get monthly attendance:', error.response?.data || error.message);
  }

  // Test 2: Search by employee name
  console.log('\n🔍 Test 2: Search by employee name');
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/admin/monthly-attendance`, {
      headers,
      params: {
        year: 2026,
        month: 3,
        search: 'john'
      }
    });
    
    const searchRecords = response.data.calendar?.length || 0;
    console.log(`✅ Retrieved ${searchRecords} records for search term "john"`);
    
    if (searchRecords > 0) {
      console.log('📋 Search results:');
      response.data.calendar.forEach((record, index) => {
        console.log(`  ${index + 1}. ${record.employee.name} (${record.employee.employeeId}) - ${record.date}`);
      });
    } else {
      console.log('ℹ️ No records found for search term "john"');
    }
  } catch (error) {
    console.error('❌ Failed to search by name:', error.response?.data || error.message);
  }

  // Test 3: Search by employee ID
  console.log('\n🔍 Test 3: Search by employee ID');
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/admin/monthly-attendance`, {
      headers,
      params: {
        year: 2026,
        month: 3,
        search: 'EMP001'
      }
    });
    
    const idSearchRecords = response.data.calendar?.length || 0;
    console.log(`✅ Retrieved ${idSearchRecords} records for search term "EMP001"`);
    
    if (idSearchRecords > 0) {
      console.log('📋 Search results:');
      response.data.calendar.forEach((record, index) => {
        console.log(`  ${index + 1}. ${record.employee.name} (${record.employee.employeeId}) - ${record.date}`);
      });
    } else {
      console.log('ℹ️ No records found for search term "EMP001"');
    }
  } catch (error) {
    console.error('❌ Failed to search by ID:', error.response?.data || error.message);
  }

  // Test 4: Combined department and search filter
  console.log('\n🔍 Test 4: Combined department and search filter');
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/admin/monthly-attendance`, {
      headers,
      params: {
        year: 2026,
        month: 3,
        department: 'IT',
        search: 'john'
      }
    });
    
    const combinedRecords = response.data.calendar?.length || 0;
    console.log(`✅ Retrieved ${combinedRecords} records for department "IT" and search "john"`);
    
    if (combinedRecords > 0) {
      console.log('📋 Combined filter results:');
      response.data.calendar.forEach((record, index) => {
        console.log(`  ${index + 1}. ${record.employee.name} (${record.employee.employeeId}) - Dept: ${record.employee.department} - ${record.date}`);
      });
    } else {
      console.log('ℹ️ No records found for combined filters');
    }
  } catch (error) {
    console.error('❌ Failed to test combined filters:', error.response?.data || error.message);
  }

  // Test 5: Case-insensitive search
  console.log('\n🔍 Test 5: Case-insensitive search');
  try {
    const response = await axios.get(`${API_BASE_URL}/attendance/admin/monthly-attendance`, {
      headers,
      params: {
        year: 2026,
        month: 3,
        search: 'JOHN'
      }
    });
    
    const caseInsensitiveRecords = response.data.calendar?.length || 0;
    console.log(`✅ Retrieved ${caseInsensitiveRecords} records for search term "JOHN" (uppercase)`);
    
    if (caseInsensitiveRecords > 0) {
      console.log('📋 Case-insensitive search results:');
      response.data.calendar.forEach((record, index) => {
        console.log(`  ${index + 1}. ${record.employee.name} (${record.employee.employeeId}) - ${record.date}`);
      });
    } else {
      console.log('ℹ️ No records found for uppercase search');
    }
  } catch (error) {
    console.error('❌ Failed to test case-insensitive search:', error.response?.data || error.message);
  }
}

async function runTests() {
  console.log('🚀 Starting Calendar Search Functionality Tests');
  console.log('===============================================');
  
  const loginSuccess = await login();
  if (!loginSuccess) {
    console.log('\n❌ Cannot proceed with tests due to login failure');
    process.exit(1);
  }

  await testCalendarSearch();
  
  console.log('\n✨ Calendar Search Tests Complete');
  console.log('================================');
}

// Run tests
runTests().catch(error => {
  console.error('💥 Test execution failed:', error.message);
  process.exit(1);
});
