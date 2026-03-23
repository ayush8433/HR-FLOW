// Test script to verify dashboard API endpoints
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5001/api';

async function testDashboardAPIs() {
  try {
    console.log('=== Testing Dashboard API Endpoints ===');
    
    // Step 1: Login
    console.log('\n1. Testing login...');
    const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const token = loginResponse.data.token;
    console.log('✅ Login successful');
    console.log('Token:', token.substring(0, 50) + '...');
    
    const authHeaders = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    };
    
    // Step 2: Test all dashboard endpoints
    const endpoints = [
      { name: 'Employee Stats', url: '/employees/stats' },
      { name: 'Attendance Stats', url: '/attendance/stats' },
      { name: 'Leave Stats', url: '/leave/stats' },
      { name: 'Payroll Stats', url: '/payroll/stats' }
    ];
    
    console.log('\n2. Testing dashboard stats endpoints...');
    for (const endpoint of endpoints) {
      try {
        const response = await axios.get(`${API_BASE_URL}${endpoint.url}`, {
          headers: authHeaders
        });
        
        console.log(`✅ ${endpoint.name}:`, {
          status: response.status,
          dataKeys: Object.keys(response.data),
          statsKeys: response.data.stats ? Object.keys(response.data.stats) : 'No stats field'
        });
        
        // Show sample data
        if (response.data.stats) {
          console.log(`   Sample data:`, JSON.stringify(response.data.stats, null, 2));
        }
      } catch (error) {
        console.log(`❌ ${endpoint.name}:`, error.response?.data || error.message);
      }
    }
    
    // Step 3: Test user profile
    console.log('\n3. Testing user profile...');
    try {
      const profileResponse = await axios.get(`${API_BASE_URL}/auth/profile`, {
        headers: authHeaders
      });
      
      console.log('✅ User Profile:', {
        status: profileResponse.status,
        user: {
          id: profileResponse.data.user._id,
          email: profileResponse.data.user.email,
          role: profileResponse.data.user.role,
          name: `${profileResponse.data.user.profile.firstName} ${profileResponse.data.user.profile.lastName}`
        }
      });
    } catch (error) {
      console.log('❌ User Profile:', error.response?.data || error.message);
    }
    
    console.log('\n=== API Test Complete ===');
    
  } catch (error) {
    console.error('Test failed:', error.response?.data || error.message);
  }
}

// Run the test
testDashboardAPIs();
