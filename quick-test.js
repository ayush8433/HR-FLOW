// Quick test to verify pending approvals functionality
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function quickTest() {
  try {
    console.log('🚀 QUICK PENDING APPROVALS TEST\n');
    
    // Test 1: Verify backend is working
    console.log('📋 Step 1: Test backend API');
    const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const adminToken = adminLogin.data.token;
    const pendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });
    
    console.log(`✅ Backend working - Found ${pendingResponse.data.leaves.length} pending requests`);
    
    // Test 2: Create a simple HTML test page
    console.log('\n📋 Step 2: Creating test page');
    const testHTML = `
<!DOCTYPE html>
<html>
<head>
    <title>Pending Approvals Test</title>
    <script src="https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js"></script>
</head>
<body>
    <h1>Pending Approvals Debug Test</h1>
    <div id="status">Loading...</div>
    <div id="requests"></div>
    
    <script>
        const API_BASE = 'http://localhost:5000/api';
        let adminToken = '';
        
        async function login() {
            try {
                const response = await axios.post(\`\${API_BASE}/auth/login\`, {
                    email: 'admin@hrflow.com',
                    password: 'admin123'
                });
                adminToken = response.data.token;
                document.getElementById('status').innerHTML = '✅ Logged in as admin';
                await fetchPending();
            } catch (error) {
                document.getElementById('status').innerHTML = '❌ Login failed: ' + error.message;
            }
        }
        
        async function fetchPending() {
            try {
                const response = await axios.get(\`\${API_BASE}/leave/pending-approval\`, {
                    headers: { 'Authorization': \`Bearer \${adminToken}\` }
                });
                
                const requests = response.data.leaves;
                let html = \`<h2>\${requests.length} Pending Requests Found</h2>\`;
                
                if (requests.length > 0) {
                    html += '<ul>';
                    requests.forEach((leave, index) => {
                        html += \`<li>\${index + 1}. \${leave.employee?.profile?.firstName} \${leave.employee?.profile?.lastName} - \${leave.type} leave</li>\`;
                    });
                    html += '</ul>';
                } else {
                    html += '<p>No pending requests found</p>';
                }
                
                document.getElementById('requests').innerHTML = html;
                document.getElementById('status').innerHTML = '✅ API call successful';
                
            } catch (error) {
                document.getElementById('status').innerHTML = '❌ API failed: ' + error.message;
                document.getElementById('requests').innerHTML = '';
            }
        }
        
        // Auto-run test
        login();
    </script>
</body>
</html>`;
    
    require('fs').writeFileSync('test-pending-approvals.html', testHTML);
    console.log('✅ Created test-pending-approvals.html');
    console.log('📂 Open this file in browser to test API directly');
    
    console.log('\n🎯 NEXT STEPS:');
    console.log('1. Backend is working correctly');
    console.log('2. Frontend API service has been fixed');
    console.log('3. The issue is likely in frontend component rendering');
    console.log('4. Try these steps:');
    console.log('   a) Clear browser cache');
    console.log('   b) Open browser console (F12)');
    console.log('   c) Navigate to http://localhost:3000/leave?view=pending-approvals');
    console.log('   d) Look for debug messages in console');
    console.log('   e) Check if "Pending Approvals" tab appears');
    console.log('   f) If tab appears, click it');
    console.log('   g) Check if ApprovalDashboard component renders');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

quickTest();
