const mongoose = require('mongoose');
const User = require('./src/models/User');
require('dotenv').config();

async function showEmployees() {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/hrflow');
    console.log('Connected to database');
    
    const employees = await User.find({}).select('-password').sort({ 'profile.firstName': 1 });
    
    console.log('\n=== ALL EMPLOYEES IN DATABASE ===');
    console.log('Total employees:', employees.length);
    console.log('');
    
    employees.forEach((emp, index) => {
      console.log(`${index + 1}. ${emp.profile.firstName} ${emp.profile.lastName}`);
      console.log(`   Email: ${emp.email}`);
      console.log(`   Employee ID: ${emp.employment.employeeId}`);
      console.log(`   Role: ${emp.role}`);
      console.log(`   Department: ${emp.employment.department || 'N/A'}`);
      console.log(`   Position: ${emp.employment.position || 'N/A'}`);
      console.log(`   Status: ${emp.status}`);
      console.log(`   Salary: $${emp.employment.salary?.toLocaleString() || 'N/A'}`);
      console.log(`   Manager: ${emp.employment.manager ? 'Yes' : 'No'}`);
      console.log(`   Hire Date: ${emp.employment.hireDate ? emp.employment.hireDate.toISOString().split('T')[0] : 'N/A'}`);
      console.log('');
    });
    
    await mongoose.disconnect();
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

showEmployees();
