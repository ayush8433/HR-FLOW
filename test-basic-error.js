#!/usr/bin/env node

/**
 * Simple test to check if the server is picking up our changes
 */

const axios = require('axios');

const API_BASE_URL = 'http://localhost:5000';

async function testBasicError() {
  console.log('🧪 Testing basic error handling...');
  
  try {
    // Test with a simple invalid ID to see if our changes are active
    const response = await axios.get(`${API_BASE_URL}/api/employees/invalid-id`);
    console.log('Response:', response.data);
  } catch (error) {
    console.log('Error status:', error.response?.status);
    console.log('Error message:', error.response?.data?.message);
    
    // Check if it's our new error message or the old one
    if (error.response?.data?.message?.includes('Invalid employee ID format')) {
      console.log('✅ Our error handling changes are active!');
    } else {
      console.log('❌ Changes not picked up yet');
    }
  }
}

testBasicError();
