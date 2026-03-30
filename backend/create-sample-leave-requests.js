const mongoose = require('mongoose');
const Leave = require('./src/models/Leave');
const User = require('./src/models/User');

require('dotenv').config();

const createSampleLeaveRequests = async () => {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB Atlas');

    // Get existing users
    const users = await User.find({});
    console.log(`Found ${users.length} users in database`);

    if (users.length === 0) {
      console.log('No users found. Please create users first.');
      return;
    }

    // Clear existing leave requests
    await Leave.deleteMany({});
    console.log('Cleared existing leave requests');

    // Create sample leave requests
    const sampleRequests = [
      {
        employee: users.find(u => u.email === 'john.employee@hrflow.com')?._id,
        type: 'annual',
        startDate: new Date('2024-12-25'),
        endDate: new Date('2024-12-27'),
        reason: 'Christmas holiday with family',
        status: 'pending',
        days: { requested: 3 },
        emergencyContact: {
          name: 'Jane Employee',
          phone: '+1-555-0402'
        },
        handoverNotes: 'Will complete all urgent tasks before leave. John from team will cover my responsibilities.'
      },
      {
        employee: users.find(u => u.email === 'jane.employee@hrflow.com')?._id,
        type: 'sick',
        startDate: new Date('2024-12-20'),
        endDate: new Date('2024-12-20'),
        reason: 'Medical appointment - annual checkup',
        status: 'pending',
        days: { requested: 1 },
        emergencyContact: {
          name: 'Carlos Employee',
          phone: '+1-555-0403'
        },
        handoverNotes: 'Morning appointment, will be available in afternoon.'
      },
      {
        employee: users.find(u => u.email === 'robert.employee@hrflow.com')?._id,
        type: 'maternity',
        startDate: new Date('2024-12-15'),
        endDate: new Date('2025-02-15'),
        reason: 'Maternity leave - expected due date January 15th',
        status: 'pending',
        days: { requested: 43 },
        emergencyContact: {
          name: 'Sarah Employee',
          phone: '+1-555-0404'
        },
        handoverNotes: 'Will prepare handover documents and train backup before leave. Project timeline adjusted accordingly.'
      },
      {
        employee: users.find(u => u.email === 'lisa.employee@hrflow.com')?._id,
        type: 'compensatory',
        startDate: new Date('2024-12-22'),
        endDate: new Date('2024-12-23'),
        reason: 'Compensatory off for weekend work on project deadline',
        status: 'pending',
        days: { requested: 2 },
        emergencyContact: {
          name: 'Mike Employee',
          phone: '+1-555-0405'
        },
        handoverNotes: 'Worked extra hours last weekend to meet project deadline.'
      },
      {
        employee: users.find(u => u.email === 'james.employee@hrflow.com')?._id,
        type: 'bereavement',
        startDate: new Date('2024-12-18'),
        endDate: new Date('2024-12-19'),
        reason: 'Family emergency - bereavement',
        status: 'pending',
        days: { requested: 2 },
        emergencyContact: {
          name: 'David Employee',
          phone: '+1-555-0406'
        },
        handoverNotes: 'Urgent family matter. Will check emails periodically for critical issues.'
      },
      {
        employee: users.find(u => u.email === 'hr.manager@hrflow.com')?._id,
        type: 'annual',
        startDate: new Date('2024-12-28'),
        endDate: new Date('2024-12-31'),
        reason: 'Year-end vacation and planning for next quarter',
        status: 'pending',
        days: { requested: 4 },
        emergencyContact: {
          name: 'Mike Johnson',
          phone: '+1-555-0202'
        },
        handoverNotes: 'Will complete all performance reviews before leave. HR specialist will handle urgent matters.'
      },
      {
        employee: users.find(u => u.email === 'it.manager@hrflow.com')?._id,
        type: 'unpaid',
        startDate: new Date('2024-12-24'),
        endDate: new Date('2024-12-26'),
        reason: 'Personal travel - visiting family overseas',
        status: 'pending',
        days: { requested: 3 },
        emergencyContact: {
          name: 'Alex IT',
          phone: '+1-555-0302'
        },
        handoverNotes: 'Senior IT staff will handle critical infrastructure. Emergency contact available.'
      },
      {
        employee: users.find(u => u.email === 'ops.manager@hrflow.com')?._id,
        type: 'annual',
        startDate: new Date('2025-01-02'),
        endDate: new Date('2025-01-03'),
        reason: 'New year strategic planning retreat',
        status: 'pending',
        days: { requested: 2 },
        emergencyContact: {
          name: 'Team Lead Operations',
          phone: '+1-555-0303'
        },
        handoverNotes: 'All operational tasks delegated. Team lead will handle daily operations.'
      }
    ];

    // Filter out requests for users that don't exist
    const validRequests = sampleRequests.filter(request => request.employee);
    console.log(`Creating ${validRequests.length} valid leave requests`);

    // Insert leave requests
    const createdRequests = await Leave.insertMany(validRequests);
    console.log('✅ Sample leave requests created successfully!');

    // Display created requests
    console.log('\n📋 Created Leave Requests:');
    for (const request of createdRequests) {
      const user = users.find(u => u._id.equals(request.employee));
      console.log(`- ${user?.profile?.firstName} ${user?.profile?.lastName}: ${request.type} leave (${request.days?.requested} days) - ${request.status}`);
    }

    console.log('\n🎯 Approval Testing Scenarios:');
    console.log('1. Annual leave requests (Christmas vacation)');
    console.log('2. Sick leave (medical appointment)');
    console.log('3. Maternity leave (long-term)');
    console.log('4. Compensatory off (weekend work)');
    console.log('5. Bereavement (urgent family matter)');
    console.log('6. Manager requests (HR/IT/Ops managers)');
    console.log('7. Unpaid leave (personal travel)');

  } catch (error) {
    console.error('Error creating sample leave requests:', error);
  } finally {
    await mongoose.connection.close();
  }
};

createSampleLeaveRequests();
