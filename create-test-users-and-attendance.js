const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./backend/src/models/User');
const Attendance = require('./backend/src/models/Attendance');

// Connect to MongoDB Atlas
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://hrflow_user:Ayush%408433@cluster0.c9cbtdw.mongodb.net/hrflow?retryWrites=true&w=majority';

// Test users data
const testUsers = [
  {
    email: 'admin@hrflow.com',
    password: 'password123',
    role: 'admin',
    profile: {
      firstName: 'Super',
      lastName: 'Admin',
      phone: '+1234567890',
      gender: 'male'
    },
    employment: {
      department: 'Management',
      position: 'System Administrator',
      hireDate: new Date('2023-01-15'),
      employmentType: 'full-time',
      salary: 120000,
      shiftAssignment: 'flexible'
    }
  },
  {
    email: 'hr.manager@hrflow.com',
    password: 'password123',
    role: 'hr',
    profile: {
      firstName: 'Sarah',
      lastName: 'Johnson',
      phone: '+1234567891',
      gender: 'female'
    },
    employment: {
      department: 'HR',
      position: 'HR Manager',
      hireDate: new Date('2023-02-20'),
      employmentType: 'full-time',
      salary: 90000,
      shiftAssignment: 'day'
    }
  },
  {
    email: 'hr.specialist@hrflow.com',
    password: 'password123',
    role: 'hr',
    profile: {
      firstName: 'Michael',
      lastName: 'Brown',
      phone: '+1234567892',
      gender: 'male'
    },
    employment: {
      department: 'HR',
      position: 'HR Specialist',
      hireDate: new Date('2023-03-10'),
      employmentType: 'full-time',
      salary: 70000,
      shiftAssignment: 'day'
    }
  },
  {
    email: 'it.manager@hrflow.com',
    password: 'password123',
    role: 'manager',
    profile: {
      firstName: 'David',
      lastName: 'Wilson',
      phone: '+1234567893',
      gender: 'male'
    },
    employment: {
      department: 'IT',
      position: 'IT Manager',
      hireDate: new Date('2023-01-20'),
      employmentType: 'full-time',
      salary: 100000,
      shiftAssignment: 'day'
    }
  },
  {
    email: 'ops.manager@hrflow.com',
    password: 'password123',
    role: 'manager',
    profile: {
      firstName: 'Jennifer',
      lastName: 'Davis',
      phone: '+1234567894',
      gender: 'female'
    },
    employment: {
      department: 'Operations',
      position: 'Operations Manager',
      hireDate: new Date('2023-02-15'),
      employmentType: 'full-time',
      salary: 95000,
      shiftAssignment: 'night'
    }
  },
  {
    email: 'john.employee@hrflow.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'John',
      lastName: 'Smith',
      phone: '+1234567895',
      gender: 'male'
    },
    employment: {
      department: 'IT',
      position: 'Software Developer',
      hireDate: new Date('2023-04-01'),
      employmentType: 'full-time',
      salary: 75000,
      shiftAssignment: 'day'
    }
  },
  {
    email: 'jane.employee@hrflow.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'Jane',
      lastName: 'Martinez',
      phone: '+1234567896',
      gender: 'female'
    },
    employment: {
      department: 'IT',
      position: 'UI/UX Designer',
      hireDate: new Date('2023-04-15'),
      employmentType: 'full-time',
      salary: 70000,
      shiftAssignment: 'day'
    }
  },
  {
    email: 'robert.employee@hrflow.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'Robert',
      lastName: 'Taylor',
      phone: '+1234567897',
      gender: 'male'
    },
    employment: {
      department: 'Operations',
      position: 'Operations Specialist',
      hireDate: new Date('2023-05-01'),
      employmentType: 'full-time',
      salary: 55000,
      shiftAssignment: 'night'
    }
  },
  {
    email: 'lisa.employee@hrflow.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'Lisa',
      lastName: 'Anderson',
      phone: '+1234567898',
      gender: 'female'
    },
    employment: {
      department: 'Support',
      position: 'Customer Support Rep',
      hireDate: new Date('2023-05-15'),
      employmentType: 'full-time',
      salary: 45000,
      shiftAssignment: 'flexible'
    }
  },
  {
    email: 'james.employee@hrflow.com',
    password: 'password123',
    role: 'employee',
    profile: {
      firstName: 'James',
      lastName: 'Thomas',
      phone: '+1234567899',
      gender: 'male'
    },
    employment: {
      department: 'Support',
      position: 'Technical Support',
      hireDate: new Date('2023-06-01'),
      employmentType: 'full-time',
      salary: 50000,
      shiftAssignment: 'night'
    }
  }
];

// Function to generate attendance records with late entries
function generateAttendanceRecords(userId, userRole, department, startDate, endDate) {
  const records = [];
  const currentDate = new Date(startDate);
  const end = new Date(endDate);
  
  // Different late patterns based on role and department
  const latePatterns = {
    admin: { frequency: 0.05, maxMinutes: 10 }, // Admin rarely late
    hr: { frequency: 0.1, maxMinutes: 15 }, // HR occasionally late
    manager: { frequency: 0.15, maxMinutes: 20 }, // Managers sometimes late
    employee: { frequency: 0.25, maxMinutes: 45 } // Employees more frequently late
  };
  
  const pattern = latePatterns[userRole] || latePatterns.employee;
  
  while (currentDate <= end) {
    // Skip weekends
    if (currentDate.getDay() !== 0 && currentDate.getDay() !== 6) {
      const isLate = Math.random() < pattern.frequency;
      const lateMinutes = isLate ? Math.floor(Math.random() * pattern.maxMinutes) + 1 : 0;
      
      // Generate clock-in time (19:00 for night shift, 09:00 for day shift)
      const isNightShift = department === 'Operations' || (department === 'Support' && Math.random() > 0.5);
      let clockInTime;
      
      if (isNightShift) {
        clockInTime = new Date(currentDate);
        clockInTime.setHours(19, lateMinutes, 0, 0); // 7:00 PM + late minutes
      } else {
        clockInTime = new Date(currentDate);
        clockInTime.setHours(9, lateMinutes, 0, 0); // 9:00 AM + late minutes
      }
      
      // Generate clock-out time (8-9 hours later)
      const clockOutTime = new Date(clockInTime);
      const workHours = 8 + Math.floor(Math.random() * 2); // 8-9 hours
      clockOutTime.setHours(clockOutTime.getHours() + workHours);
      
      // Calculate monthly late count
      const monthYear = `${currentDate.getFullYear()}-${currentDate.getMonth() + 1}`;
      const monthlyLateCount = isLate ? Math.floor(Math.random() * 4) + 1 : 0;
      
      const attendanceRecord = {
        employee: userId,
        date: new Date(currentDate),
        clockIn: {
          time: clockInTime,
          location: {
            latitude: 28.623680687199343 + (Math.random() - 0.5) * 0.01,
            longitude: 77.37996646488854 + (Math.random() - 0.5) * 0.01,
            address: 'Office Location',
            accuracy: Math.floor(Math.random() * 20) + 5,
            timestamp: clockInTime
          },
          device: 'Web Browser',
          ip: '192.168.1.100'
        },
        clockOut: {
          time: clockOutTime,
          location: {
            latitude: 28.623680687199343 + (Math.random() - 0.5) * 0.01,
            longitude: 77.37996646488854 + (Math.random() - 0.5) * 0.01,
            address: 'Office Location',
            accuracy: Math.floor(Math.random() * 20) + 5,
            timestamp: clockOutTime
          },
          device: 'Web Browser',
          ip: '192.168.1.100'
        },
        shiftDetails: {
          scheduledStart: isNightShift ? "19:00" : "09:00",
          scheduledEnd: isNightShift ? "04:00" : "17:00",
          actualClockIn: clockInTime,
          actualClockOut: clockOutTime,
          gracePeriodEnd: isNightShift ? "19:15" : "09:15",
          gracePeriodMinutes: 15,
          isLate: isLate,
          lateMinutes: lateMinutes,
          overtimeHours: Math.max(0, workHours - 8)
        },
        assignedShift: isNightShift ? 'night' : 'day',
        actualShift: isNightShift ? 'night' : 'day',
        shiftType: isNightShift ? 'night' : 'day',
        lateArrivalTracking: {
          isLateArrival: isLate,
          lateMinutes: lateMinutes,
          monthlyLateCount: monthlyLateCount,
          maxAllowedLatePerMonth: 3,
          salaryDeductionApplied: monthlyLateCount > 3,
          salaryDeductionPercentage: 50,
          deductionAmount: monthlyLateCount > 3 ? (75000 / 30) * 0.5 : 0,
          lateArrivalDate: isLate ? clockInTime : null,
          notificationSent: isLate
        },
        geofencing: {
          officeLocation: {
            latitude: 28.623680687199343,
            longitude: 77.37996646488854
          },
          radius: 100,
          distanceFromOffice: Math.random() * 50,
          withinGeofence: true
        },
        authentication: {
          validationResults: {
            ipValid: true,
            locationValid: true,
            networkValid: true,
            timeValid: true,
            withinGracePeriod: !isLate
          }
        },
        workDuration: {
          durationMs: (clockOutTime - clockInTime),
          durationHours: workHours,
          durationMinutes: 0,
          formattedDuration: `${workHours}h 0m`,
          minimumHours: 9,
          isMinimumDurationMet: workHours >= 9,
          durationShortfall: Math.max(0, 9 - workHours),
          expectedClockOutTime: new Date(clockInTime.getTime() + 9 * 60 * 60 * 1000),
          isEarlyClockOut: workHours < 9,
          earlyClockOutMinutes: Math.max(0, 9 - workHours) * 60,
          shouldBlockClockOut: false
        },
        totalHours: workHours,
        overtimeHours: Math.max(0, workHours - 8),
        status: isLate ? 'late' : 'present'
      };
      
      records.push(attendanceRecord);
    }
    
    currentDate.setDate(currentDate.getDate() + 1);
  }
  
  return records;
}

async function createTestData() {
  try {
    // Connect to database
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB Atlas');
    
    // Clear existing test data
    await User.deleteMany({ email: { $in: testUsers.map(u => u.email) } });
    await Attendance.deleteMany({});
    console.log('Cleared existing test data');
    
    // Create users
    const createdUsers = [];
    for (const userData of testUsers) {
      const user = new User(userData);
      await user.save();
      createdUsers.push(user);
      console.log(`Created user: ${user.email} (${user.role})`);
    }
    
    // Generate attendance records for the last 30 days
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    const endDate = new Date();
    
    const attendanceRecords = [];
    
    for (const user of createdUsers) {
      const records = generateAttendanceRecords(
        user._id,
        user.role,
        user.employment.department,
        startDate,
        endDate
      );
      attendanceRecords.push(...records);
      console.log(`Generated ${records.length} attendance records for ${user.email}`);
    }
    
    // Insert attendance records in batches
    const batchSize = 100;
    for (let i = 0; i < attendanceRecords.length; i += batchSize) {
      const batch = attendanceRecords.slice(i, i + batchSize);
      await Attendance.insertMany(batch);
      console.log(`Inserted batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(attendanceRecords.length / batchSize)}`);
    }
    
    console.log('\n=== Test Data Creation Complete ===');
    console.log(`Created ${createdUsers.length} users:`);
    console.log(`- 1 Admin`);
    console.log(`- 2 HR`);
    console.log(`- 2 Managers`);
    console.log(`- 5 Employees`);
    console.log(`Generated ${attendanceRecords.length} attendance records for the last 30 days`);
    console.log('\nLogin Credentials:');
    console.log('Admin: admin@hrflow.com / password123');
    console.log('HR: hr.manager@hrflow.com / password123');
    console.log('HR: hr.specialist@hrflow.com / password123');
    console.log('Managers: *.manager@hrflow.com / password123');
    console.log('Employees: *.employee@hrflow.com / password123');
    
  } catch (error) {
    console.error('Error creating test data:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from database');
  }
}

// Run the script
createTestData();
