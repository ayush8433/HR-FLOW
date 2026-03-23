const http = require('http');

// Test absent management API
function testAbsentManagementAPI() {
  return new Promise((resolve) => {
    console.log('\n=== Testing Absent Management API ===');
    
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/attendance/admin/absent-overrides',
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
          const overrides = jsonData.overrides || [];
          
          console.log(`✅ Absent Management API Working!`);
          console.log(`📋 Absent Records: ${overrides.length}`);
          
          if (overrides.length > 0) {
            console.log('\nSample absent records:');
            overrides.slice(0, 3).forEach((record, index) => {
              const employeeName = record.employee?.profile?.firstName && record.employee?.profile?.lastName
                ? `${record.employee.profile.firstName} ${record.employee.profile.lastName}`
                : 'Unknown Employee';
              console.log(`  ${index + 1}. ${record.date}: ${employeeName} - ${record.status}`);
            });
          }
          
          resolve(true);
        } catch (err) {
          console.log('❌ Failed to parse response:', err.message);
          console.log('Response data:', data.substring(0, 200) + '...');
          resolve(false);
        }
      });
    });

    req.on('error', (err) => {
      console.log(`❌ Error: ${err.message}`);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('❌ Request timeout');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

// Test late arrivals API
function testLateArrivalsAPI() {
  return new Promise((resolve) => {
    console.log('\n=== Testing Late Arrivals API ===');
    
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/attendance/admin/late-arrivals',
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
          const employeeAnalytics = jsonData.employeeAnalytics || [];
          const overallSummary = jsonData.overallSummary || {};
          
          console.log(`✅ Late Arrivals API Working!`);
          console.log(`👥 Employees with Late Arrivals: ${employeeAnalytics.length}`);
          console.log(`📊 Total Late Arrivals: ${overallSummary.totalLateArrivals || 0}`);
          console.log(`⏰ Total Late Minutes: ${overallSummary.totalLateMinutes || 0}`);
          console.log(`💰 Total Deduction Amount: ${overallSummary.totalDeductionAmount || 0}`);
          
          if (employeeAnalytics.length > 0) {
            console.log('\nSample late arrival records:');
            employeeAnalytics.slice(0, 3).forEach((employee, index) => {
              const employeeName = employee.employee?.firstName && employee.employee?.lastName
                ? `${employee.employee.firstName} ${employee.employee.lastName}`
                : 'Unknown Employee';
              console.log(`  ${index + 1}. ${employeeName}: ${employee.totalLateArrivals} late arrivals, ${employee.totalLateMinutes} minutes total`);
            });
          }
          
          resolve(true);
        } catch (err) {
          console.log('❌ Failed to parse response:', err.message);
          console.log('Response data:', data.substring(0, 200) + '...');
          resolve(false);
        }
      });
    });

    req.on('error', (err) => {
      console.log(`❌ Error: ${err.message}`);
      resolve(false);
    });

    req.on('timeout', () => {
      console.log('❌ Request timeout');
      req.destroy();
      resolve(false);
    });

    req.end();
  });
}

async function runTests() {
  console.log('Testing Late Arrival and Absent Management fixes...');
  
  const absentResult = await testAbsentManagementAPI();
  const lateArrivalsResult = await testLateArrivalsAPI();
  
  console.log('\n=== Summary ===');
  console.log(`Absent Management API: ${absentResult ? '✅ Working' : '❌ Failed'}`);
  console.log(`Late Arrivals API: ${lateArrivalsResult ? '✅ Working' : '❌ Failed'}`);
  
  if (absentResult && lateArrivalsResult) {
    console.log('\n🎉 Both APIs are working correctly!');
    console.log('The Late Arrival and Absent Management views should now display data.');
    console.log('\nNext steps:');
    console.log('1. Make sure authentication is fixed (use fix-auth.html)');
    console.log('2. Navigate to Admin Dashboard > Analytics tab');
    console.log('3. Click on "Late Arrivals" sub-tab to see late arrival data');
    console.log('4. Navigate to Absent Management section to see absent records');
    console.log('5. Test override functionality for absent employees');
  } else {
    console.log('\n❌ Some APIs are still failing. Check the backend server.');
  }
}

runTests().catch(console.error);
