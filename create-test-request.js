// Create a test leave request for an employee with a proper manager assignment
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function createTestLeaveRequest() {
  try {
    console.log('🔧 Creating Test Leave Request with Proper Manager Assignment\n');
    
    // Login as admin
    const adminLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const adminToken = adminLogin.data.token;
    console.log('✅ Logged in as admin\n');
    
    // Get users to find a good test case
    const usersResponse = await axios.get(`${API_BASE_URL}/employees`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`
      }
    });
    
    // Find an employee with a manager assignment
    const employees = usersResponse.data.employees.filter(u => u.role === 'employee');
    const testEmployee = employees.find(emp => 
      emp.employment?.manager && 
      emp.email !== 'sales.exec1@hrflow.com' // Avoid Christopher Martinez for now
    );
    
    if (!testEmployee) {
      console.log('❌ No suitable employee found with manager assignment');
      return;
    }
    
    console.log(`👤 Creating leave request for: ${testEmployee.profile.firstName} ${testEmployee.profile.lastName}`);
    console.log(`   Email: ${testEmployee.email}`);
    console.log(`   Manager: ${testEmployee.employment.manager.profile.firstName} ${testEmployee.employment.manager.profile.lastName}`);
    
    // Create leave request as the employee (we'll need their login credentials or use admin override)
    try {
      // Try to login as the employee first
      const employeeLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
        email: testEmployee.email,
        password: 'password123' // Try common password
      });
      
      const employeeToken = employeeLogin.data.token;
      console.log(`✅ Logged in as employee: ${testEmployee.email}`);
      
      // Create leave request
      const leaveData = {
        type: 'annual',
        startDate: '2026-04-01',
        endDate: '2026-04-03',
        reason: 'Test leave request to verify hierarchy filtering works correctly'
      };
      
      const leaveResponse = await axios.post(`${API_BASE_URL}/leave`, leaveData, {
        headers: {
          'Authorization': `Bearer ${employeeToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log(`✅ Successfully created leave request`);
      console.log(`   Leave ID: ${leaveResponse.data.leave._id}`);
      console.log(`   Status: ${leaveResponse.data.leave.status}`);
      console.log(`   Current Stage: ${leaveResponse.data.leave.currentApprovalStage}`);
      
      // Now test if the manager can see this request
      console.log(`\n🔍 Testing if manager can see the new request...`);
      
      // Get manager credentials
      const managerLogin = await axios.post(`${API_BASE_URL}/auth/login`, {
        email: testEmployee.employment.manager.email,
        password: 'password123'
      });
      
      const managerToken = managerLogin.data.token;
      console.log(`✅ Logged in as manager: ${testEmployee.employment.manager.email}`);
      
      // Check manager's pending approvals
      const managerPendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=manager`, {
        headers: {
          'Authorization': `Bearer ${managerToken}`
        }
      });
      
      console.log(`\n📋 Manager's Pending Approvals:`);
      console.log(`   Found ${managerPendingResponse.data.leaves.length} pending requests`);
      
      const newRequestVisible = managerPendingResponse.data.leaves.find(leave => 
        leave._id === leaveResponse.data.leave._id
      );
      
      if (newRequestVisible) {
        console.log(`✅ SUCCESS: Manager can see the new leave request!`);
        console.log(`   Request: ${newRequestVisible.employee.profile.firstName} ${newRequestVisible.employee.profile.lastName}`);
        console.log(`   Type: ${newRequestVisible.type}`);
        console.log(`   Stage: ${newRequestVisible.currentApprovalStage}`);
      } else {
        console.log(`❌ ISSUE: Manager cannot see the new leave request`);
        
        // Show what the manager does see
        managerPendingResponse.data.leaves.forEach((leave, index) => {
          console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type}`);
        });
      }
      
    } catch (employeeLoginError) {
      console.log(`❌ Could not login as employee: ${employeeLoginError.response?.data?.message || employeeLoginError.message}`);
      
      // Alternative: Create leave request using admin endpoint (if available) or suggest manual creation
      console.log(`\n💡 Alternative approach:`);
      console.log(`1. Login to the frontend as: ${testEmployee.email}`);
      console.log(`2. Create a leave request manually`);
      console.log(`3. Then test if manager: ${testEmployee.employment.manager.email} can see it`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

createTestLeaveRequest();
