const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./src/models/User');

require('dotenv').config();

const createAdminUser = async () => {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB Atlas');

    // Check if admin user already exists
    const existingAdmin = await User.findOne({ email: 'admin@hrflow.com' });
    if (existingAdmin) {
      console.log('Admin user already exists');
      await mongoose.connection.close();
      return;
    }

    // Create admin user
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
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
        salary: 85000,
        manager: null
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
    console.log('Email: admin@hrflow.com');
    console.log('Password: admin123');

    // Create HR Manager user
    const hrManager = new User({
      email: 'hr.manager@hrflow.com',
      password: hashedPassword,
      role: 'hr',
      profile: {
        firstName: 'Sarah',
        lastName: 'Johnson',
        phone: '+1-555-0201',
        dateOfBirth: new Date('1985-05-22'),
        gender: 'female',
        address: '456 HR Ave, City, State 12345',
        emergencyContact: {
          name: 'Mike Johnson',
          relationship: 'Husband',
          phone: '+1-555-0202'
        }
      },
      employment: {
        employeeId: 'EMP002',
        department: 'Human Resources',
        position: 'HR Manager',
        hireDate: new Date('2020-03-15'),
        employmentType: 'full-time',
        salary: 75000,
        manager: adminUser._id
      },
      status: 'active',
      permissions: [
        { resource: 'employees', actions: ['create', 'read', 'update'] },
        { resource: 'attendance', actions: ['read', 'update'] },
        { resource: 'leave', actions: ['create', 'read', 'update', 'delete'] },
        { resource: 'payroll', actions: ['read'] },
        { resource: 'performance', actions: ['create', 'read', 'update'] }
      ]
    });

    await hrManager.save();
    console.log('HR Manager user created successfully');
    console.log('Email: hr.manager@hrflow.com');
    console.log('Password: admin123');

    // Create Team Lead user
    const teamLead = new User({
      email: 'team.lead@hrflow.com',
      password: hashedPassword,
      role: 'manager',
      profile: {
        firstName: 'Michael',
        lastName: 'Chen',
        phone: '+1-555-0301',
        dateOfBirth: new Date('1982-08-10'),
        gender: 'male',
        address: '789 Tech Blvd, City, State 12345',
        emergencyContact: {
          name: 'Lisa Chen',
          relationship: 'Wife',
          phone: '+1-555-0302'
        }
      },
      employment: {
        employeeId: 'EMP003',
        department: 'Engineering',
        position: 'Team Lead',
        hireDate: new Date('2020-06-01'),
        employmentType: 'full-time',
        salary: 95000,
        manager: adminUser._id
      },
      status: 'active',
      permissions: [
        { resource: 'employees', actions: ['read'] },
        { resource: 'attendance', actions: ['read', 'update'] },
        { resource: 'leave', actions: ['read', 'update'] },
        { resource: 'performance', actions: ['create', 'read', 'update'] }
      ]
    });

    await teamLead.save();
    console.log('Team Lead user created successfully');
    console.log('Email: team.lead@hrflow.com');
    console.log('Password: admin123');

    // Create Employee user
    const employee = new User({
      email: 'developer1@hrflow.com',
      password: hashedPassword,
      role: 'employee',
      profile: {
        firstName: 'Emily',
        lastName: 'Rodriguez',
        phone: '+1-555-0401',
        dateOfBirth: new Date('1990-12-03'),
        gender: 'female',
        address: '321 Code St, City, State 12345',
        emergencyContact: {
          name: 'Carlos Rodriguez',
          relationship: 'Brother',
          phone: '+1-555-0402'
        }
      },
      employment: {
        employeeId: 'EMP004',
        department: 'Engineering',
        position: 'Senior Developer',
        hireDate: new Date('2021-01-15'),
        employmentType: 'full-time',
        salary: 85000,
        manager: teamLead._id
      },
      status: 'active',
      permissions: [
        { resource: 'attendance', actions: ['create', 'read'] },
        { resource: 'leave', actions: ['create', 'read'] },
        { resource: 'performance', actions: ['read'] }
      ]
    });

    await employee.save();
    console.log('Employee user created successfully');
    console.log('Email: developer1@hrflow.com');
    console.log('Password: admin123');

    console.log('\nAll users created successfully!');
    console.log('Default password for all users: admin123');

  } catch (error) {
    console.error('Error creating admin user:', error);
  } finally {
    await mongoose.connection.close();
  }
};

createAdminUser();
