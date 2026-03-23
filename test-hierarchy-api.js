// Test API endpoints for hierarchy filtering
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

// Test users (you'll need to replace with actual user tokens from your system)
const testUsers = {
  admin: {
    email: 'admin@hrflow.com',
    password: 'admin123',
    token: null
  },
  manager: {
    email: 'manager@hrflow.com', 
    password: 'manager123',
    token: null
  },
  hr: {
    email: 'hr@hrflow.com',
    password: 'hr123', 
    token: null
  }
};

async function login(user) {
  try {
    const response = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: user.email,
      password: user.password
    });
    user.token = response.data.token;
    console.log(`✅ ${user.email} logged in successfully`);
    return true;
  } catch (error) {
    console.log(`❌ Failed to login ${user.email}:`, error.response?.data?.message || error.message);
    return false;
  }
}

async function testPendingApprovals(user, stage) {
  try {
    const response = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=${stage}`, {
      headers: {
        'Authorization': `Bearer ${user.token}`
      }
    });
    
    console.log(`\n📋 ${user.email} - ${stage} stage approvals:`);
    console.log(`   Found ${response.data.leaves.length} pending requests`);
    
    response.data.leaves.forEach((leave, index) => {
      console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} leave (${leave.days?.requested || 0} days)`);
      console.log(`      Stage: ${leave.currentApprovalStage} | Department: ${leave.employee?.employment?.department || 'N/A'}`);
      
      if (leave.employee?.employment?.manager) {
        console.log(`      Manager: ${leave.employee.employment.manager.profile.firstName} ${leave.employee.employment.manager.profile.lastName}`);
      } else {
        console.log(`      Manager: Unassigned`);
      }
    });
    
    return response.data;
  } catch (error) {
    console.log(`❌ Error fetching ${stage} approvals for ${user.email}:`, error.response?.data?.message || error.message);
    return null;
  }
}

async function runHierarchyTests() {
  console.log('🔍 Testing Leave Management Hierarchy API\n');
  
  // Test each user role
  for (const [role, user] of Object.entries(testUsers)) {
    console.log(`\n=== Testing ${role.toUpperCase()} User ===`);
    
    // Login
    const loginSuccess = await login(user);
    if (!loginSuccess) continue;
    
    // Test different stages based on role
    if (role === 'admin') {
      await testPendingApprovals(user, 'all');
      await testPendingApprovals(user, 'manager');
      await testPendingApprovals(user, 'hr');
    } else if (role === 'manager') {
      await testPendingApprovals(user, 'manager');
    } else if (role === 'hr') {
      await testPendingApprovals(user, 'all');
      await testPendingApprovals(user, 'hr');
    }
  }
  
  console.log('\n🎯 Test Summary:');
  console.log('✅ If managers see only their direct reports, hierarchy filtering is working');
  console.log('✅ If admins/HR see all requests, role-based access is working');
  console.log('✅ If HR stage shows only manager-approved requests, workflow is working');
}

// Helper function to create test leave requests if needed
async function createTestLeaveRequest() {
  try {
    // You'll need to implement this based on your test data
    console.log('\n📝 To test with real data, create some leave requests first:');
    console.log('1. Employee requests leave');
    console.log('2. Manager should see it in manager-stage approvals');
    console.log('3. After manager approval, HR should see it in hr-stage approvals');
  } catch (error) {
    console.log('Error:', error.message);
  }
}

// Run the tests
runHierarchyTests().catch(console.error);
