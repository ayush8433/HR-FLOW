// Test script to add attendance data and test admin dashboard
const express = require('express');
const axios = require('axios');

console.log('=== Testing Admin Dashboard Data ===\n');

// Create test attendance data
const testAttendanceData = [
  {
    employee: '4', // Emily Rodriguez
    date: new Date(),
    clockIn: {
      time: new Date().toISOString(),
      location: { latitude: 28.6236, longitude: 77.3799 }
    },
    status: 'present',
    totalHours: 8.5,
    createdAt: new Date().toISOString()
  },
  {
    employee: '5', // James Wilson  
    date: new Date(),
    clockIn: {
      time: new Date().toISOString(),
      location: { latitude: 28.6236, longitude: 77.3799 }
    },
    status: 'late',
    totalHours: 7.8,
    createdAt: new Date().toISOString()
  },
  {
    employee: '8', // Christopher Martinez
    date: new Date(),
    clockIn: {
      time: new Date().toISOString(),
      location: { latitude: 28.6236, longitude: 77.3799 }
    },
    status: 'present',
    totalHours: 9.2,
    createdAt: new Date().toISOString()
  }
];

// Simulate clocking in these employees
async function testClockIn() {
  try {
    console.log('Testing clock in for employees...');
    
    for (const attendance of testAttendanceData) {
      try {
        const response = await axios.post('http://localhost:5000/api/attendance/clock-in', {
          location: attendance.clockIn.location,
          notes: 'Test data for admin dashboard'
        }, {
          headers: {
            'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjQiLCJleHAiOjE2MDA5LCJpYXQiOiJodHRwLWJwcm9mdCJ9.In0'
          }
        });
        
        console.log(`Employee ${attendance.employee} clocked in:`, response.data.message);
      } catch (error) {
        console.log(`Error clocking in employee ${attendance.employee}:`, error.response?.data?.message || error.message);
      }
    }
    
    console.log('\nWaiting 2 seconds before testing admin dashboard...');
    setTimeout(testAdminDashboard, 2000);
    
  } catch (error) {
    console.error('Error in testClockIn:', error.message);
  }
}

// Test admin dashboard
async function testAdminDashboard() {
  try {
    console.log('\n=== Testing Admin Dashboard ===');
    
    const response = await axios.get('http://localhost:5000/api/attendance/admin/dashboard', {
      headers: {
        'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjQiLCJleHAiOjE2MDA5LCJpYXQiOiJodHRwLWJwcm9mdCJ9.In0'
      }
    });
    
    console.log('Admin Dashboard Response:');
    console.log('Success:', response.data.success);
    console.log('Message:', response.data.message);
    console.log('Overview:', response.data.overview);
    
    if (response.data.overview) {
      console.log('\n=== Today\'s Attendance Stats ===');
      console.log('Present Today:', response.data.overview.presentDays);
      console.log('Absent Today:', response.data.overview.absentDays);
      console.log('Late Today:', response.data.overview.lateDays);
      console.log('Total Hours:', response.data.overview.totalHours);
      
      if (response.data.overview.presentDays > 0) {
        console.log('\n✅ SUCCESS: Admin dashboard shows present employees!');
      } else {
        console.log('\n❌ ISSUE: Admin dashboard shows 0 present employees');
      }
    }
    
  } catch (error) {
    console.error('Error testing admin dashboard:', error.response?.data || error.message);
  }
}

// Run the test
testClockIn();
