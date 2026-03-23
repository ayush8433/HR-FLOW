const axios = require('axios');

// Test script for employee update API
async function testEmployeeUpdate() {
  const baseURL = process.env.API_BASE_URL || 'http://localhost:5000/api';
  
  const updateData = {
    profile: {
      firstName: 'Test Updated',
      lastName: 'Employee Modified',
      phone: '+1234567890',
      dateOfBirth: '1990-01-01',
      gender: 'male',
      address: '123 Updated Test St',
      emergencyContact: {
        name: 'Emergency Contact',
        relationship: 'Spouse',
        phone: '+0987654321'
      }
    },
    employment: {
      employeeId: 'TEST001',
      department: 'IT',
      position: 'Senior Developer',
      hireDate: '2023-01-01',
      employmentType: 'full-time',
      salary: '85000',
      manager: null,
      shiftAssignment: 'day',
      shiftEligibility: ['day'],
      workSchedule: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: { start: '09:00', end: '17:00' },
        wednesday: { start: '09:00', end: '17:00' },
        thursday: { start: '09:00', end: '17:00' },
        friday: { start: '09:00', end: '17:00' },
        saturday: { start: '', end: '' },
        sunday: { start: '', end: '' }
      }
    },
    status: 'active',
    permissions: []
  };

  console.log('=== Testing Employee Update API ===');
  console.log('Base URL:', baseURL);

  try {
    // Step 1: Get list of existing employees
    console.log('\n--- Step 1: Get Existing Employees ---');
    let existingEmployeeId;
    try {
      const listResponse = await axios.get(
        `${baseURL}/employees`,
        {
          headers: {
            'Authorization': 'Bearer demo-token',
            'Content-Type': 'application/json'
          }
        }
      );
      console.log('Found employees:', listResponse.data.employees.length);
      if (listResponse.data.employees.length > 0) {
        existingEmployeeId = listResponse.data.employees[0]._id;
        console.log('Using first employee ID:', existingEmployeeId);
        console.log('Current employee data:', {
          firstName: listResponse.data.employees[0].profile?.firstName,
          lastName: listResponse.data.employees[0].profile?.lastName,
          email: listResponse.data.employees[0].email
        });
      } else {
        console.log('No employees found, need to create one first');
        return;
      }
    } catch (error) {
      console.log('Get Employees Error:', error.response?.status, error.response?.data);
      return;
    }

    // Step 2: Update the existing employee
    console.log('\n--- Step 2: Update Employee ---');
    try {
      const updateResponse = await axios.put(
        `${baseURL}/employees/${existingEmployeeId}`, 
        updateData,
        {
          headers: {
            'Authorization': 'Bearer demo-token',
            'Content-Type': 'application/json'
          }
        }
      );
      console.log('Update Success:', updateResponse.status);
      console.log('Updated employee:', {
        firstName: updateResponse.data.employee.profile?.firstName,
        lastName: updateResponse.data.employee.profile?.lastName,
        email: updateResponse.data.employee.email
      });
    } catch (error) {
      console.log('Update Error:', error.response?.status, error.response?.data);
      if (error.response?.data) {
        console.log('Full error response:', JSON.stringify(error.response.data, null, 2));
      }
    }

    // Step 3: Test with invalid employee ID
    console.log('\n--- Step 3: Invalid Employee ID ---');
    try {
      const response3 = await axios.put(
        `${baseURL}/employees/invalid-id`, 
        updateData,
        {
          headers: {
            'Authorization': 'Bearer demo-token',
            'Content-Type': 'application/json'
          }
        }
      );
      console.log('Unexpected Success:', response3.status, response3.data);
    } catch (error) {
      console.log('Expected Error:', error.response?.status, error.response?.data);
    }

    // Step 4: Test with minimal data
    console.log('\n--- Step 4: Minimal Update Data ---');
    const minimalData = {
      profile: {
        firstName: 'Minimal',
        lastName: 'Test'
      }
    };
    try {
      const response4 = await axios.put(
        `${baseURL}/employees/${existingEmployeeId}`, 
        minimalData,
        {
          headers: {
            'Authorization': 'Bearer demo-token',
            'Content-Type': 'application/json'
          }
        }
      );
      console.log('Minimal Update Success:', response4.status);
      console.log('Updated employee name:', response4.data.employee.profile.firstName, response4.data.employee.profile.lastName);
    } catch (error) {
      console.log('Minimal Update Error:', error.response?.status, error.response?.data);
    }

  } catch (error) {
    console.error('Test failed:', error.message);
    if (error.code) {
      console.error('Error code:', error.code);
    }
  }
}

// Run test
testEmployeeUpdate().then(() => {
  console.log('\n=== Test Complete ===');
  process.exit(0);
}).catch(error => {
  console.error('Test script failed:', error);
  process.exit(1);
});
