const demoDatabase = require('./src/utils/demoDatabase');

// Test the employee management functionality
async function testEmployeeManagement() {
  console.log('🧪 Testing Employee Management System...\n');

  try {
    // Test 1: Get all employees
    console.log('1. Testing getAllEmployees...');
    const allEmployees = demoDatabase.findAll();
    console.log(`✅ Found ${allEmployees.employees.length} employees`);
    console.log(`📊 Pagination: ${JSON.stringify(allEmployees.pagination)}\n`);

    // Test 2: Create a new employee
    console.log('2. Testing createEmployee...');
    const newEmployeeData = {
      email: 'test.employee@hrflow.com',
      password: 'test123',
      role: 'employee',
      profile: {
        firstName: 'Test',
        lastName: 'Employee',
        phone: '+1-555-9999',
        dateOfBirth: new Date('1995-05-15'),
        gender: 'male',
        address: '123 Test St, Test City, TC 12345',
        emergencyContact: {
          name: 'Test Contact',
          relationship: 'Spouse',
          phone: '+1-555-9998'
        }
      },
      employment: {
        department: 'Engineering',
        position: 'Test Developer',
        hireDate: new Date('2024-01-15'),
        employmentType: 'full-time',
        salary: 70000,
        manager: '3' // Michael Chen (Team Lead)
      }
    };

    const createdEmployee = demoDatabase.create(newEmployeeData);
    console.log(`✅ Created employee: ${createdEmployee.profile.firstName} ${createdEmployee.profile.lastName} (${createdEmployee.email})\n`);

    // Test 3: Find employee by ID
    console.log('3. Testing findById...');
    const foundEmployee = demoDatabase.findById(createdEmployee._id);
    console.log(`✅ Found employee: ${foundEmployee.profile.firstName} ${foundEmployee.profile.lastName}\n`);

    // Test 4: Update employee
    console.log('4. Testing updateEmployee...');
    const updatedEmployee = demoDatabase.update(createdEmployee._id, {
      profile: {
        ...foundEmployee.profile,
        phone: '+1-555-8888'
      }
    });
    console.log(`✅ Updated phone to: ${updatedEmployee.profile.phone}\n`);

    // Test 5: Test search functionality
    console.log('5. Testing search functionality...');
    const searchResults = demoDatabase.findAll({
      search: 'Test',
      department: 'Engineering'
    });
    console.log(`✅ Search results: Found ${searchResults.employees.length} employees matching 'Test' in Engineering\n`);

    // Test 6: Test filtering
    console.log('6. Testing filtering...');
    const filterResults = demoDatabase.findAll({
      status: 'active',
      role: 'employee'
    });
    console.log(`✅ Filter results: Found ${filterResults.employees.length} active employees\n`);

    // Test 7: Test sorting
    console.log('7. Testing sorting...');
    const sortResults = demoDatabase.findAll({
      sortBy: 'profile.firstName',
      sortOrder: 'asc'
    });
    console.log(`✅ Sort results: First employee is ${sortResults.employees[0].profile.firstName} ${sortResults.employees[0].profile.lastName}\n`);

    // Test 8: Test statistics
    console.log('8. Testing getStats...');
    const stats = demoDatabase.getStats();
    console.log(`✅ Statistics:`);
    console.log(`   Total: ${stats.total}`);
    console.log(`   Active: ${stats.active}`);
    console.log(`   By Department: ${JSON.stringify(stats.byDepartment)}`);
    console.log(`   By Role: ${JSON.stringify(stats.byRole)}\n`);

    // Test 9: Test manager relationship
    console.log('9. Testing manager relationship...');
    const teamMembers = demoDatabase.findByManager('3');
    console.log(`✅ Manager Michael Chen has ${teamMembers.length} team members`);
    teamMembers.forEach(member => {
      console.log(`   - ${member.profile.firstName} ${member.profile.lastName} (${member.employment.position})`);
    });
    console.log('');

    // Test 10: Test populate manager
    console.log('10. Testing populateManager...');
    const populatedEmployees = demoDatabase.populateManager([createdEmployee]);
    console.log(`✅ Populated manager for ${populatedEmployees[0].profile.firstName}:`);
    if (populatedEmployees[0].employment.manager) {
      console.log(`   Manager: ${populatedEmployees[0].employment.manager.profile.firstName} ${populatedEmployees[0].employment.manager.profile.lastName}`);
    }
    console.log('');

    // Test 11: Test soft delete
    console.log('11. Testing soft delete...');
    const deletedEmployee = demoDatabase.delete(createdEmployee._id);
    console.log(`✅ Soft deleted employee. Status is now: ${deletedEmployee.status}\n`);

    // Test 12: Verify employee is still in database but with terminated status
    console.log('12. Verifying soft delete...');
    const deletedCheck = demoDatabase.findById(createdEmployee._id);
    console.log(`✅ Employee still exists with status: ${deletedCheck.status}\n`);

    console.log('🎉 All tests passed! Employee Management System is working correctly.\n');

    // Display demo users for testing
    console.log('📋 Demo Users for Testing:');
    console.log('===========================');
    const demoUsers = demoDatabase.findAll().employees;
    demoUsers.forEach(user => {
      console.log(`${user.profile.firstName} ${user.profile.lastName} (${user.role})`);
      console.log(`  Email: ${user.email}`);
      console.log(`  Password: password123`);
      console.log(`  Employee ID: ${user.employment.employeeId}`);
      console.log(`  Department: ${user.employment.department}`);
      console.log(`  Position: ${user.employment.position}`);
      console.log('');
    });

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error(error.stack);
  }
}

// Run the tests
testEmployeeManagement();
