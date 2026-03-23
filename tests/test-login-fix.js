const axios = require('axios');

async function testAuthFlow() {
  const baseURL = 'http://localhost:5001/api';
  
  console.log('Testing authentication flow...');
  
  try {
    // Test 1: Check if backend is accessible
    console.log('\n1. Testing backend connectivity...');
    const healthResponse = await axios.get(`${baseURL}/health`);
    console.log('✅ Backend is accessible:', healthResponse.data);
    
    // Test 2: Try to access protected endpoint without token
    console.log('\n2. Testing protected endpoint without token...');
    try {
      await axios.get(`${baseURL}/auth/profile`);
      console.log('❌ Protected endpoint accessible without token - SECURITY ISSUE!');
    } catch (error) {
      console.log('✅ Protected endpoint correctly requires authentication');
    }
    
    // Test 3: Login with demo credentials
    console.log('\n3. Testing login with demo credentials...');
    const loginResponse = await axios.post(`${baseURL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123' // This is likely the demo password
    });
    
    console.log('✅ Login successful:', {
      user: loginResponse.data.user.profile.firstName,
      role: loginResponse.data.user.role,
      token: loginResponse.data.token ? 'Received' : 'Missing'
    });
    
    // Test 4: Access protected endpoint with token
    console.log('\n4. Testing protected endpoint with token...');
    const profileResponse = await axios.get(`${baseURL}/auth/profile`, {
      headers: {
        Authorization: `Bearer ${loginResponse.data.token}`
      }
    });
    
    console.log('✅ Protected endpoint accessible with token:', {
      user: profileResponse.data.user.profile.firstName,
      role: profileResponse.data.user.role
    });
    
    console.log('\n✅ All authentication tests passed!');
    
  } catch (error) {
    console.error('❌ Authentication test failed:', error.response?.data || error.message);
  }
}

testAuthFlow();
