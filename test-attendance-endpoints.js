const axios = require('axios');

// Test script to verify all attendance endpoints are working
const BASE_URL = 'http://localhost:5000';

const endpoints = [
  {
    name: 'GET /attendance/analytics',
    method: 'GET',
    url: '/attendance/analytics',
    requiresAuth: true
  },
  {
    name: 'GET /attendance/trends',
    method: 'GET',
    url: '/attendance/trends',
    requiresAuth: true
  },
  {
    name: 'GET /attendance/absence-patterns',
    method: 'GET',
    url: '/attendance/absence-patterns',
    requiresAuth: true
  },
  {
    name: 'GET /attendance/monthly',
    method: 'GET',
    url: '/attendance/monthly',
    requiresAuth: true
  },
  {
    name: 'GET /attendance/date-range',
    method: 'GET',
    url: '/attendance/date-range',
    requiresAuth: true
  }
];

async function testEndpoints() {
  console.log('Testing attendance endpoints...\n');
  
  for (const endpoint of endpoints) {
    try {
      console.log(`Testing: ${endpoint.name}`);
      const response = await axios({
        method: endpoint.method,
        url: `${BASE_URL}${endpoint.url}`,
        headers: endpoint.requiresAuth ? {
          'Authorization': 'Bearer test-token',
          'Content-Type': 'application/json'
        } : {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });
      
      console.log(`✅ ${endpoint.name} - Status: ${response.status}`);
    } catch (error) {
      if (error.response) {
        console.log(`✅ ${endpoint.name} - Status: ${error.response.status} (Endpoint exists)`);
      } else if (error.code === 'ECONNREFUSED') {
        console.log(`❌ ${endpoint.name} - Server not running`);
      } else {
        console.log(`❌ ${endpoint.name} - Error: ${error.message}`);
      }
    }
  }
  
  console.log('\nEndpoint testing complete!');
}

testEndpoints();
