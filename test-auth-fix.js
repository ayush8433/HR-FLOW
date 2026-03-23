const http = require('http');

// Test both APIs with dev-token
function testApi(path, description) {
  return new Promise((resolve) => {
    console.log(`\n=== Testing ${description} ===`);
    
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: 'GET',
      timeout: 5000,
      headers: {
        'Authorization': 'Bearer dev-token'
      }
    };

    const req = http.request(options, (res) => {
      console.log(`Status: ${res.statusCode}`);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          console.log(`Success! Found ${jsonData.employees?.length || jsonData.attendances?.length || 0} records`);
          console.log(`Total records: ${jsonData.total || jsonData.pagination?.total || 'N/A'}`);
          resolve(true);
        } catch (err) {
          console.log('Response data:', data.substring(0, 200) + '...');
          resolve(false);
        }
      });
    });

    req.on('error', (err) => {
      console.log(`Error: ${err.message}`);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('Request timeout');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

async function runTests() {
  console.log('Testing API endpoints with dev-token...');
  
  const employeesResult = await testApi('/api/employees', 'Employees API');
  const attendanceResult = await testApi('/api/attendance/admin', 'Attendance API');
  
  console.log('\n=== Summary ===');
  console.log(`Employees API: ${employeesResult ? '✅ Working' : '❌ Failed'}`);
  console.log(`Attendance API: ${attendanceResult ? '✅ Working' : '❌ Failed'}`);
  
  if (employeesResult && attendanceResult) {
    console.log('\n🎉 Both APIs are working correctly!');
    console.log('The frontend should now display data properly.');
    console.log('\nNext steps:');
    console.log('1. Open http://localhost:3000/public/fix-auth.html in your browser');
    console.log('2. Refresh the main application');
    console.log('3. Check both Employee List and Attendance Table views');
  } else {
    console.log('\n❌ Some APIs are still failing. Check the backend server.');
  }
}

runTests().catch(console.error);
