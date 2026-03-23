// Test script to verify LeaveRequestsList API behavior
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

async function testLeaveRequestsAPI() {
  try {
    console.log('Testing LeaveRequestsList API endpoint...\n');

    // Test 1: Get all leave requests (no employeeId) - should show all for admin
    console.log('1. Testing getAll() without employeeId (should show all for admin):');
    try {
      const response = await api.get('/leave');
      console.log('✅ getAll() response:', {
        status: response.status,
        leavesCount: response.data.leaves?.length || 0,
        total: response.data.pagination?.total || 0,
        firstFewLeaves: response.data.leaves?.slice(0, 3).map(l => ({
          id: l._id,
          employee: l.employee?.profile?.firstName + ' ' + l.employee?.profile?.lastName,
          status: l.status,
          type: l.type
        }))
      });
    } catch (error) {
      console.log('❌ getAll() error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Test 2: Get all leave requests with filters
    console.log('2. Testing getAll() with "All Status" and "All Types" filters:');
    try {
      const response = await api.get('/leave?status=&type=');
      console.log('✅ getAll() with empty filters response:', {
        status: response.status,
        leavesCount: response.data.leaves?.length || 0,
        total: response.data.pagination?.total || 0
      });
    } catch (error) {
      console.log('❌ getAll() with filters error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Test 3: Get pending requests only
    console.log('3. Testing getAll() with status=pending:');
    try {
      const response = await api.get('/leave?status=pending');
      console.log('✅ getAll() pending response:', {
        status: response.status,
        leavesCount: response.data.leaves?.length || 0,
        total: response.data.pagination?.total || 0,
        pendingLeaves: response.data.leaves?.map(l => ({
          id: l._id,
          employee: l.employee?.profile?.firstName + ' ' + l.employee?.profile?.lastName,
          status: l.status,
          currentStage: l.currentApprovalStage
        }))
      });
    } catch (error) {
      console.log('❌ getAll() pending error:', error.response?.data || error.message);
    }

    console.log('\n');

    // Test 4: Compare with getStats to verify consistency
    console.log('4. Comparing getAll() with getStats():');
    try {
      const [allResponse, statsResponse] = await Promise.all([
        api.get('/leave'),
        api.get('/leave/stats')
      ]);

      const allCount = allResponse.data.leaves?.length || 0;
      const pendingCount = allResponse.data.leaves?.filter(l => l.status === 'pending').length || 0;
      const statsPendingCount = statsResponse.data.data?.stats?.byStatus?.pending || 0;

      console.log('Comparison results:');
      console.log(`- getAll() total leaves: ${allCount}`);
      console.log(`- getAll() pending leaves: ${pendingCount}`);
      console.log(`- getStats() pending count: ${statsPendingCount}`);
      
      if (pendingCount === statsPendingCount) {
        console.log('✅ Pending counts match between getAll() and getStats()');
      } else {
        console.log('❌ Pending counts differ - investigation needed');
      }
    } catch (error) {
      console.log('❌ Comparison error:', error.message);
    }

  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

// Run the test
testLeaveRequestsAPI();
