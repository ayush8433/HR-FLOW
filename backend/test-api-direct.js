const axios = require('axios');

async function testAPIDirectly() {
  try {
    console.log('Testing API directly...');
    
    // Test the monthly attendance endpoint directly
    const response = await axios.get('http://localhost:5000/attendance/monthly', {
      params: {
        year: 2026,
        month: 3
      },
      headers: {
        'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjY5YjFiNGY3NzIxZWI3MWZhNzFmNWQ5NCIsImlhdCI6MTc3Mzk1MTU1MSwiZXhwIjoxNzc0NTU2MzUxfQ.48KwPG-tRnBcrkrdXCZAw9OqI5WlM-dAp5IYBVIXUw0'
      }
    });
    
    console.log('Direct API Response:');
    console.log('Status:', response.status);
    console.log('Data:', JSON.stringify(response.data, null, 2));
    
  } catch (error) {
    console.error('Direct API Error:', error.message);
    if (error.response) {
      console.log('Error Status:', error.response.status);
      console.log('Error Data:', JSON.stringify(error.response.data, null, 2));
    }
  }
}

testAPIDirectly();
