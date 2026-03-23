const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./src/models/User');

async function createAdminUser() {
  try {
    // Connect to MongoDB
    await mongoose.connect('mongodb://127.0.0.1:27017/hrflow');
    console.log('Connected to MongoDB');

    // Check if admin user already exists
    const existingAdmin = await User.findOne({ email: 'admin@hrflow.com' });
    if (existingAdmin) {
      console.log('Admin user already exists');
      await mongoose.connection.close();
      return;
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash('admin123', 10);

    // Create admin user
    const adminUser = new User({
      email: 'admin@hrflow.com',
      password: hashedPassword,
      role: 'admin',
      profile: {
        firstName: 'John',
        lastName: 'Admin',
        phone: '+1-555-0101',
        dateOfBirth: new Date('1980-01-15'),
        gender: 'male',
        address: '123 Admin St, City, State 12345',
        emergencyContact: {
          name: 'Jane Admin',
          relationship: 'Spouse',
          phone: '+1-555-0102'
        }
      },
      employment: {
        employeeId: 'EMP001',
        department: 'Management',
        position: 'System Administrator',
        hireDate: new Date('2020-01-01'),
        employmentType: 'full-time',
        salary: 85000
      },
      status: 'active',
      permissions: [
        { resource: 'employees', actions: ['create', 'read', 'update', 'delete'] },
        { resource: 'attendance', actions: ['create', 'read', 'update', 'delete'] },
        { resource: 'leave', actions: ['create', 'read', 'update', 'delete'] },
        { resource: 'payroll', actions: ['create', 'read', 'update', 'delete'] },
        { resource: 'performance', actions: ['create', 'read', 'update', 'delete'] }
      ]
    });

    await adminUser.save();
    console.log('Admin user created successfully');

    // Create additional demo users
    const demoUsers = [
      {
        email: 'hr.manager@hrflow.com',
        password: await bcrypt.hash('admin123', 10),
        role: 'hr',
        profile: {
          firstName: 'Sarah',
          lastName: 'Johnson',
          phone: '+1-555-0201',
          dateOfBirth: new Date('1985-05-22'),
          gender: 'female',
          address: '456 HR Ave, City, State 12345'
        },
        employment: {
          employeeId: 'EMP002',
          department: 'Human Resources',
          position: 'HR Manager',
          hireDate: new Date('2020-03-15'),
          employmentType: 'full-time',
          salary: 75000
        },
        status: 'active'
      },
      {
        email: 'manager@hrflow.com',
        password: await bcrypt.hash('admin123', 10),
        role: 'manager',
        profile: {
          firstName: 'Michael',
          lastName: 'Chen',
          phone: '+1-555-0301',
          dateOfBirth: new Date('1982-08-10'),
          gender: 'male',
          address: '789 Tech Blvd, City, State 12345'
        },
        employment: {
          employeeId: 'EMP003',
          department: 'Engineering',
          position: 'Team Lead',
          hireDate: new Date('2020-06-01'),
          employmentType: 'full-time',
          salary: 95000
        },
        status: 'active'
      },
      {
        email: 'employee@hrflow.com',
        password: await bcrypt.hash('admin123', 10),
        role: 'employee',
        profile: {
          firstName: 'Emily',
          lastName: 'Rodriguez',
          phone: '+1-555-0401',
          dateOfBirth: new Date('1990-12-03'),
          gender: 'female',
          address: '321 Code St, City, State 12345'
        },
        employment: {
          employeeId: 'EMP004',
          department: 'Engineering',
          position: 'Senior Developer',
          hireDate: new Date('2021-01-15'),
          employmentType: 'full-time',
          salary: 85000
        },
        status: 'active'
      }
    ];

    for (const userData of demoUsers) {
      const user = new User(userData);
      await user.save();
      console.log(`Created user: ${userData.email}`);
    }

    console.log('All demo users created successfully');
    await mongoose.connection.close();
  } catch (error) {
    console.error('Error creating users:', error);
    await mongoose.connection.close();
  }
}

createAdminUser();
