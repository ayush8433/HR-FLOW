// Test script to simulate clock-in from outside geofence
const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

// Employee credentials
const credentials = {
  email: 'developer1@hrflow.com', // Employee account
  password: 'admin123' // All demo passwords are 'admin123'
};

// Simulated location (far from office - outside 100m geofence)
const outsideGeofenceLocation = {
  latitude: 28.613680687199343, // ~1km away from office
  longitude: 77.38996646488854,
  accuracy: 10,
  timestamp: new Date()
};

// Simulated network info (home WiFi)
const networkInfo = {
  wifiSSID: 'HomeWiFi',
  connectionType: 'wifi'
};

async function testLocationValidation() {
  console.log('🧪 Testing Location Validation Outside Geofence');
  console.log('=' .repeat(50));
  
  try {
    // Step 1: Login
    console.log('📝 Step 1: Logging in...');
    const loginResponse = await axios.post(`${BASE_URL}/api/auth/login`, credentials);
    const token = loginResponse.data.token;
    console.log('✅ Login successful');
    console.log(`📧 User: ${loginResponse.data.user.email}`);
    console.log(`👤 Role: ${loginResponse.data.user.role}`);
    
    // Step 2: Attempt clock-in from outside geofence
    console.log('\n📍 Step 2: Attempting clock-in from outside geofence...');
    console.log(`🌍 Location: ${outsideGeofenceLocation.latitude}, ${outsideGeofenceLocation.longitude}`);
    console.log(`📶 Network: ${networkInfo.wifiSSID}`);
    
    const clockInData = {
      location: outsideGeofenceLocation,
      networkInfo: networkInfo,
      locationOverride: false
    };
    
    const clockInResponse = await axios.post(
      `${BASE_URL}/api/attendance/clock-in`,
      clockInData,
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      }
    ).catch(error => {
      console.log('❌ Clock-in failed as expected');
      return error.response;
    });
    
    // Step 3: Analyze response
    console.log('\n📊 Step 3: Analyzing response...');
    console.log(`🔢 Status Code: ${clockInResponse.status}`);
    console.log(`✅ Success: ${clockInResponse.data.success}`);
    console.log(`📝 Message: ${clockInResponse.data.message}`);
    console.log(`🚪 Access Level: ${clockInResponse.data.accessLevel}`);
    console.log(`🔒 Strict Mode: ${clockInResponse.data.strictMode}`);
    
    if (clockInResponse.data.errors) {
      console.log('\n❌ Validation Errors:');
      Object.entries(clockInResponse.data.errors).forEach(([key, value]) => {
        if (value) {
          console.log(`  ${key}: ${value}`);
        }
      });
    }
    
    if (clockInResponse.data.validationResults) {
      console.log('\n🔍 Validation Results:');
      console.log(`  Time Valid: ${clockInResponse.data.validationResults.timeValid}`);
      console.log(`  Location Valid: ${clockInResponse.data.validationResults.locationValid}`);
      console.log(`  Network Valid: ${clockInResponse.data.validationResults.networkValid}`);
      console.log(`  IP Valid: ${clockInResponse.data.validationResults.ipValid}`);
      console.log(`  Within Grace Period: ${clockInResponse.data.validationResults.withinGracePeriod}`);
    }
    
    if (clockInResponse.data.guidance) {
      console.log('\n💡 User Guidance:');
      Object.entries(clockInResponse.data.guidance).forEach(([key, value]) => {
        console.log(`  ${key}: ${value}`);
      });
    }
    
    console.log('\n🎯 Test Result:');
    if (clockInResponse.status === 403 && 
        clockInResponse.data.accessLevel === 'blocked' &&
        clockInResponse.data.message.includes('Location validation required')) {
      console.log('✅ TEST PASSED: User correctly blocked from clocking in outside geofence');
    } else {
      console.log('❌ TEST FAILED: User should have been blocked');
    }
    
  } catch (error) {
    console.error('💥 Test failed with error:', error.message);
  }
}

// Run the test
testLocationValidation();
