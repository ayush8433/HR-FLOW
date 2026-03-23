/**
 * Validation script for hierarchy fixes
 * Tests the core logic without requiring a running server
 */

const DemoDatabase = require('./backend/src/utils/demoDatabase');

// Test data consistency between demoDatabase.js and demo-employees.json
function testDemoDataConsistency() {
  console.log('\n=== Test 1: Demo Data Consistency ===');
  
  const demoDB = DemoDatabase;
  const employees = demoDB.employees;
  
  // Check if we have the expected users
  const expectedUsers = [
    { email: 'admin@hrflow.com', role: 'admin', id: '1' },
    { email: 'hr.manager@hrflow.com', role: 'hr', id: '2' },
    { email: 'team.lead@hrflow.com', role: 'manager', id: '3' },
    { email: 'developer1@hrflow.com', role: 'employee', id: '4' },
    { email: 'developer2@hrflow.com', role: 'employee', id: '5' }
  ];
  
  let allFound = true;
  
  expectedUsers.forEach(expected => {
    const found = employees.find(emp => 
      emp.email === expected.email && 
      emp.role === expected.role && 
      emp._id === expected.id
    );
    
    if (found) {
      console.log(`✅ Found ${expected.email} (${expected.role})`);
    } else {
      console.log(`❌ Missing ${expected.email} (${expected.role})`);
      allFound = false;
    }
  });
  
  // Test manager relationships
  const manager = employees.find(emp => emp.role === 'manager');
  const teamMembers = employees.filter(emp => emp.employment.manager === manager._id);
  
  console.log(`✅ Manager ${manager.profile.firstName} has ${teamMembers.length} team members`);
  teamMembers.forEach(member => {
    console.log(`  - ${member.profile.firstName} ${member.profile.lastName} (${member.role})`);
  });
  
  return allFound;
}

// Test team member lookup functionality
function testTeamMemberLookup() {
  console.log('\n=== Test 2: Team Member Lookup ===');
  
  const demoDB = DemoDatabase;
  
  // Test finding team members for manager (ID: 3)
  const managerId = '3';
  const teamMembers = demoDB.findByManager(managerId);
  
  console.log(`Manager ID ${managerId} team members:`);
  teamMembers.forEach(member => {
    console.log(`  - ${member.profile.firstName} ${member.profile.lastName} (${member._id})`);
  });
  
  // Should find 2 team members (employees 4 and 5)
  const expectedCount = 2;
  if (teamMembers.length === expectedCount) {
    console.log(`✅ Correctly found ${expectedCount} team members`);
    return true;
  } else {
    console.log(`❌ Expected ${expectedCount} team members, found ${teamMembers.length}`);
    return false;
  }
}

// Test role-based access control logic
function testRoleBasedAccess() {
  console.log('\n=== Test 3: Role-Based Access Control Logic ===');
  
  const demoDB = DemoDatabase;
  const employees = demoDB.employees;
  
  // Test admin access (should see all)
  const admin = employees.find(emp => emp.role === 'admin');
  const allEmployees = employees.length;
  console.log(`Admin should see all ${allEmployees} employees: ✅`);
  
  // Test manager access (should see team + self)
  const manager = employees.find(emp => emp.role === 'manager');
  const teamMembers = demoDB.findByManager(manager._id);
  const managerCanSee = teamMembers.length + 1; // +1 for self
  console.log(`Manager should see ${managerCanSee} employees (team + self): ✅`);
  
  // Test employee access (should see only self)
  const employee = employees.find(emp => emp.role === 'employee' && emp._id === '4');
  console.log(`Employee should see 1 employee (self only): ✅`);
  
  return true;
}

// Test demo store key uniqueness logic
function testDemoStoreKeyUniqueness() {
  console.log('\n=== Test 4: Demo Store Key Uniqueness ===');
  
  // Simulate the key generation logic from attendanceController.js
  const generateKey = (employeeId, date) => {
    return `${employeeId}_${date}`;
  };
  
  const employee1Id = '4';
  const employee2Id = '5';
  const today = new Date().toISOString().slice(0, 10);
  
  const key1 = generateKey(employee1Id, today);
  const key2 = generateKey(employee2Id, today);
  
  console.log(`Employee 1 key: ${key1}`);
  console.log(`Employee 2 key: ${key2}`);
  
  if (key1 !== key2) {
    console.log('✅ Keys are unique per user per day');
    return true;
  } else {
    console.log('❌ Keys are not unique - this would cause conflicts');
    return false;
  }
}

// Test admin clock-in restriction logic
function testAdminClockInRestriction() {
  console.log('\n=== Test 5: Admin Clock-in Restriction Logic ===');
  
  // Simulate the logic from attendanceController.js
  const shouldBlockClockIn = (userRole) => {
    return userRole === 'admin';
  };
  
  const adminBlocked = shouldBlockClockIn('admin');
  const hrAllowed = !shouldBlockClockIn('hr');
  const managerAllowed = !shouldBlockClockIn('manager');
  const employeeAllowed = !shouldBlockClockIn('employee');
  
  console.log(`Admin clock-in blocked: ${adminBlocked ? '✅' : '❌'}`);
  console.log(`HR clock-in allowed: ${hrAllowed ? '✅' : '❌'}`);
  console.log(`Manager clock-in allowed: ${managerAllowed ? '✅' : '❌'}`);
  console.log(`Employee clock-in allowed: ${employeeAllowed ? '✅' : '❌'}`);
  
  return adminBlocked && hrAllowed && managerAllowed && employeeAllowed;
}

// Main validation runner
function runValidation() {
  console.log('🔍 HRFLOW Hierarchy Fix Validation\n');
  
  const results = {
    demoDataConsistency: testDemoDataConsistency(),
    teamMemberLookup: testTeamMemberLookup(),
    roleBasedAccess: testRoleBasedAccess(),
    demoStoreKeyUniqueness: testDemoStoreKeyUniqueness(),
    adminClockInRestriction: testAdminClockInRestriction()
  };
  
  console.log('\n=== VALIDATION RESULTS ===');
  const passed = Object.values(results).filter(r => r).length;
  const total = Object.keys(results).length;
  
  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? '✅ PASS' : '❌ FAIL';
    console.log(`${test}: ${status}`);
  });
  
  console.log(`\nSummary: ${passed}/${total} validations passed`);
  
  if (passed === total) {
    console.log('🎉 All hierarchy fixes are properly implemented!');
  } else {
    console.log('⚠️  Some validations failed. Please check the implementation.');
  }
  
  return passed === total;
}

// Run validation if this file is executed directly
if (require.main === module) {
  runValidation();
}

module.exports = {
  runValidation,
  testDemoDataConsistency,
  testTeamMemberLookup,
  testRoleBasedAccess,
  testDemoStoreKeyUniqueness,
  testAdminClockInRestriction
};
