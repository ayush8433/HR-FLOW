// Test login API
const http = require('http');

function testLogin() {
  console.log('🔑 Testing login API...\n');
  
  const loginData = JSON.stringify({
    email: 'admin@hrflow.com',
    password: 'admin123'
  });

  const options = {
    hostname: 'localhost',
    port: 5001,
    path: '/api/auth/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(loginData)
    },
    timeout: 5000
  };

  const req = http.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      console.log(`Login Response Status: ${res.statusCode}`);
      
      if (res.statusCode === 200) {
        try {
          const response = JSON.parse(data);
          console.log('✅ Login successful!');
          console.log(`User: ${response.user?.profile?.firstName} ${response.user?.profile?.lastName}`);
          console.log(`Role: ${response.user?.role}`);
          console.log(`Token: ${response.token ? 'Received' : 'Not received'}`);
          
          // Test the token with a protected endpoint
          if (response.token) {
            testProtectedEndpoint(response.token);
          }
        } catch (error) {
          console.log('❌ Failed to parse response:', error.message);
        }
      } else {
        console.log(`❌ Login failed: ${data}`);
      }
    });
  });

  req.on('error', (err) => {
    console.log(`❌ Request error: ${err.message}`);
  });

  req.on('timeout', () => {
    console.log('⏰ Login request timeout');
    req.destroy();
  });

  req.write(loginData);
  req.end();
}

function testProtectedEndpoint(token) {
  console.log('\n🔐 Testing protected endpoint with token...\n');
  
  const options = {
    hostname: 'localhost',
    port: 5001,
    path: '/api/employees/stats',
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`
    },
    timeout: 3000
  };

  const req = http.request(options, (res) => {
    let data = '';
    
    res.on('data', (chunk) => {
      data += chunk;
    });
    
    res.on('end', () => {
      console.log(`Protected Endpoint Status: ${res.statusCode}`);
      
      if (res.statusCode === 200) {
        console.log('✅ Protected endpoint accessible!');
        try {
          const response = JSON.parse(data);
          console.log(`Stats received: ${JSON.stringify(response).substring(0, 100)}...`);
        } catch (error) {
          console.log('Response data:', data.substring(0, 100));
        }
      } else {
        console.log(`❌ Protected endpoint failed: ${data}`);
      }
    });
  });

  req.on('error', (err) => {
    console.log(`❌ Request error: ${err.message}`);
  });

  req.on('timeout', () => {
    console.log('⏰ Protected request timeout');
    req.destroy();
  });

  req.end();
}

testLogin();
