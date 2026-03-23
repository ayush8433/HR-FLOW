// Test the fixed API call for pending approvals
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testFixedAPI() {
  try {
    console.log('🔍 TESTING FIXED PENDING APPROVALS API\n');
    
    // Login as admin
    const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const adminToken = adminLogin.data.token;
    console.log('✅ Logged in as admin\n');
    
    // Test the API endpoint that the frontend will call
    console.log('📋 Testing /leave/pending-approval endpoint (no stage parameter)');
    try {
      const response = await axios.get(`${API_BASE_URL}/leave/pending-approval`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });
      
      console.log(`✅ SUCCESS: API call works`);
      console.log(`   Message: ${response.data.message}`);
      console.log(`   Found ${response.data.leaves.length} pending requests`);
      
      if (response.data.leaves.length > 0) {
        console.log(`   Pending requests:`);
        response.data.leaves.forEach((leave, index) => {
          console.log(`     ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} leave`);
        });
      }
      
      console.log(`\n🎯 Frontend should now be able to fetch and display these requests`);
      
    } catch (apiError) {
      console.error(`❌ API call failed:`, apiError.response?.data || apiError.message);
    }
    
  } catch (error) {
    console.error('❌ Test error:', error.response?.data || error.message);
  }
}

testFixedAPI();
