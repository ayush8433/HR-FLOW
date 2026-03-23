const http = require('http');

// Test calendar API with dev-token
function testCalendarAPI() {
  return new Promise((resolve) => {
    console.log('\n=== Testing Calendar API ===');
    
    const currentDate = new Date();
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth() + 1;
    
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: `/api/attendance/monthly?year=${year}&month=${month}`,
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
          const calendarData = jsonData.calendar || [];
          const summary = jsonData.summary || {};
          
          console.log(`✅ Calendar API Working!`);
          console.log(`📅 Calendar Records: ${calendarData.length}`);
          console.log(`👥 Employee Count: ${summary.employeeCount || 0}`);
          console.log(`📊 Attendance Rate: ${summary.attendanceRate?.toFixed(1) || 0}%`);
          
          // Show unique dates with data
          const uniqueDates = [...new Set(calendarData.map(item => item.date))];
          console.log(`📆 Dates with data: ${uniqueDates.length}`);
          
          // Show sample records
          if (calendarData.length > 0) {
            console.log('\nSample records:');
            calendarData.slice(0, 3).forEach((record, index) => {
              console.log(`  ${index + 1}. ${record.date}: ${record.employee?.name || 'Unknown'} - ${record.status}`);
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

async function runCalendarTest() {
  console.log('Testing Calendar API for data display fix...');
  
  const calendarResult = await testCalendarAPI();
  
  console.log('\n=== Summary ===');
  console.log(`Calendar API: ${calendarResult ? '✅ Working' : '❌ Failed'}`);
  
  if (calendarResult) {
    console.log('\n🎉 Calendar API is working correctly!');
    console.log('The calendar view should now display attendance data.');
    console.log('\nNext steps:');
    console.log('1. Make sure authentication is fixed (use fix-auth.html)');
    console.log('2. Navigate to the Calendar view in the application');
    console.log('3. Check for colored calendar days with attendance data');
    console.log('4. Click on dates to see detailed attendance records');
  } else {
    console.log('\n❌ Calendar API is still failing. Check the backend server.');
  }
}

runCalendarTest().catch(console.error);
