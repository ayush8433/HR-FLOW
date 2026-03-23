const axios = require('axios');

// Test employee API endpoints
async function testEmployeeAPI() {
  try {
    const baseURL = 'http://localhost:5000/api';
    
    // Test with a sample employee ID
    const testEmployeeId = '507f1f77bcf86cd799439011'; // Sample MongoDB ObjectId
    
    console.log('Testing Employee API endpoints...\n');
    
    // Test 1: Get all employees
    console.log('1. Testing GET /employees...');
    try {
      const response = await axios.get(`${baseURL}/employees`, {
        headers: {
          'Authorization': 'Bearer test-token'
        }
      });
      console.log('✓ GET /employees - Success');
      console.log('Response structure:', JSON.stringify(Object.keys(response.data), null, 2));
      
      if (response.data.employees && response.data.employees.length > 0) {
        const firstEmployee = response.data.employees[0];
        console.log('First employee ID:', firstEmployee._id);
        console.log('First employee structure:', JSON.stringify(Object.keys(firstEmployee), null, 2));
      }
    } catch (error) {
      console.log('✗ GET /employees - Failed:', error.response?.data?.message || error.message);
    }
    
    console.log('\n');
    
    // Test 2: Get employee by ID
    console.log('2. Testing GET /employees/:id...');
    try {
      const response = await axios.get(`${baseURL}/employees/${testEmployeeId}`, {
        headers: {
          'Authorization': 'Bearer test-token'
        }
      });
      console.log('✓ GET /employees/:id - Success');
      console.log('Response structure:', JSON.stringify(Object.keys(response.data), null, 2));
    } catch (error) {
      console.log('✗ GET /employees/:id - Failed:', error.response?.data?.message || error.message);
      console.log('Status:', error.response?.status);
    }
    
    console.log('\n');
    
    // Test 3: Test employee attendance endpoint
    console.log('3. Testing GET /attendance/employee/:id...');
    try {
      const response = await axios.get(`${baseURL}/attendance/employee/${testEmployeeId}`, {
        headers: {
          'Authorization': 'Bearer test-token'
        },
        params: {
          month: new Date().getMonth() + 1,
          year: new Date().getFullYear()
        }
      });
      console.log('✓ GET /attendance/employee/:id - Success');
      console.log('Response structure:', JSON.stringify(Object.keys(response.data), null, 2));
    } catch (error) {
      console.log('✗ GET /attendance/employee/:id - Failed:', error.response?.data?.message || error.message);
      console.log('Status:', error.response?.status);
    }
    
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

testEmployeeAPI();
