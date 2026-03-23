// Simple API test without dependencies
const http = require('http');

function testAPIs() {
  console.log('🧪 Testing API endpoints without authentication...\n');
  
  const endpoints = [
    { name: 'Health Check', path: '/api/health' },
    { name: 'Employee Stats', path: '/api/employees/stats' },
    { name: 'Attendance Stats', path: '/api/attendance/stats' },
    { name: 'Leave Stats', path: '/api/leave/stats' },
    { name: 'Payroll Stats', path: '/api/payroll/stats' },
    { name: 'Today Attendance', path: '/api/attendance/today' }
  ];

  endpoints.forEach(endpoint => {
    const options = {
      hostname: 'localhost',
      port: 5001,
      path: endpoint.path,
      method: 'GET',
      timeout: 3000
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode === 401) {
          console.log(`🔒 ${endpoint.name}: ${res.statusCode} - Protected (Expected)`);
        } else if (res.statusCode === 200) {
          console.log(`✅ ${endpoint.name}: ${res.statusCode} - Working`);
        } else {
          console.log(`⚠️  ${endpoint.name}: ${res.statusCode} - Unexpected`);
        }
      });
    });

    req.on('error', (err) => {
      console.log(`❌ ${endpoint.name}: Connection error - ${err.message}`);
    });

    req.on('timeout', () => {
      console.log(`⏰ ${endpoint.name}: Request timeout`);
      req.destroy();
    });

    req.end();
  });
}

testAPIs();
