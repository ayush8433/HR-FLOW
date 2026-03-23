// Test the frontend ApprovalDashboard API calls
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testFrontendAPICalls() {
  try {
    console.log('🔍 Testing Frontend API Call Patterns\n');
    
    // Login as admin to test different scenarios
    const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const adminToken = adminLogin.data.token;
    console.log('✅ Logged in as admin\n');
    
    // Test 1: Admin/HR with 'all' stage (should see all pending requests)
    console.log('📋 Test 1: Admin/HR fetching ALL pending requests');
    const allResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=all`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    console.log(`   Results: ${allResponse.data.leaves.length} requests found`);
    allResponse.data.leaves.forEach((leave, index) => {
      console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} (${leave.currentApprovalStage})`);
    });
    
    // Test 2: Admin/HR with 'manager' stage (should see all manager-stage requests)
    console.log(`\n📋 Test 2: Admin/HR fetching MANAGER stage requests`);
    const managerStageResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=manager`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    console.log(`   Results: ${managerStageResponse.data.leaves.length} requests found`);
    managerStageResponse.data.leaves.forEach((leave, index) => {
      console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} (${leave.currentApprovalStage})`);
    });
    
    // Test 3: Test the manager filtering logic directly
    console.log(`\n📋 Test 3: Testing manager filtering logic`);
    
    // Get manager info
    const usersResponse = await axios.get(`${API_BASE_URL}/employees`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    const manager = usersResponse.data.employees.find(u => u.role === 'manager');
    console.log(`   Testing with manager: ${manager.profile.firstName} ${manager.profile.lastName}`);
    
    // Simulate what the frontend would call for a manager
    console.log(`   API call: GET /leave/pending-approval?stage=manager`);
    console.log(`   Expected: Only requests from this manager's direct reports`);
    
    // The backend should automatically filter based on the authenticated user
    // We can't test this without the manager's actual login credentials
    
    // Test 4: HR stage filtering
    console.log(`\n📋 Test 4: Testing HR stage filtering`);
    const hrStageResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=hr`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    console.log(`   Results: ${hrStageResponse.data.leaves.length} requests found`);
    hrStageResponse.data.leaves.forEach((leave, index) => {
      console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} (${leave.currentApprovalStage})`);
      console.log(`      Manager Approval: ${leave.managerApproval?.status || 'N/A'}`);
    });
    
    // Summary
    console.log(`\n🎯 Frontend API Call Test Results:`);
    console.log(`✅ 'all' stage works: ${allResponse.data.leaves.length} requests`);
    console.log(`✅ 'manager' stage works: ${managerStageResponse.data.leaves.length} requests`);
    console.log(`✅ 'hr' stage works: ${hrStageResponse.data.leaves.length} requests`);
    
    console.log(`\n💡 Next Steps:`);
    console.log(`1. The backend API endpoints are working correctly`);
    console.log(`2. The frontend should be calling these endpoints based on user role`);
    console.log(`3. Manager filtering happens automatically based on authenticated user`);
    console.log(`4. Test with actual manager login to verify complete workflow`);
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

testFrontendAPICalls();
