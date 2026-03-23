// Enhanced Leave Workflow Test Script
// Tests all scenarios: Employee → Manager → HR, Manager → HR, Admin Override, Final Approval Authority

const axios = require('axios');

// Configuration
const API_BASE = process.env.API_BASE || 'http://localhost:5000/api';
const DEMO_MODE = process.env.DEMO_MODE || 'true';

// Test Users
const USERS = {
  admin: { email: 'admin@hrflow.com', password: 'password123' },
  hr: { email: 'hr.manager@hrflow.com', password: 'password123' },
  manager: { email: 'team.lead@hrflow.com', password: 'password123' },
  employee: { email: 'developer1@hrflow.com', password: 'password123' },
  salesManager: { email: 'manager.sales@hrflow.com', password: 'password123' },
  marketingManager: { email: 'manager.marketing@hrflow.com', password: 'password123' }
};

// Test Data
const TEST_LEAVE_REQUESTS = {
  employeeToManager: {
    type: 'annual',
    startDate: '2024-12-20',
    endDate: '2024-12-23',
    reason: 'Test employee annual leave request'
  },
  managerToHR: {
    type: 'annual',
    startDate: '2024-12-25',
    endDate: '2024-12-27',
    reason: 'Test manager annual leave request'
  },
  sickLeave: {
    type: 'sick',
    startDate: '2024-12-15',
    endDate: '2024-12-16',
    reason: 'Test sick leave request'
  },
  urgentLeave: {
    type: 'personal',
    startDate: '2024-12-10',
    endDate: '2024-12-11',
    reason: 'Test urgent personal leave'
  }
};

class EnhancedLeaveWorkflowTester {
  constructor() {
    this.tokens = {};
    this.testResults = [];
    this.createdLeaveIds = [];
  }

  // Helper method to log test results
  logTest(testName, passed, details = '') {
    const result = {
      test: testName,
      passed,
      details,
      timestamp: new Date().toISOString()
    };
    this.testResults.push(result);
    console.log(`${passed ? '✅' : '❌'} ${testName}${details ? ': ' + details : ''}`);
  }

  // Helper method to make authenticated requests
  async authenticate(role) {
    try {
      const response = await axios.post(`${API_BASE}/auth/login`, USERS[role]);
      this.tokens[role] = response.data.token;
      console.log(`🔐 Authenticated as ${role}`);
      return response.data.token;
    } catch (error) {
      console.error(`❌ Failed to authenticate as ${role}:`, error.response?.data || error.message);
      return null;
    }
  }

  // Helper method to make authenticated API calls
  async apiCall(method, endpoint, data = null, role = 'admin') {
    const token = this.tokens[role];
    if (!token) {
      await this.authenticate(role);
    }

    const config = {
      method,
      url: `${API_BASE}${endpoint}`,
      headers: {
        'Authorization': `Bearer ${this.tokens[role]}`,
        'Content-Type': 'application/json'
      }
    };

    if (data) {
      config.data = data;
    }

    try {
      const response = await axios(config);
      return response.data;
    } catch (error) {
      console.error(`API Error (${method} ${endpoint}):`, error.response?.data || error.message);
      throw error;
    }
  }

  // Test 1: Employee creates leave request
  async testEmployeeLeaveRequest() {
    try {
      const leaveData = TEST_LEAVE_REQUESTS.employeeToManager;
      const response = await this.apiCall('POST', '/leave', leaveData, 'employee');
      
      this.createdLeaveIds.push(response.leave._id);
      
      const success = response.leave && response.leave.status === 'pending' && response.leave.currentApprovalStage === 'manager';
      this.logTest('Employee Leave Request Creation', success, 
        success ? `Created leave ${response.leave._id}` : 'Failed to create leave with proper status');
      
      return response.leave;
    } catch (error) {
      this.logTest('Employee Leave Request Creation', false, error.message);
      return null;
    }
  }

  // Test 2: Manager creates leave request
  async testManagerLeaveRequest() {
    try {
      const leaveData = TEST_LEAVE_REQUESTS.managerToHR;
      const response = await this.apiCall('POST', '/leave', leaveData, 'manager');
      
      this.createdLeaveIds.push(response.leave._id);
      
      const success = response.leave && response.leave.status === 'pending';
      this.logTest('Manager Leave Request Creation', success, 
        success ? `Created leave ${response.leave._id}` : 'Failed to create manager leave');
      
      return response.leave;
    } catch (error) {
      this.logTest('Manager Leave Request Creation', false, error.message);
      return null;
    }
  }

  // Test 3: Traditional Manager Approval
  async testManagerApproval(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/approve`, {
        notes: 'Manager approval test'
      }, 'manager');
      
      const success = response.leave && response.leave.managerApproval.status === 'approved' && 
                     response.leave.currentApprovalStage === 'hr';
      
      this.logTest('Traditional Manager Approval', success, 
        success ? 'Manager approved, moved to HR stage' : 'Manager approval failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('Traditional Manager Approval', false, error.message);
      return null;
    }
  }

  // Test 4: HR Final Approval (Traditional)
  async testHRFinalApproval(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/approve`, {
        notes: 'HR final approval test'
      }, 'hr');
      
      const success = response.leave && response.leave.status === 'approved' && 
                     response.leave.currentApprovalStage === 'completed';
      
      this.logTest('Traditional HR Final Approval', success, 
        success ? 'HR gave final approval, request completed' : 'HR final approval failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('Traditional HR Final Approval', false, error.message);
      return null;
    }
  }

  // Test 5: HR Direct Final Approval (New Feature)
  async testHRDirectFinalApproval(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/approve`, {
        notes: 'HR direct final approval test',
        finalApproval: true
      }, 'hr');
      
      const success = response.leave && response.leave.status === 'approved' && 
                     response.leave.currentApprovalStage === 'completed' &&
                     response.leave.managerApproval.status === 'approved'; // Should be auto-approved
      
      this.logTest('HR Direct Final Approval', success, 
        success ? 'HR gave direct final approval, manager auto-approved' : 'HR direct final approval failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('HR Direct Final Approval', false, error.message);
      return null;
    }
  }

  // Test 6: Admin Direct Final Approval
  async testAdminDirectFinalApproval(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/approve`, {
        notes: 'Admin direct final approval test',
        finalApproval: true
      }, 'admin');
      
      const success = response.leave && response.leave.status === 'approved' && 
                     response.leave.currentApprovalStage === 'completed' &&
                     response.leave.managerApproval.status === 'approved' &&
                     response.leave.hrApproval.status === 'approved';
      
      this.logTest('Admin Direct Final Approval', success, 
        success ? 'Admin gave direct final approval, all stages approved' : 'Admin direct final approval failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('Admin Direct Final Approval', false, error.message);
      return null;
    }
  }

  // Test 7: Admin Override to Manager Stage
  async testAdminOverrideManager(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/approve`, {
        notes: 'Admin override to manager stage',
        overrideStage: 'manager'
      }, 'admin');
      
      const success = response.leave && response.leave.managerApproval.status === 'approved' && 
                     response.leave.currentApprovalStage === 'hr';
      
      this.logTest('Admin Override to Manager Stage', success, 
        success ? 'Admin overrode to manager stage' : 'Admin override failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('Admin Override to Manager Stage', false, error.message);
      return null;
    }
  }

  // Test 8: Manager Final Approval
  async testManagerFinalApproval(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/approve`, {
        notes: 'Manager final approval test',
        finalApproval: true
      }, 'manager');
      
      const success = response.leave && response.leave.status === 'approved' && 
                     response.leave.currentApprovalStage === 'completed' &&
                     response.leave.hrApproval.status === 'approved'; // Should be auto-approved
      
      this.logTest('Manager Final Approval', success, 
        success ? 'Manager gave final approval, HR auto-approved' : 'Manager final approval failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('Manager Final Approval', false, error.message);
      return null;
    }
  }

  // Test 9: HR Direct Final Rejection
  async testHRDirectFinalRejection(leaveId) {
    try {
      const response = await this.apiCall('PUT', `/leave/${leaveId}/reject`, {
        rejectionReason: 'HR direct final rejection test',
        finalRejection: true
      }, 'hr');
      
      const success = response.leave && response.leave.status === 'rejected' && 
                     response.leave.currentApprovalStage === 'completed';
      
      this.logTest('HR Direct Final Rejection', success, 
        success ? 'HR gave direct final rejection' : 'HR direct final rejection failed');
      
      return response.leave;
    } catch (error) {
      this.logTest('HR Direct Final Rejection', false, error.message);
      return null;
    }
  }

  // Test 10: Get Pending Approvals by Role
  async testPendingApprovalsByRole() {
    try {
      // Test admin view of all pending
      const adminResponse = await this.apiCall('GET', '/leave/pending-approval?stage=all', null, 'admin');
      
      // Test HR view of all pending  
      const hrResponse = await this.apiCall('GET', '/leave/pending-approval?stage=all', null, 'hr');
      
      // Test manager view of manager pending
      const managerResponse = await this.apiCall('GET', '/leave/pending-approval?stage=manager', null, 'manager');
      
      const success = adminResponse.leaves && hrResponse.leaves && managerResponse.leaves;
      
      this.logTest('Pending Approvals by Role', success, 
        success ? `Admin: ${adminResponse.leaves.length}, HR: ${hrResponse.leaves.length}, Manager: ${managerResponse.leaves.length}` : 'Failed to get pending approvals');
      
      return { adminResponse, hrResponse, managerResponse };
    } catch (error) {
      this.logTest('Pending Approvals by Role', false, error.message);
      return null;
    }
  }

  // Test 11: Approval History Tracking
  async testApprovalHistory(leaveId) {
    try {
      const response = await this.apiCall('GET', `/leave/approval-history/${leaveId}`);
      
      const success = response.leave && response.leave.approvalHistory && 
                     response.leave.approvalHistory.length > 0;
      
      this.logTest('Approval History Tracking', success, 
        success ? `Found ${response.leave.approvalHistory.length} approval history entries` : 'No approval history found');
      
      return response.leave;
    } catch (error) {
      this.logTest('Approval History Tracking', false, error.message);
      return null;
    }
  }

  // Main test runner
  async runAllTests() {
    console.log('🚀 Starting Enhanced Leave Workflow Tests...\n');

    // Authenticate all users
    console.log('🔐 Authenticating users...');
    await Promise.all(['admin', 'hr', 'manager', 'employee'].map(role => this.authenticate(role)));

    // Test 1: Employee creates leave request
    console.log('\n📝 Testing Employee Leave Request...');
    const employeeLeave = await this.testEmployeeLeaveRequest();

    // Test 2: Manager creates leave request
    console.log('\n📝 Testing Manager Leave Request...');
    const managerLeave = await this.testManagerLeaveRequest();

    // Test 3: Traditional Manager Approval
    if (employeeLeave) {
      console.log('\n✅ Testing Traditional Manager Approval...');
      await this.testManagerApproval(employeeLeave._id);
    }

    // Test 4: Traditional HR Final Approval
    if (employeeLeave) {
      console.log('\n✅ Testing Traditional HR Final Approval...');
      await this.testHRFinalApproval(employeeLeave._id);
    }

    // Test 5: HR Direct Final Approval (New Feature)
    console.log('\n🆕 Testing HR Direct Final Approval...');
    const hrDirectLeave = await this.testEmployeeLeaveRequest();
    if (hrDirectLeave) {
      await this.testHRDirectFinalApproval(hrDirectLeave._id);
    }

    // Test 6: Admin Direct Final Approval
    console.log('\n👑 Testing Admin Direct Final Approval...');
    const adminDirectLeave = await this.testEmployeeLeaveRequest();
    if (adminDirectLeave) {
      await this.testAdminDirectFinalApproval(adminDirectLeave._id);
    }

    // Test 7: Admin Override to Manager Stage
    console.log('\n🔄 Testing Admin Override to Manager Stage...');
    const adminOverrideLeave = await this.testEmployeeLeaveRequest();
    if (adminOverrideLeave) {
      await this.testAdminOverrideManager(adminOverrideLeave._id);
    }

    // Test 8: Manager Final Approval
    console.log('\n🎯 Testing Manager Final Approval...');
    const managerFinalLeave = await this.testEmployeeLeaveRequest();
    if (managerFinalLeave) {
      await this.testManagerFinalApproval(managerFinalLeave._id);
    }

    // Test 9: HR Direct Final Rejection
    console.log('\n❌ Testing HR Direct Final Rejection...');
    const hrRejectLeave = await this.testEmployeeLeaveRequest();
    if (hrRejectLeave) {
      await this.testHRDirectFinalRejection(hrRejectLeave._id);
    }

    // Test 10: Get Pending Approvals by Role
    console.log('\n📋 Testing Pending Approvals by Role...');
    await this.testPendingApprovalsByRole();

    // Test 11: Approval History Tracking
    if (this.createdLeaveIds.length > 0) {
      console.log('\n📜 Testing Approval History Tracking...');
      await this.testApprovalHistory(this.createdLeaveIds[0]);
    }

    // Print summary
    this.printSummary();
  }

  // Print test summary
  printSummary() {
    console.log('\n📊 Test Summary:');
    console.log('='.repeat(50));
    
    const passed = this.testResults.filter(r => r.passed).length;
    const failed = this.testResults.filter(r => !r.passed).length;
    const total = this.testResults.length;
    
    console.log(`Total Tests: ${total}`);
    console.log(`Passed: ${passed} ✅`);
    console.log(`Failed: ${failed} ❌`);
    console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
    
    if (failed > 0) {
      console.log('\n❌ Failed Tests:');
      this.testResults.filter(r => !r.passed).forEach(test => {
        console.log(`  - ${test.test}: ${test.details}`);
      });
    }
    
    console.log('\n🎯 Enhanced Leave Workflow Features Tested:');
    console.log('  ✅ Traditional Employee → Manager → HR workflow');
    console.log('  ✅ Manager → HR workflow');
    console.log('  🆕 HR Direct Final Approval (bypass manager)');
    console.log('  🆕 Admin Direct Final Approval');
    console.log('  🆕 Manager Final Approval (with HR auto-approval)');
    console.log('  🔄 Admin Override capabilities');
    console.log('  ❌ HR Direct Final Rejection');
    console.log('  📋 Role-based pending approvals');
    console.log('  📜 Approval history tracking');
    
    console.log('\n🏆 Test Complete!');
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const tester = new EnhancedLeaveWorkflowTester();
  tester.runAllTests().catch(console.error);
}

module.exports = EnhancedLeaveWorkflowTester;
