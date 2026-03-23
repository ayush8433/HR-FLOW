// Debug the approval response to see what's happening
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function debugApproval() {
  try {
    console.log('🔍 DEBUGGING APPROVAL RESPONSE\n');
    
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
    console.log(`   Manager approval: ${testLeave.managerApproval?.status}`);
    console.log(`   HR approval: ${testLeave.hrApproval?.status}`);
    
    // Make approval request with detailed logging
    console.log(`\n📝 Sending approval request...`);
    
    try {
      const approveResponse = await axios.put(`${API_BASE_URL}/leave/${testLeave._id}/approve`, {
        notes: 'Test approval with debugging'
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
      console.log(`📋 Response manager approval: ${approveResponse.data.leave.managerApproval?.status}`);
      console.log(`📋 Response HR approval: ${approveResponse.data.leave.hrApproval?.status}`);
      console.log(`📋 Response approver: ${approveResponse.data.leave.approver?.profile?.firstName} ${approveResponse.data.leave.approver?.profile?.lastName}`);
      
      // Check if it's actually approved
      if (approveResponse.data.leave.status === 'approved') {
        console.log(`\n✅ SUCCESS: Leave is properly marked as approved`);
      } else {
        console.log(`\n❌ ISSUE: Leave status is still: ${approveResponse.data.leave.status}`);
        console.log(`   Expected: "approved"`);
        console.log(`   Actual: "${approveResponse.data.leave.status}"`);
      }
      
    } catch (approveError) {
      console.error(`❌ Approval failed:`, approveError.response?.data || approveError.message);
    }
    
    // Check pending list again
    console.log(`\n📋 Checking updated pending list...`);
    const updatedPendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    const stillPending = updatedPendingResponse.data.leaves.find(leave => leave._id === testLeave._id);
    
    if (stillPending) {
      console.log(`❌ Leave is still in pending list`);
      console.log(`   Status in pending list: ${stillPending.status}`);
    } else {
      console.log(`✅ Leave removed from pending list`);
    }
    
    console.log(`\n📊 Summary:`);
    console.log(`   Pending before: ${pendingResponse.data.leaves.length}`);
    console.log(`   Pending after: ${updatedPendingResponse.data.leaves.length}`);
    
  } catch (error) {
    console.error('❌ Debug error:', error.response?.data || error.message);
  }
}

debugApproval();
