#!/usr/bin/env node

/**
 * Quick test to reproduce the specific employee edit error
 */

const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000';

async function testSpecificError() {
  console.log('🔍 Testing specific employee edit error...');
  
  try {
    // First create an employee
    const createResponse = await axios.post(`${API_BASE_URL}/api/employees`, {
      email: `test.error${Date.now()}@example.com`, // Unique email
      password: 'password123',
      role: 'employee',
      profile: {
        firstName: 'Test',
        lastName: 'Error',
        phone: '1234567890'
      },
      employment: {
        employeeId: `ERR${Date.now().toString().slice(-6)}`,
        department: 'IT',
        position: 'Developer',
        hireDate: '2023-01-01',
        employmentType: 'full-time',
        salary: '50000'
      }
    });
    
    const employeeId = createResponse.data.employee._id;
    console.log('✅ Employee created:', employeeId);
    
    // Try to update with problematic data that might cause the error
    console.log('🧪 Testing problematic update...');
    
    const updateResponse = await axios.put(`${API_BASE_URL}/api/employees/${employeeId}`, {
      // Try various problematic scenarios
      employment: {
        manager: 'invalid-manager-id',  // Invalid ObjectId
        salary: 'not-a-number',         // Invalid number
        workSchedule: {
          monday: {
            start: '25:00',  // Invalid time
            end: '30:00'     // Invalid time
          }
        }
      }
    });
    
    console.log('✅ Update succeeded (unexpected)');
    
  } catch (error) {
    console.log('❌ Error caught:');
    console.log('Status:', error.response?.status);
    console.log('Response:', JSON.stringify(error.response?.data, null, 2));
    
    if (error.response?.data?.message) {
      console.log('🔍 Error message:', error.response.data.message);
    }
  }
}

testSpecificError().catch(console.error);
