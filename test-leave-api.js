// Test script to verify leave API endpoints
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

// Test token (replace with actual token from your app)
const TEST_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY3NWM2MWY5Y2Q5Zjk4M2E4ZjYwMDA2ZCIsInJvbGUiOiJhZG1pbiIsImlhdCI6MTczNTA0NzI5MiwiZXhwIjoxNzM1MTMzNjkyfQ.K-qfgaMqZe5nRZDdKC7Eo3sEhKGJLY4r0TIGy6U2-vk';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Authorization': `Bearer ${TEST_TOKEN}`,
    'Content-Type': 'application/json'
  }
});

async function testLeaveAPIs() {
  try {
    console.log('Testing Leave API endpoints...\n');

    // Test 1: Get leave stats (used by Dashboard)
    console.log('1. Testing getStats() endpoint:');
    try {
      const statsResponse = await api.get('/leave/stats');
      console.log('✅ getStats() response:', {
        pending: statsResponse.data.data?.stats?.byStatus?.pending,
        totalStats: statsResponse.data.data?.stats
      });
    } catch (error) {
      console.log('❌ getStats() error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Test 2: Get pending approvals with 'all' stage (new functionality)
    console.log('2. Testing getPendingApprovals() with stage=all:');
    try {
      const pendingAllResponse = await api.get('/leave/pending-approval?stage=all');
      console.log('✅ getPendingApprovals(all) response:', {
        count: pendingAllResponse.data.data?.leaves?.length,
        leaves: pendingAllResponse.data.data?.leaves?.map(l => ({
          id: l._id,
          employee: l.employee?.profile?.firstName + ' ' + l.employee?.profile?.lastName,
          stage: l.currentApprovalStage,
          status: l.status
        }))
      });
    } catch (error) {
      console.log('❌ getPendingApprovals(all) error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Test 3: Get pending approvals with 'manager' stage
    console.log('3. Testing getPendingApprovals() with stage=manager:');
    try {
      const pendingManagerResponse = await api.get('/leave/pending-approval?stage=manager');
      console.log('✅ getPendingApprovals(manager) response:', {
        count: pendingManagerResponse.data.data?.leaves?.length,
        leaves: pendingManagerResponse.data.data?.leaves?.map(l => ({
          id: l._id,
          employee: l.employee?.profile?.firstName + ' ' + l.employee?.profile?.lastName,
          stage: l.currentApprovalStage,
          status: l.status
        }))
      });
    } catch (error) {
      console.log('❌ getPendingApprovals(manager) error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Test 4: Get pending approvals with 'hr' stage
    console.log('4. Testing getPendingApprovals() with stage=hr:');
    try {
      const pendingHrResponse = await api.get('/leave/pending-approval?stage=hr');
      console.log('✅ getPendingApprovals(hr) response:', {
        count: pendingHrResponse.data.data?.leaves?.length,
        leaves: pendingHrResponse.data.data?.leaves?.map(l => ({
          id: l._id,
          employee: l.employee?.profile?.firstName + ' ' + l.employee?.profile?.lastName,
          stage: l.currentApprovalStage,
          status: l.status
        }))
      });
    } catch (error) {
      console.log('❌ getPendingApprovals(hr) error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Compare results
    console.log('5. Comparing results:');
    const statsCount = statsResponse?.data?.data?.stats?.byStatus?.pending || 0;
    const allCount = pendingAllResponse?.data?.data?.leaves?.length || 0;
    
    console.log(`Dashboard shows: ${statsCount} pending requests`);
    console.log(`ApprovalDashboard (all) shows: ${allCount} pending requests`);
    
    if (statsCount === allCount) {
      console.log('✅ Counts match! Issue should be fixed.');
    } else {
      console.log('❌ Counts still differ. Further investigation needed.');
    }

  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

// Run the test
testLeaveAPIs();
