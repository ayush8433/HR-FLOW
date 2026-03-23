// Check existing users and their manager relationships
const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000/api';

async function loginAndGetUsers() {
  try {
    // Login as admin
    const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@hrflow.com',
      password: 'admin123'
    });
    
    const token = loginResponse.data.token;
    console.log('✅ Logged in as admin\n');
    
    // Get all users
    const usersResponse = await axios.get(`${API_BASE_URL}/employees`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log(`📊 Found ${usersResponse.data.employees.length} users:\n`);
    
    const users = usersResponse.data.employees;
    const managers = users.filter(u => u.role === 'manager');
    const employees = users.filter(u => u.role === 'employee');
    
    console.log('👔 MANAGERS:');
    managers.forEach(manager => {
      console.log(`  - ${manager.profile.firstName} ${manager.profile.lastName} (${manager.email})`);
      console.log(`    ID: ${manager._id}`);
      console.log(`    Department: ${manager.employment?.department || 'Not assigned'}`);
      console.log(`    Reports to: ${manager.employment?.manager ? 'Yes' : 'No'}`);
      console.log('');
    });
    
    console.log('👥 EMPLOYEES:');
    employees.forEach(employee => {
      console.log(`  - ${employee.profile.firstName} ${employee.profile.lastName} (${employee.email})`);
      console.log(`    ID: ${employee._id}`);
      console.log(`    Department: ${employee.employment?.department || 'Not assigned'}`);
      console.log(`    Manager: ${employee.employment?.manager ? employee.employment.manager.profile.firstName + ' ' + employee.employment.manager.profile.lastName : 'Unassigned'}`);
      console.log('');
    });
    
    // Create manager assignments if needed
    if (managers.length > 0 && employees.length > 0) {
      console.log('🔧 SUGGESTED MANAGER ASSIGNMENTS:');
      
      // Simple assignment logic - assign employees to managers in the same department or round-robin
      employees.forEach((employee, index) => {
        const managerIndex = index % managers.length;
        const assignedManager = managers[managerIndex];
        
        console.log(`  Assign ${employee.profile.firstName} ${employee.profile.lastName} -> ${assignedManager.profile.firstName} ${assignedManager.profile.lastName}`);
      });
    }
    
    return { users, managers, employees };
    
  } catch (error) {
    console.error('❌ Error:', error.response?.data || error.message);
  }
}

async function assignManagerToEmployee(employeeId, managerId, token) {
  try {
    await axios.put(`${API_BASE_URL}/employees/${employeeId}`, {
      employment: {
        manager: managerId
      }
    }, {
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log(`✅ Successfully assigned manager to employee`);
  } catch (error) {
    console.error(`❌ Failed to assign manager:`, error.response?.data || error.message);
  }
}

// Run the check
loginAndGetUsers();
