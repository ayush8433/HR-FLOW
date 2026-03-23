// Test manager hierarchy filtering with correct credentials
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function testManagerHierarchy() {
  try {
    console.log('🔍 Testing Manager Hierarchy Filtering\n');
    
    // First, let's find the correct manager credentials
    const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const adminToken = adminLogin.data.token;
    
    // Get all users to find manager credentials
    const usersResponse = await axios.get(`${API_BASE_URL}/employees`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    const managers = usersResponse.data.employees.filter(u => u.role === 'manager');
    console.log('👔 Found managers:');
    managers.forEach(manager => {
      console.log(`  - ${manager.profile.firstName} ${manager.profile.lastName} (${manager.email})`);
    });
    
    // Test with Michael Chen (team.lead@hrflow.com)
    const managerCredentials = {
      email: 'team.lead@hrflow.com',
      password: 'password123' // Try common password
    };
    
    try {
      const managerLogin = await axios.post(`${API_BASE_URL}/auth/login`, managerCredentials);
      const managerToken = managerLogin.data.token;
      
      console.log(`\n✅ Successfully logged in as ${managerCredentials.email}`);
      
      // Test manager's pending approvals
      const pendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=manager`, {
        headers: {
          'Authorization': `Bearer ${managerToken}`
        }
      });
      
      console.log(`\n📋 ${managerCredentials.email} - Manager Stage Pending Approvals:`);
      console.log(`   Found ${pendingResponse.data.leaves.length} pending requests`);
      
      pendingResponse.data.leaves.forEach((leave, index) => {
        console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} leave (${leave.days?.requested || 0} days)`);
        console.log(`      Employee ID: ${leave.employee?._id}`);
        console.log(`      Department: ${leave.employee?.employment?.department || 'N/A'}`);
        console.log(`      Stage: ${leave.currentApprovalStage}`);
        
        if (leave.employee?.employment?.manager) {
          console.log(`      Manager: ${leave.employee.employment.manager.profile.firstName} ${leave.employee.employment.manager.profile.lastName}`);
          console.log(`      Manager ID: ${leave.employee.employment.manager._id}`);
          
          // Check if this manager should see this request
          if (leave.employee.employment.manager._id === '69b1b4f8721eb71fa71f5da2') {
            console.log(`      ✅ CORRECT: Manager can see this direct report's request`);
          } else {
            console.log(`      ❌ ISSUE: Manager should not see this request`);
          }
        } else {
          console.log(`      Manager: Unassigned (this is a database population issue)`);
        }
        console.log('');
      });
      
      // Compare with admin view
      console.log('📊 Admin vs Manager View Comparison:');
      const adminPendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=manager`, {
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });
      
      console.log(`   Admin sees: ${adminPendingResponse.data.leaves.length} manager-stage requests`);
      console.log(`   Manager sees: ${pendingResponse.data.leaves.length} manager-stage requests`);
      
      if (pendingResponse.data.leaves.length < adminPendingResponse.data.leaves.length) {
        console.log(`   ✅ HIERARCHY FILTERING IS WORKING: Manager sees fewer requests`);
      } else {
        console.log(`   ❌ HIERARCHY FILTERING MAY NOT BE WORKING: Manager sees same number as admin`);
      }
      
    } catch (loginError) {
      console.log(`❌ Failed to login as manager:`, loginError.response?.data?.message || loginError.message);
      
      // Try with a different password
      try {
        const altLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
          email: 'team.lead@hrflow.com',
          password: 'team.lead123'
        });
        
        console.log(`✅ Found correct password: team.lead123`);
        
        // Continue with tests...
        
      } catch (altError) {
        console.log(`❌ Also failed with alternative password`);
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

testManagerHierarchy();
