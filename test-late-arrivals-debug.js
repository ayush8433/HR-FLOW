const http = require('http');

// Test late arrivals API with detailed debugging
function testLateArrivalsAPI() {
  return new Promise((resolve) => {
    console.log('\n=== Testing Late Arrivals API (Debug) ===');
    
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
      console.log(`Headers:`, res.headers);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          console.log('\n✅ API Response Structure Analysis:');
          console.log('Response keys:', Object.keys(jsonData));
          console.log('Has employeeAnalytics:', !!jsonData.employeeAnalytics);
          console.log('Has overallSummary:', !!jsonData.overallSummary);
          
          if (jsonData.employeeAnalytics) {
            console.log('EmployeeAnalytics length:', jsonData.employeeAnalytics.length);
            console.log('First employee structure:', jsonData.employeeAnalytics[0] ? Object.keys(jsonData.employeeAnalytics[0]) : 'N/A');
          }
          
          if (jsonData.overallSummary) {
            console.log('OverallSummary keys:', Object.keys(jsonData.overallSummary));
          }
          
          console.log('\n📊 Summary:');
          console.log(`👥 Employees with Late Arrivals: ${jsonData.employeeAnalytics?.length || 0}`);
          console.log(`📊 Total Late Arrivals: ${jsonData.overallSummary?.totalLateArrivals || 0}`);
          console.log(`⏰ Total Late Minutes: ${jsonData.overallSummary?.totalLateMinutes || 0}`);
          
          resolve({ success: true, data: jsonData });
        } catch (err) {
          console.log('❌ Failed to parse response:', err.message);
          console.log('Raw response data:', data.substring(0, 500) + '...');
          resolve({ success: false, error: err.message });
        }
      });
    });

    req.on('error', (err) => {
      console.log(`❌ Request Error: ${err.message}`);
      resolve({ success: false, error: err.message });
    });

    req.on('timeout', () => {
      console.log('❌ Request timeout');
      req.destroy();
      resolve({ success: false, error: 'timeout' });
    });

    req.end();
  });
}

async function runDebugTest() {
  console.log('Debugging Late Arrivals API...');
  
  const result = await testLateArrivalsAPI();
  
  if (result.success) {
    console.log('\n🎉 API is working correctly!');
    console.log('The issue might be in the frontend component data handling.');
    console.log('\nCheck browser console for debug output when navigating to Late Arrivals tab.');
  } else {
    console.log('\n❌ API is failing:', result.error);
    console.log('This explains why no data is showing in the frontend.');
  }
}

runDebugTest().catch(console.error);
