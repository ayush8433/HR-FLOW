// Quick test to see if manager assignment worked
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function checkManagerAssignments() {
  try {
    // Login as admin
    const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const token = loginResponse.data.token;
    console.log('✅ Logged in as admin\n');
    
    // Get all users again to check manager assignments
    const usersResponse = await axios.get(`${API_BASE_URL}/employees`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('📊 Updated Manager Assignments:\n');
    
    const users = usersResponse.data.employees;
    const employees = users.filter(u => u.role === 'employee');
    
    employees.forEach(employee => {
      console.log(`👤 ${employee.profile.firstName} ${employee.profile.lastName}:`);
      console.log(`   Department: ${employee.employment?.department || 'Not assigned'}`);
      console.log(`   Manager: ${employee.employment?.manager ? employee.employment.manager.profile.firstName + ' ' + employee.employment.manager.profile.lastName : 'Unassigned'}`);
      console.log(`   Employee ID: ${employee._id}`);
      if (employee.employment?.manager) {
        console.log(`   Manager ID: ${employee.employment.manager._id}`);
      }
      console.log('');
    });
    
    // Now test the pending approvals with the updated assignments
    console.log('🔍 Testing Pending Approvals with Updated Assignments:\n');
    
    const pendingResponse = await axios.get(`${API_BASE_URL}/leave/pending-approval?stage=all`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log(`📋 All pending requests:`);
    pendingResponse.data.leaves.forEach((leave, index) => {
      console.log(`${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type} leave`);
      console.log(`   Employee ID: ${leave.employee?._id}`);
      console.log(`   Department: ${leave.employee?.employment?.department || 'N/A'}`);
      
      if (leave.employee?.employment?.manager) {
        console.log(`   Manager: ${leave.employee.employment.manager.profile.firstName} ${leave.employee.employment.manager.profile.lastName}`);
        console.log(`   Manager ID: ${leave.employee.employment.manager._id}`);
      } else {
        console.log(`   Manager: Unassigned`);
      }
      console.log('');
    });
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

checkManagerAssignments();
