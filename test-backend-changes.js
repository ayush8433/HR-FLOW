// Test if the backend changes took effect by checking the approval logic
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testBackendChanges() {
  try {
    console.log('🔍 TESTING IF BACKEND CHANGES TOOK EFFECT\n');
    
    // Login as admin
    const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const adminToken = adminLogin.data.token;
    console.log('✅ Logged in as admin\n');
    
    // Get a pending request
    const pendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    if (pendingResponse.data.leaves.length === 0) {
      console.log('❌ No pending requests to test');
      return;
    }
    
    const testLeave = pendingResponse.data.leaves[0];
    console.log(`📋 Testing approval for: ${testLeave.employee?.profile?.firstName} ${testLeave.employee?.profile?.lastName}`);
    console.log(`   Current status: ${testLeave.status}`);
    console.log(`   Current stage: ${testLeave.currentApprovalStage}`);
    
    // Make approval request
    console.log(`\n📝 Sending approval request...`);
    
    try {
      const approveResponse = await axios.put(`${API_BASE_URL}/leave/${testLeave._id}/approve`, {
        notes: 'Testing simplified approval system'
      }, {
        headers: {
          'Authorization': `Bearer ${adminToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`\n✅ Approval request successful`);
      console.log(`📋 Response message: "${approveResponse.data.message}"`);
      console.log(`📋 Response leave status: ${approveResponse.data.leave.status}`);
      console.log(`📋 Response leave stage: ${approveResponse.data.leave.currentApprovalStage}`);
      
      // Check if the message indicates the new logic
      if (approveResponse.data.message.includes('approved by')) {
        console.log(`✅ NEW LOGIC: Message indicates simplified approval`);
        console.log(`   Expected format: "Leave request approved by [role]"`);
        console.log(`   Actual message: "${approveResponse.data.message}"`);
      } else {
        console.log(`❌ OLD LOGIC: Message indicates sequential approval`);
        console.log(`   Expected format: "Leave request approved by [role]"`);
        console.log(`   Actual message: "${approveResponse.data.message}"`);
      }
      
      // Check if status is properly set to 'approved'
      if (approveResponse.data.leave.status === 'approved') {
        console.log(`✅ SUCCESS: Leave status is properly set to 'approved'`);
      } else {
        console.log(`❌ ISSUE: Leave status is still '${approveResponse.data.leave.status}'`);
      }
      
      // Check if stage is 'completed'
      if (approveResponse.data.leave.currentApprovalStage === 'completed') {
        console.log(`✅ SUCCESS: Approval stage is set to 'completed'`);
      } else {
        console.log(`❌ ISSUE: Approval stage is still '${approveResponse.data.leave.currentApprovalStage}'`);
      }
      
    } catch (approveError) {
      console.error(`❌ Approval failed:`, approveError.response?.data || approveError.message);
    }
    
  } catch (error) {
    console.error('❌ Test error:', error.response?.data || error.message);
  }
}

testBackendChanges();
