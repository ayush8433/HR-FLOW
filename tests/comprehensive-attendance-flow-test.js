const axios = require('axios');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

// Import backend models
require('../backend/src/models/User');
require('../backend/src/models/Attendance');

// Test configuration
const config = {
  backendUrl: 'http://localhost:5000',
  mongoUrl: 'mongodb://127.0.0.1:27017/hrflow',
  testResults: {
    totalTests: 0,
    passedTests: 0,
    failedTests: 0,
    warnings: [],
    errors: [],
    details: []
  }
};

// Test data
const testData = {
  adminCredentials: { email: 'admin@hrflow.com', password: 'admin123' },
  employeeCredentials: [],
  testDates: {
    today: new Date(),
    yesterday: new Date(Date.now() - 24 * 60 * 60 * 1000),
    lastWeek: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
    lastMonth: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    customDates: []
  },
  shiftTimes: {
    dayShift: { start: '09:30', end: '18:30', gracePeriod: 15 },
    nightShift: { start: '19:00', end: '04:00', gracePeriod: 15 }
  }
};

// Utility functions
class TestUtils {
  static async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  static log(message, type = 'info') {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${type.toUpperCase()}] ${message}`;
    console.log(logMessage);
    
    config.testResults.details.push({
      timestamp,
      type,
      message
    });
  }

  static async makeRequest(method, endpoint, data = null, token = null) {
    try {
      const config = {
        method,
        url: `${config.backendUrl}${endpoint}`,
        headers: {
          'Content-Type': 'application/json'
        }
      };

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }

      if (data) {
        config.data = data;
      }

      const response = await axios(config);
      return { success: true, data: response.data, status: response.status };
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data || error.message,
        status: error.response?.status || 500
      };
    }
  }

  static generateTestDate(baseDate, hour, minute) {
    const testDate = new Date(baseDate);
    testDate.setHours(hour, minute, 0, 0);
    return testDate;
  }

  static calculateExpectedLateMinutes(clockInTime, shiftStart, gracePeriod) {
    const clockIn = new Date(clockInTime);
    const shiftStartTime = new Date(clockIn);
    const [hours, minutes] = shiftStart.split(':');
    shiftStartTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

    const lateMinutes = Math.floor((clockIn - shiftStartTime) / (1000 * 60));
    return Math.max(0, lateMinutes - gracePeriod);
  }

  static detectShift(clockInTime) {
    const clockIn = new Date(clockInTime);
    const hour = clockIn.getHours();
    
    // Night shift: 7 PM - 4 AM
    if (hour >= 19 || hour < 4) {
      return 'night';
    }
    // Day shift: 9:30 AM - 6:30 PM
    else if (hour >= 9 && hour < 19) {
      return 'day';
    }
    // Between shifts - default to closest
    else if (hour >= 4 && hour < 9) {
      return 'night';
    } else {
      return 'day';
    }
  }
}

// Database utilities
class DatabaseUtils {
  static async connect() {
    try {
      await mongoose.connect(config.mongoUrl);
      TestUtils.log('Connected to MongoDB database');
      return true;
    } catch (error) {
      TestUtils.log(`Failed to connect to MongoDB: ${error.message}`, 'error');
      return false;
    }
  }

  static async getEmployeeAccounts() {
    try {
      const User = mongoose.model('User');
      const employees = await User.find({ 
        role: { $in: ['employee', 'manager', 'hr'] },
        status: 'active'
      }).select('email profile.firstName profile.lastName role status employment.department');
      return employees;
    } catch (error) {
      TestUtils.log(`Error fetching employees: ${error.message}`, 'error');
      return [];
    }
  }

  static async getAttendanceRecords(employeeId, startDate, endDate) {
    try {
      const Attendance = mongoose.model('Attendance');
      const query = { employeeId };
      
      if (startDate && endDate) {
        query.date = {
          $gte: startDate,
          $lte: endDate
        };
      }

      const records = await Attendance.find(query).sort({ date: -1 });
      return records;
    } catch (error) {
      TestUtils.log(`Error fetching attendance records: ${error.message}`, 'error');
      return [];
    }
  }

  static async validateAttendanceData(employeeId, expectedRecords) {
    try {
      const records = await this.getAttendanceRecords(employeeId);
      const validation = {
        totalRecords: records.length,
        expectedRecords: expectedRecords.length,
        mismatches: [],
        monthlyLateCounts: {},
        salaryDeductions: []
      };

      // Validate each record
      records.forEach(record => {
        const expected = expectedRecords.find(e => 
          new Date(e.date).toDateString() === new Date(record.date).toDateString()
        );

        if (expected) {
          // Check clock-in time
          if (record.clockIn && expected.clockIn) {
            const actualTime = new Date(record.clockIn).getTime();
            const expectedTime = new Date(expected.clockIn).getTime();
            if (Math.abs(actualTime - expectedTime) > 60000) { // 1 minute tolerance
              validation.mismatches.push({
                date: record.date,
                field: 'clockIn',
                expected: expected.clockIn,
                actual: record.clockIn
              });
            }
          }

          // Check late arrival tracking
          if (record.lateArrivalTracking && record.lateArrivalTracking.isLate) {
            const monthKey = new Date(record.date).toISOString().substring(0, 7);
            validation.monthlyLateCounts[monthKey] = 
              (validation.monthlyLateCounts[monthKey] || 0) + 1;
          }
        }
      });

      return validation;
    } catch (error) {
      TestUtils.log(`Error validating attendance data: ${error.message}`, 'error');
      return null;
    }
  }
}

// Test execution class
class AttendanceFlowTester {
  constructor() {
    this.adminToken = null;
    this.employeeTokens = {};
    this.testResults = [];
  }

  async initialize() {
    TestUtils.log('Initializing comprehensive attendance flow test...');
    
    // Connect to database
    const dbConnected = await DatabaseUtils.connect();
    if (!dbConnected) {
      throw new Error('Database connection failed');
    }

    // Get employee accounts
    const employees = await DatabaseUtils.getEmployeeAccounts();
    if (employees.length === 0) {
      throw new Error('No employee accounts found');
    }

    // Store employee credentials for testing
    testData.employeeCredentials = employees.map(emp => ({
      email: emp.email,
      password: 'password123', // Default password for test accounts
      firstName: emp.profile?.firstName || 'Unknown',
      lastName: emp.profile?.lastName || 'User',
      role: emp.role,
      isActive: emp.status === 'active',
      department: emp.employment?.department || 'Operations',
      id: emp._id
    }));

    TestUtils.log(`Found ${employees.length} employee accounts for testing`);
    
    // Authenticate admin
    await this.authenticateAdmin();
    
    TestUtils.log('Test initialization completed');
  }

  async authenticateAdmin() {
    TestUtils.log('Authenticating admin user...');
    
    const response = await TestUtils.makeRequest(
      'POST',
      '/api/auth/login',
      testData.adminCredentials
    );

    if (response.success) {
      this.adminToken = response.data.token;
      TestUtils.log('Admin authentication successful');
      return true;
    } else {
      TestUtils.log(`Admin authentication failed: ${response.error}`, 'error');
      return false;
    }
  }

  async authenticateEmployee(employee) {
    TestUtils.log(`Authenticating employee: ${employee.email}`);
    
    const response = await TestUtils.makeRequest(
      'POST',
      '/api/auth/login',
      { email: employee.email, password: employee.password }
    );

    if (response.success) {
      this.employeeTokens[employee.email] = response.data.token;
      TestUtils.log(`Employee ${employee.email} authentication successful`);
      return true;
    } else {
      TestUtils.log(`Employee ${employee.email} authentication failed: ${response.error}`, 'error');
      return false;
    }
  }

  async executePhase1() {
    TestUtils.log('=== PHASE 1: Account Setup and Initial State ===', 'test');
    
    const results = { phase: 'Phase 1', tests: [] };

    // Test 1.1: Database Exploration
    TestUtils.log('Test 1.1: Database Exploration');
    const employees = await DatabaseUtils.getEmployeeAccounts();
    results.tests.push({
      name: 'Database Exploration',
      status: employees.length > 0 ? 'PASS' : 'FAIL',
      details: `Found ${employees.length} employee accounts`
    });

    // Test 1.2: Admin Authentication
    TestUtils.log('Test 1.2: Admin Authentication');
    const adminAuth = await this.authenticateAdmin();
    results.tests.push({
      name: 'Admin Authentication',
      status: adminAuth ? 'PASS' : 'FAIL',
      details: adminAuth ? 'Admin login successful' : 'Admin login failed'
    });

    // Test 1.3: Employee Authentication
    TestUtils.log('Test 1.3: Employee Authentication');
    const testEmployee = testData.employeeCredentials[0];
    if (testEmployee) {
      const empAuth = await this.authenticateEmployee(testEmployee);
      results.tests.push({
        name: 'Employee Authentication',
        status: empAuth ? 'PASS' : 'FAIL',
        details: empAuth ? `Employee ${testEmployee.email} login successful` : 'Employee login failed'
      });
    }

    this.testResults.push(results);
    return results;
  }

  async executePhase2() {
    TestUtils.log('=== PHASE 2: Normal Attendance Flow Testing ===', 'test');
    
    const results = { phase: 'Phase 2', tests: [] };
    const testEmployee = testData.employeeCredentials[0];
    
    if (!testEmployee) {
      TestUtils.log('No test employee available for Phase 2', 'error');
      return results;
    }

    // Test 2.1: Day Shift Testing
    TestUtils.log('Test 2.1: Day Shift Testing');
    const dayShiftResult = await this.testDayShift(testEmployee);
    results.tests.push(dayShiftResult);

    // Test 2.2: Night Shift Testing
    TestUtils.log('Test 2.2: Night Shift Testing');
    const nightShiftResult = await this.testNightShift(testEmployee);
    results.tests.push(nightShiftResult);

    this.testResults.push(results);
    return results;
  }

  async testDayShift(employee) {
    const testDate = TestUtils.generateTestDate(testData.dates.today, 10, 0); // 10:00 AM (30 min late)
    const expectedLate = TestUtils.calculateExpectedLateMinutes(
      testDate, 
      testData.shiftTimes.dayShift.start, 
      testData.shiftTimes.dayShift.gracePeriod
    );

    TestUtils.log(`Testing day shift clock-in at ${testDate.toISOString()} (Expected late: ${expectedLate} minutes)`);

    // Clock in
    const clockInResponse = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: testDate.toISOString() },
      this.employeeTokens[employee.email]
    );

    let warnings = [];
    if (clockInResponse.success && clockInResponse.data.warnings) {
      warnings = clockInResponse.data.warnings;
    }

    // Clock out after 8 hours
    const clockOutTime = TestUtils.generateTestDate(testDate, 18, 45); // 6:45 PM
    await TestUtils.delay(1000); // Small delay

    const clockOutResponse = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-out',
      { timestamp: clockOutTime.toISOString() },
      this.employeeTokens[employee.email]
    );

    const status = clockInResponse.success && clockOutResponse.success ? 'PASS' : 'FAIL';
    
    return {
      name: 'Day Shift Testing',
      status,
      details: `Clock-in: ${clockInResponse.success ? 'SUCCESS' : 'FAILED'}, Clock-out: ${clockOutResponse.success ? 'SUCCESS' : 'FAILED'}`,
      warnings,
      expectedLateMinutes: expectedLate,
      actualResponses: { clockIn: clockInResponse, clockOut: clockOutResponse }
    };
  }

  async testNightShift(employee) {
    const testDate = TestUtils.generateTestDate(testData.dates.today, 20, 0); // 8:00 PM (1 hour late)
    const expectedLate = TestUtils.calculateExpectedLateMinutes(
      testDate, 
      testData.shiftTimes.nightShift.start, 
      testData.shiftTimes.nightShift.gracePeriod
    );

    TestUtils.log(`Testing night shift clock-in at ${testDate.toISOString()} (Expected late: ${expectedLate} minutes)`);

    // Clock in
    const clockInResponse = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: testDate.toISOString() },
      this.employeeTokens[employee.email]
    );

    let warnings = [];
    if (clockInResponse.success && clockInResponse.data.warnings) {
      warnings = clockInResponse.data.warnings;
    }

    // Clock out after 8 hours (next day)
    const clockOutTime = new Date(testDate.getTime() + 8.5 * 60 * 60 * 1000); // 8.5 hours later
    await TestUtils.delay(1000);

    const clockOutResponse = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-out',
      { timestamp: clockOutTime.toISOString() },
      this.employeeTokens[employee.email]
    );

    const status = clockInResponse.success && clockOutResponse.success ? 'PASS' : 'FAIL';
    
    return {
      name: 'Night Shift Testing',
      status,
      details: `Clock-in: ${clockInResponse.success ? 'SUCCESS' : 'FAILED'}, Clock-out: ${clockOutResponse.success ? 'SUCCESS' : 'FAILED'}`,
      warnings,
      expectedLateMinutes: expectedLate,
      actualResponses: { clockIn: clockInResponse, clockOut: clockOutResponse }
    };
  }

  async executePhase3() {
    TestUtils.log('=== PHASE 3: Warning System Deep Testing ===', 'test');
    
    const results = { phase: 'Phase 3', tests: [] };
    const testEmployee = testData.employeeCredentials[0];
    
    if (!testEmployee) {
      TestUtils.log('No test employee available for Phase 3', 'error');
      return results;
    }

    // Test 3.1: Late Arrival Warning Progression
    TestUtils.log('Test 3.1: Late Arrival Warning Progression');
    const warningProgression = await this.testWarningProgression(testEmployee);
    results.tests.push(warningProgression);

    // Test 3.2: Salary Deduction Testing
    TestUtils.log('Test 3.2: Salary Deduction Testing');
    const salaryDeduction = await this.testSalaryDeduction(testEmployee);
    results.tests.push(salaryDeduction);

    this.testResults.push(results);
    return results;
  }

  async testWarningProgression(employee) {
    const warnings = [];
    const testResults = [];

    // Simulate multiple late arrivals to test warning progression
    for (let i = 1; i <= 4; i++) {
      const testDate = TestUtils.generateTestDate(
        new Date(testData.dates.today.getTime() + i * 24 * 60 * 60 * 1000), 
        10, 
        30 + i * 5 // Progressively later
      );

      TestUtils.log(`Testing late arrival #${i} at ${testDate.toISOString()}`);

      const response = await TestUtils.makeRequest(
        'POST',
        '/api/attendance/clock-in',
        { timestamp: testDate.toISOString() },
        this.employeeTokens[employee.email]
      );

      if (response.success) {
        warnings.push(...(response.data.warnings || []));
        testResults.push({
          arrivalNumber: i,
          warnings: response.data.warnings || [],
          monthlyLateCount: response.data.monthlyLateCount,
          salaryDeductionActive: response.data.salaryDeductionActive
        });

        // Clock out to complete the attendance
        const clockOutTime = new Date(testDate.getTime() + 8 * 60 * 60 * 1000);
        await TestUtils.makeRequest(
          'POST',
          '/api/attendance/clock-out',
          { timestamp: clockOutTime.toISOString() },
          this.employeeTokens[employee.email]
        );
      }

      await TestUtils.delay(500);
    }

    return {
      name: 'Warning Progression Testing',
      status: warnings.length > 0 ? 'PASS' : 'FAIL',
      details: `Generated ${warnings.length} warnings across 4 late arrivals`,
      warnings,
      progressionResults: testResults
    };
  }

  async testSalaryDeduction(employee) {
    // This test would require setting up specific scenarios to trigger salary deduction
    // For now, we'll test the salary deduction calculation endpoint
    
    const response = await TestUtils.makeRequest(
      'GET',
      '/api/attendance/late-arrival-summary',
      null,
      this.employeeTokens[employee.email]
    );

    const status = response.success ? 'PASS' : 'FAIL';
    
    return {
      name: 'Salary Deduction Testing',
      status,
      details: response.success ? 'Salary deduction data retrieved' : 'Failed to get salary deduction data',
      salaryData: response.success ? response.data : null
    };
  }

  async executePhase4() {
    TestUtils.log('=== PHASE 4: Old Date Testing ===', 'test');
    
    const results = { phase: 'Phase 4', tests: [] };
    const testEmployee = testData.employeeCredentials[0];
    
    if (!testEmployee) {
      TestUtils.log('No test employee available for Phase 4', 'error');
      return results;
    }

    // Test 4.1: Historical Date Clock-In
    TestUtils.log('Test 4.1: Historical Date Clock-In');
    const historicalDate = await this.testHistoricalDate(employee);
    results.tests.push(historicalDate);

    // Test 4.2: Cross-Month Testing
    TestUtils.log('Test 4.2: Cross-Month Testing');
    const crossMonth = await this.testCrossMonth(employee);
    results.tests.push(crossMonth);

    this.testResults.push(results);
    return results;
  }

  async testHistoricalDate(employee) {
    const testDate = TestUtils.generateTestDate(testData.dates.lastWeek, 10, 15); // Last week at 10:15 AM

    TestUtils.log(`Testing historical date clock-in: ${testDate.toISOString()}`);

    const response = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: testDate.toISOString() },
      this.employeeTokens[employee.email]
    );

    // Clock out to complete the attendance
    if (response.success) {
      const clockOutTime = new Date(testDate.getTime() + 8 * 60 * 60 * 1000);
      await TestUtils.makeRequest(
        'POST',
        '/api/attendance/clock-out',
        { timestamp: clockOutTime.toISOString() },
        this.employeeTokens[employee.email]
      );
    }

    const status = response.success ? 'PASS' : 'FAIL';
    
    return {
      name: 'Historical Date Testing',
      status,
      details: response.success ? 'Historical date clock-in successful' : 'Historical date clock-in failed',
      testDate: testDate.toISOString(),
      response: response
    };
  }

  async testCrossMonth(employee) {
    const testDate = TestUtils.generateTestDate(testData.dates.lastMonth, 10, 0); // Last month

    TestUtils.log(`Testing cross-month clock-in: ${testDate.toISOString()}`);

    const response = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: testDate.toISOString() },
      this.employeeTokens[employee.email]
    );

    // Clock out to complete the attendance
    if (response.success) {
      const clockOutTime = new Date(testDate.getTime() + 8 * 60 * 60 * 1000);
      await TestUtils.makeRequest(
        'POST',
        '/api/attendance/clock-out',
        { timestamp: clockOutTime.toISOString() },
        this.employeeTokens[employee.email]
      );
    }

    const status = response.success ? 'PASS' : 'FAIL';
    
    return {
      name: 'Cross-Month Testing',
      status,
      details: response.success ? 'Cross-month clock-in successful' : 'Cross-month clock-in failed',
      testDate: testDate.toISOString(),
      response: response
    };
  }

  async executePhase5() {
    TestUtils.log('=== PHASE 5: Edge Case Testing ===', 'test');
    
    const results = { phase: 'Phase 5', tests: [] };
    const testEmployee = testData.employeeCredentials[0];
    
    if (!testEmployee) {
      TestUtils.log('No test employee available for Phase 5', 'error');
      return results;
    }

    // Test 5.1: Boundary Time Testing
    TestUtils.log('Test 5.1: Boundary Time Testing');
    const boundaryTime = await this.testBoundaryTime(employee);
    results.tests.push(boundaryTime);

    // Test 5.2: Duplicate Prevention Testing
    TestUtils.log('Test 5.2: Duplicate Prevention Testing');
    const duplicatePrevention = await this.testDuplicatePrevention(employee);
    results.tests.push(duplicatePrevention);

    // Test 5.3: Clock-Out Without Clock-In Testing
    TestUtils.log('Test 5.3: Clock-Out Without Clock-In Testing');
    const clockOutWithoutClockIn = await this.testClockOutWithoutClockIn(employee);
    results.tests.push(clockOutWithoutClockIn);

    this.testResults.push(results);
    return results;
  }

  async testBoundaryTime(employee) {
    // Test grace period boundary (exactly 15 minutes late)
    const testDate = TestUtils.generateTestDate(testData.dates.today, 9, 45); // 9:45 AM (15 minutes late)

    TestUtils.log(`Testing boundary time clock-in: ${testDate.toISOString()}`);

    const response = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: testDate.toISOString() },
      this.employeeTokens[employee.email]
    );

    // Clock out to complete
    if (response.success) {
      const clockOutTime = new Date(testDate.getTime() + 8 * 60 * 60 * 1000);
      await TestUtils.makeRequest(
        'POST',
        '/api/attendance/clock-out',
        { timestamp: clockOutTime.toISOString() },
        this.employeeTokens[employee.email]
      );
    }

    const status = response.success ? 'PASS' : 'FAIL';
    
    return {
      name: 'Boundary Time Testing',
      status,
      details: response.success ? 'Boundary time clock-in successful' : 'Boundary time clock-in failed',
      testDate: testDate.toISOString(),
      response: response
    };
  }

  async testDuplicatePrevention(employee) {
    const testDate = TestUtils.generateTestDate(testData.dates.today, 10, 0);

    // First clock-in
    const firstResponse = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: testDate.toISOString() },
      this.employeeTokens[employee.email]
    );

    // Second clock-in (should fail)
    const secondResponse = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-in',
      { timestamp: new Date(testDate.getTime() + 60000).toISOString() }, // 1 minute later
      this.employeeTokens[employee.email]
    );

    // Clean up - clock out
    if (firstResponse.success) {
      const clockOutTime = new Date(testDate.getTime() + 8 * 60 * 60 * 1000);
      await TestUtils.makeRequest(
        'POST',
        '/api/attendance/clock-out',
        { timestamp: clockOutTime.toISOString() },
        this.employeeTokens[employee.email]
      );
    }

    const status = !secondResponse.success ? 'PASS' : 'FAIL'; // Second should fail
    
    return {
      name: 'Duplicate Prevention Testing',
      status,
      details: !secondResponse.success ? 'Duplicate prevention working' : 'Duplicate prevention failed',
      firstResponse: firstResponse.success,
      secondResponse: secondResponse.success
    };
  }

  async testClockOutWithoutClockIn(employee) {
    const response = await TestUtils.makeRequest(
      'POST',
      '/api/attendance/clock-out',
      { timestamp: new Date().toISOString() },
      this.employeeTokens[employee.email]
    );

    const status = !response.success ? 'PASS' : 'FAIL'; // Should fail
    
    return {
      name: 'Clock-Out Without Clock-In Testing',
      status,
      details: !response.success ? 'Properly prevented clock-out without clock-in' : 'Failed to prevent invalid clock-out',
      response: response
    };
  }

  async executePhase6() {
    TestUtils.log('=== PHASE 6: UI/UX Testing ===', 'test');
    
    const results = { phase: 'Phase 6', tests: [] };

    // Test 6.1: Real-Time Updates
    TestUtils.log('Test 6.1: Real-Time Updates');
    const realTimeUpdates = await this.testRealTimeUpdates();
    results.tests.push(realTimeUpdates);

    // Test 6.2: API Response Times
    TestUtils.log('Test 6.2: API Response Times');
    const responseTimes = await this.testAPIResponseTimes();
    results.tests.push(responseTimes);

    this.testResults.push(results);
    return results;
  }

  async testRealTimeUpdates() {
    const startTime = Date.now();
    
    // Test dashboard data retrieval
    const response = await TestUtils.makeRequest(
      'GET',
      '/api/attendance/dashboard',
      null,
      this.adminToken
    );

    const endTime = Date.now();
    const responseTime = endTime - startTime;

    const status = response.success && responseTime < 2000 ? 'PASS' : 'FAIL';
    
    return {
      name: 'Real-Time Updates Testing',
      status,
      details: `Dashboard data retrieved in ${responseTime}ms`,
      responseTime,
      response: response
    };
  }

  async testAPIResponseTimes() {
    const endpoints = [
      '/api/auth/login',
      '/api/attendance/dashboard',
      '/api/attendance/late-arrival-analytics'
    ];

    const results = [];
    let allFast = true;

    for (const endpoint of endpoints) {
      const startTime = Date.now();
      
      let response;
      if (endpoint === '/api/auth/login') {
        response = await TestUtils.makeRequest('POST', endpoint, testData.adminCredentials);
      } else {
        response = await TestUtils.makeRequest('GET', endpoint, null, this.adminToken);
      }

      const endTime = Date.now();
      const responseTime = endTime - startTime;

      results.push({
        endpoint,
        responseTime,
        success: response.success
      });

      if (responseTime > 2000) {
        allFast = false;
      }
    }

    return {
      name: 'API Response Times Testing',
      status: allFast ? 'PASS' : 'FAIL',
      details: `Tested ${endpoints.length} endpoints`,
      results
    };
  }

  async generateTestReport() {
    TestUtils.log('Generating comprehensive test report...');

    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        totalPhases: this.testResults.length,
        totalTests: this.testResults.reduce((sum, phase) => sum + phase.tests.length, 0),
        passedTests: this.testResults.reduce((sum, phase) => 
          sum + phase.tests.filter(test => test.status === 'PASS').length, 0),
        failedTests: this.testResults.reduce((sum, phase) => 
          sum + phase.tests.filter(test => test.status === 'FAIL').length, 0)
      },
      phases: this.testResults,
      warnings: config.testResults.warnings,
      errors: config.testResults.errors,
      details: config.testResults.details
    };

    // Save report to file
    const reportPath = path.join(__dirname, 'comprehensive-attendance-test-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    TestUtils.log(`Test report saved to: ${reportPath}`);
    
    // Print summary
    console.log('\n=== COMPREHENSIVE ATTENDANCE FLOW TEST SUMMARY ===');
    console.log(`Total Phases: ${report.summary.totalPhases}`);
    console.log(`Total Tests: ${report.summary.totalTests}`);
    console.log(`Passed: ${report.summary.passedTests}`);
    console.log(`Failed: ${report.summary.failedTests}`);
    console.log(`Success Rate: ${((report.summary.passedTests / report.summary.totalTests) * 100).toFixed(2)}%`);
    
    if (report.summary.failedTests > 0) {
      console.log('\nFAILED TESTS:');
      this.testResults.forEach(phase => {
        phase.tests.forEach(test => {
          if (test.status === 'FAIL') {
            console.log(`- ${phase.phase}: ${test.name}`);
          }
        });
      });
    }

    return report;
  }

  async runAllTests() {
    try {
      await this.initialize();
      
      // Execute all phases
      await this.executePhase1();
      await this.executePhase2();
      await this.executePhase3();
      await this.executePhase4();
      await this.executePhase5();
      await this.executePhase6();
      
      // Generate final report
      const report = await this.generateTestReport();
      
      return report;
    } catch (error) {
      TestUtils.log(`Test execution failed: ${error.message}`, 'error');
      throw error;
    } finally {
      // Close database connection
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.close();
        TestUtils.log('Database connection closed');
      }
    }
  }
}

// Main execution
async function main() {
  const tester = new AttendanceFlowTester();
  
  try {
    const report = await tester.runAllTests();
    console.log('\nComprehensive attendance flow testing completed!');
    process.exit(report.summary.failedTests > 0 ? 1 : 0);
  } catch (error) {
    console.error('Test execution failed:', error);
    process.exit(1);
  }
}

// Export for use as module
module.exports = {
  AttendanceFlowTester,
  TestUtils,
  DatabaseUtils,
  config,
  testData
};

// Run if executed directly
if (require.main === module) {
  main();
}
