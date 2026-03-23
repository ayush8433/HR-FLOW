// Test authentication endpoint
const http = require('http');

function testAuth() {
  console.log('🔐 Testing authentication endpoint...\n');
  
  // First test without token
  const options1 = {
    hostname: 'localhost',
    port: 5001,
    path: '/api/auth/profile',
    method: 'GET',
    timeout: 3000
  };

  const req1 = http.request(options1, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      console.log(`❌ Without token: ${res.statusCode} - ${data.substring(0, 100)}...`);
    });
  });

  req1.on('error', (err) => {
    console.log(`❌ Request error: ${err.message}`);
  });

  req1.end();

  // Then test with a fake token
  const options2 = {
    hostname: 'localhost',
    port: 5001,
    path: '/api/auth/profile',
    method: 'GET',
    headers: {
      'Authorization': 'Bearer fake-token-for-testing'
    },
    timeout: 3000
  };

  const req2 = http.request(options2, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
      console.log(`🔒 With fake token: ${res.statusCode} - ${data.substring(0, 100)}...`);
    });
  });

  req2.on('error', (err) => {
    console.log(`❌ Request error: ${err.message}`);
  });

  req2.end();
}

testAuth();
