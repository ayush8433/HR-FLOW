// Fix manager assignments and test hierarchy filtering
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

// User data from the previous check
const users = {
  manager: {
    email: 'team.lead@hrflow.com',
    password: 'manager123',
    id: '69b1b4f8721eb71fa71f5da2',
    name: 'Michael Chen',
    token: null
  },
  employees: [
    {
      email: 'sales.exec1@hrflow.com',
      id: '69b1b4f8721eb71fa71f5db2', 
      name: 'Christopher Martinez',
      currentManager: 'Unassigned'
    },
    {
      email: 'hr.exec@hrflow.com',
      id: '69b1b4f8721eb71fa71f5db1',
      name: 'Sarah Johnson', 
      currentManager: 'Unassigned'
    }
  ]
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

async function assignManager(employeeId, managerId, adminToken) {
  try {
    await axios.put(`${API_BASE_URL}/employees/${employeeId}`, {
      employment: {
        manager: managerId
      }
    }, {
      headers: {
        'Authorization': `Bearer ${adminToken}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`✅ Successfully assigned manager to employee`);
    return true;
  } catch (error) {
    console.error(`❌ Failed to assign manager:`, error.response?.data?.message || error.message);
    return false;
  }
}

async function testHierarchyFiltering() {
  console.log('🔧 Fixing Manager Assignments\n');
  
  // Login as admin to make assignments
  const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
    email: 'admin@hrflow.com',
    password: 'admin123'
  });
  
  const adminToken = adminLogin.data.token;
  console.log('✅ Logged in as admin\n');
  
  // Assign manager to employees who don't have one
  for (const employee of users.employees) {
    if (employee.currentManager === 'Unassigned') {
      console.log(`📝 Assigning ${users.manager.name} as manager to ${employee.name}...`);
      const success = await assignManager(employee.id, users.manager.id, adminToken);
      if (success) {
        employee.currentManager = users.manager.name;
      }
    }
  }
  
  console.log('\n🔍 Testing Hierarchy Filtering After Fix\n');
  
  // Test manager view
  const managerLogin = await login(users.manager);
  if (managerLogin) {
    try {
      const response = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=manager`, {
        headers: {
          'Authorization': `Bearer ${users.manager.token}`
        }
      });
      
      console.log(`\n📋 ${users.manager.name} (Manager) - Pending approvals:`);
      console.log(`   Found ${response.data.leaves.length} pending requests`);
      
      response.data.leaves.forEach((leave, index) => {
        console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} leave (${leave.days?.requested || 0} days)`);
        console.log(`      Stage: ${leave.currentApprovalStage} | Department: ${leave.employee?.employment?.department || 'N/A'}`);
        
        if (leave.employee?.employment?.manager) {
          console.log(`      Manager: ${leave.employee.employment.manager.profile.firstName} ${leave.employee.employment.manager.profile.lastName}`);
          console.log(`      ✅ CORRECT: Manager can see this request`);
        } else {
          console.log(`      Manager: Unassigned`);
          console.log(`      ❌ ISSUE: No manager assigned`);
        }
      });
      
    } catch (error) {
      console.error('❌ Error testing manager view:', error.response?.data?.message || error.message);
    }
  }
  
  // Test admin view for comparison
  try {
    const adminResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=all`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    console.log(`\n📋 Admin - All pending requests:`);
    console.log(`   Found ${adminResponse.data.leaves.length} pending requests`);
    
    adminResponse.data.leaves.forEach((leave, index) => {
      console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} leave (${leave.days?.requested || 0} days)`);
      
      if (leave.employee?.employment?.manager) {
        console.log(`      Manager: ${leave.employee.employment.manager.profile.firstName} ${leave.employee.employment.manager.profile.lastName}`);
      } else {
        console.log(`      Manager: Unassigned`);
      }
    });
    
  } catch (error) {
    console.error('❌ Error testing admin view:', error.response?.data?.message || error.message);
  }
  
  console.log('\n🎯 Expected Results:');
  console.log('✅ Manager should only see requests from their direct reports');
  console.log('✅ Admin should see all pending requests');
  console.log('✅ Each request should show the assigned manager');
}

// Run the test
testHierarchyFiltering().catch(console.error);
