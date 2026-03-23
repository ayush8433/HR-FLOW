const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
require('dotenv').config();

const seedData = async () => {
  try {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    console.log('Cleared existing users');

    // Demo users data
    const demoUsers = [
      {
        email: 'admin@hrflow.com',
        password: 'admin123',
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
          manager: null,
          workSchedule: {
            monday: { start: '09:00', end: '17:00' },
            tuesday: { start: '09:00', end: '17:00' },
            wednesday: { start: '09:00', end: '17:00' },
            thursday: { start: '09:00', end: '17:00' },
            friday: { start: '09:00', end: '17:00' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: 'active',
        permissions: [
          { resource: 'employees', actions: ['create', 'read', 'update', 'delete'] },
          { resource: 'attendance', actions: ['create', 'read', 'update', 'delete'] },
          { resource: 'leave', actions: ['create', 'read', 'update', 'delete'] },
          { resource: 'payroll', actions: ['create', 'read', 'update', 'delete'] },
          { resource: 'performance', actions: ['create', 'read', 'update', 'delete'] }
        ]
      },
      {
        email: 'hr.manager@hrflow.com',
        password: 'admin123',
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
          department: 'HR',
          position: 'HR Manager',
          hireDate: new Date('2020-03-15'),
          employmentType: 'full-time',
          salary: 75000,
          manager: null,
          workSchedule: {
            monday: { start: '08:30', end: '17:30' },
            tuesday: { start: '08:30', end: '17:30' },
            wednesday: { start: '08:30', end: '17:30' },
            thursday: { start: '08:30', end: '17:30' },
            friday: { start: '08:30', end: '17:30' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: 'active',
        permissions: [
          { resource: 'employees', actions: ['create', 'read', 'update'] },
          { resource: 'attendance', actions: ['read', 'update'] },
          { resource: 'leave', actions: ['create', 'read', 'update', 'delete'] },
          { resource: 'payroll', actions: ['read'] },
          { resource: 'performance', actions: ['create', 'read', 'update'] }
        ]
      },
      {
        email: 'team.lead@hrflow.com',
        password: 'admin123',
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
          department: 'IT',
          position: 'Team Lead',
          hireDate: new Date('2020-06-01'),
          employmentType: 'full-time',
          salary: 95000,
          manager: null,
          workSchedule: {
            monday: { start: '09:00', end: '18:00' },
            tuesday: { start: '09:00', end: '18:00' },
            wednesday: { start: '09:00', end: '18:00' },
            thursday: { start: '09:00', end: '18:00' },
            friday: { start: '09:00', end: '18:00' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: 'active',
        permissions: [
          { resource: 'employees', actions: ['read'] },
          { resource: 'attendance', actions: ['read', 'update'] },
          { resource: 'leave', actions: ['read', 'update'] },
          { resource: 'performance', actions: ['create', 'read', 'update'] }
        ]
      },
      {
        email: 'developer1@hrflow.com',
        password: 'admin123',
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
          department: 'IT',
          position: 'Senior Developer',
          hireDate: new Date('2021-01-15'),
          employmentType: 'full-time',
          salary: 85000,
          manager: null, // Will be set after creating team lead
          workSchedule: {
            monday: { start: '09:00', end: '18:00' },
            tuesday: { start: '09:00', end: '18:00' },
            wednesday: { start: '09:00', end: '18:00' },
            thursday: { start: '09:00', end: '18:00' },
            friday: { start: '09:00', end: '18:00' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: 'active',
        permissions: [
          { resource: 'attendance', actions: ['create', 'read'] },
          { resource: 'leave', actions: ['create', 'read'] },
          { resource: 'performance', actions: ['read'] }
        ]
      },
      {
        email: 'developer2@hrflow.com',
        password: 'admin123',
        role: 'employee',
        profile: {
          firstName: 'James',
          lastName: 'Wilson',
          phone: '+1-555-0501',
          dateOfBirth: new Date('1992-07-18'),
          gender: 'male',
          address: '654 Program Ave, City, State 12345',
          emergencyContact: {
            name: 'Patricia Wilson',
            relationship: 'Mother',
            phone: '+1-555-0502'
          }
        },
        employment: {
          employeeId: 'EMP005',
          department: 'IT',
          position: 'Junior Developer',
          hireDate: new Date('2021-09-01'),
          employmentType: 'full-time',
          salary: 65000,
          manager: null, // Will be set after creating team lead
          workSchedule: {
            monday: { start: '09:00', end: '18:00' },
            tuesday: { start: '09:00', end: '18:00' },
            wednesday: { start: '09:00', end: '18:00' },
            thursday: { start: '09:00', end: '18:00' },
            friday: { start: '09:00', end: '18:00' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: 'active',
        permissions: [
          { resource: 'attendance', actions: ['create', 'read'] },
          { resource: 'leave', actions: ['create', 'read'] },
          { resource: 'performance', actions: ['read'] }
        ]
      },
      {
        email: 'sales.exec1@hrflow.com',
        password: 'admin123',
        role: 'employee',
        profile: {
          firstName: 'Christopher',
          lastName: 'Martinez',
          phone: '+1-555-0801',
          dateOfBirth: new Date('1991-02-14'),
          gender: 'male',
          address: '333 Sales Ave, City, State 12345',
          emergencyContact: {
            name: 'Maria Martinez',
            relationship: 'Mother',
            phone: '+1-555-0802'
          }
        },
        employment: {
          employeeId: 'EMP006',
          department: 'Support',
          position: 'Sales Executive',
          hireDate: new Date('2021-03-20'),
          employmentType: 'full-time',
          salary: 68000,
          manager: null, // Will be set after creating sales manager
          workSchedule: {
            monday: { start: '08:00', end: '17:00' },
            tuesday: { start: '08:00', end: '17:00' },
            wednesday: { start: '08:00', end: '17:00' },
            thursday: { start: '08:00', end: '17:00' },
            friday: { start: '08:00', end: '17:00' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: 'active',
        permissions: [
          { resource: 'attendance', actions: ['create', 'read'] },
          { resource: 'leave', actions: ['create', 'read'] },
          { resource: 'performance', actions: ['read'] }
        ]
      }
    ];

    // Create users
    const createdUsers = [];
    for (const userData of demoUsers) {
      const user = new User(userData);
      await user.save();
      createdUsers.push(user);
      console.log(`Created user: ${user.email} (${user.role})`);
    }

    // Set up manager relationships
    const teamLead = createdUsers.find(u => u.email === 'team.lead@hrflow.com');
    const admin = createdUsers.find(u => u.email === 'admin@hrflow.com');
    
    // Update team lead's manager to admin
    if (teamLead && admin) {
      await User.findByIdAndUpdate(teamLead._id, { 'employment.manager': admin._id });
      console.log('Set team lead manager to admin');
    }

    // Update developers to report to team lead
    const developers = createdUsers.filter(u => 
      u.email === 'developer1@hrflow.com' || u.email === 'developer2@hrflow.com'
    );
    for (const dev of developers) {
      await User.findByIdAndUpdate(dev._id, { 'employment.manager': teamLead._id });
      console.log(`Set ${dev.email} manager to team lead`);
    }

    console.log(`\nDatabase seeded successfully!`);
    console.log(`Created ${createdUsers.length} users`);
    console.log('\nLogin credentials:');
    console.log('Email: admin@hrflow.com | Password: admin123 (Admin)');
    console.log('Email: hr.manager@hrflow.com | Password: admin123 (HR)');
    console.log('Email: team.lead@hrflow.com | Password: admin123 (Manager)');
    console.log('Email: developer1@hrflow.com | Password: admin123 (Employee)');
    console.log('Email: developer2@hrflow.com | Password: admin123 (Employee)');
    console.log('Email: sales.exec1@hrflow.com | Password: admin123 (Employee)');

  } catch (error) {
    console.error('Error seeding database:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
};

// Run the seed function
if (require.main === module) {
  seedData();
}

module.exports = seedData;
