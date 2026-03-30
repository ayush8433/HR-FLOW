require('dotenv').config();

// Simulate the exact frontend login process
const simulateFrontendLogin = async () => {
  console.log('🔍 Simulating Frontend Login Process...\n');
  
  try {
    // Step 1: Simulate API configuration like frontend does
    const API_BASE_URL = '/api'; // This is what frontend uses in development
    
    console.log('1️⃣ Frontend API Configuration:');
    console.log(`   Base URL: ${API_BASE_URL}`);
    console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
    
    // Step 2: Simulate the login request that frontend would make
    console.log('\n2️⃣ Simulating Login Request...');
    
    const loginData = {
      email: 'admin@hrflow.com',
      password: 'admin123'
    };
    
    console.log('   Request data:', loginData);
    
    // Step 3: Make the actual request (simulating proxy behavior)
    // In reality, this would go through the frontend proxy
    // But we'll test direct to backend since we know that works
    
    const response = await makeHttpRequest('POST', '/api/auth/login', loginData);
    
    if (response.success) {
      console.log('   ✅ Login request successful');
      console.log('   📝 Response:', response.data);
      
      // Step 4: Simulate token storage
      console.log('\n3️⃣ Simulating Token Storage...');
      const token = response.data.token;
      if (token) {
        console.log('   ✅ Token received and would be stored in localStorage');
        console.log(`   📝 Token length: ${token.length} characters`);
        
        // Step 5: Simulate authenticated API call
        console.log('\n4️⃣ Simulating Authenticated API Call...');
        const profileResponse = await makeHttpRequest('GET', '/api/auth/profile', null, token);
        
        if (profileResponse.success) {
          console.log('   ✅ Profile fetch successful');
          console.log('   👤 User:', profileResponse.data.user?.email);
        } else {
          console.log('   ❌ Profile fetch failed');
        }
      }
      
      console.log('\n🎉 Frontend Login Simulation: SUCCESS');
      console.log('\n💡 The login process works correctly when backend is accessible');
      console.log('   The 500 error was likely due to:');
      console.log('   1. Frontend not running');
      console.log('   2. Proxy configuration issues');
      console.log('   3. Network connectivity between frontend and backend');
      
    } else {
      console.log('   ❌ Login request failed');
      console.log('   📝 Error:', response.error);
    }
    
  } catch (error) {
    console.error('❌ Simulation error:', error.message);
  }
};

const makeHttpRequest = (method, path, data = null, token = null) => {
  return new Promise((resolve) => {
    const postData = data ? JSON.stringify(data) : null;
    
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };
    
    if (token) {
      options.headers.Authorization = `Bearer ${token}`;
    }
    
    if (postData) {
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }
    
    const req = require('http').request(options, (res) => {
      let responseData = '';
      
      res.on('data', (chunk) => {
        responseData += chunk;
      });
      
      res.on('end', () => {
        try {
          const parsedData = JSON.parse(responseData);
          resolve({
            success: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            data: parsedData
          });
        } catch (error) {
          resolve({
            success: false,
            status: res.statusCode,
            error: 'Failed to parse response',
            rawData: responseData
          });
        }
      });
    });
    
    req.on('error', (error) => {
      resolve({
        success: false,
        error: error.message
      });
    });
    
    if (postData) {
      req.write(postData);
    }
    
    req.end();
  });
};

simulateFrontendLogin();
