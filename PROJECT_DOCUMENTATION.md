# HRFlow - Complete HR Management System Documentation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Technology Stack](#technology-stack)
3. [Features Implemented](#features-implemented)
4. [Database Schema](#database-schema)
5. [API Endpoints](#api-endpoints)
6. [Frontend Components](#frontend-components)
7. [Business Logic & Rules](#business-logic--rules)
8. [Test Data Setup](#test-data-setup)
9. [Installation & Setup](#installation--setup)
10. [How to Use the System](#how-to-use-the-system)
11. [Future Enhancements](#future-enhancements)
12. [Troubleshooting](#troubleshooting)

---

## Project Overview

HRFlow is a comprehensive Human Resources Management System designed to streamline employee attendance tracking, leave management, and administrative workflows. The system provides real-time attendance monitoring with geolocation validation, late arrival tracking with salary deductions, and role-based access control.

### Key Business Requirements Implemented
- **Office Hours:** 7:00 PM to 4:00 AM (Night shift operations)
- **Grace Period:** 15 minutes for clock-in
- **Late Policy:** Maximum 3 late entries per month
- **Salary Deduction:** 50% daily salary for all days when exceeding 3 late entries
- **Real-time Monitoring:** Live attendance status and notifications

---

## Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB Atlas** - Cloud database
- **Mongoose** - ODM for MongoDB
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing
- **Socket.io** - Real-time communication

### Frontend
- **React** - UI framework
- **React Router** - Navigation
- **Axios** - HTTP client
- **Tailwind CSS** - Styling
- **Lucide React** - Icons
- **Toast Notifications** - User feedback

### Development Tools
- **Nodemon** - Development server
- **Concurrently** - Run multiple scripts
- **Environment Variables** - Configuration management

---

## Features Implemented

### 1. Authentication & Authorization
- **Role-based access control:** Admin, HR, Manager, Employee
- **JWT token authentication** with secure password hashing
- **Session management** with automatic logout
- **Protected routes** based on user roles

### 2. Attendance Management
- **Clock In/Out functionality** with prominent widget
- **Real-time status updates** every 30-60 seconds
- **Geolocation validation** using office coordinates
- **IP and network validation** for enhanced security
- **Shift assignment** (Day/Night/Flexible)
- **Work duration validation** (minimum 9 hours required)

### 3. Late Arrival Tracking
- **Automatic late detection** based on 15-minute grace period
- **Monthly late counting** with visual warnings
- **Salary deduction calculations** (50% when exceeding 3 lates)
- **Admin analytics** with company-wide late patterns
- **Employee notifications** for late arrivals

### 4. Admin Dashboard
- **Real-time statistics** cards
- **Company-wide attendance overview**
- **Department-wise analytics**
- **Employee monitoring** with detailed history
- **Export functionality** (CSV/JSON)
- **Late arrival analytics** with trends

### 5. Employee Interface
- **Personal attendance status** cards
- **Monthly attendance summary**
- **Late arrival tracking** with warnings
- **Attendance history** with filtering
- **Working hours information**

### 6. Leave Management
- **Leave request submission**
- **Approval workflow** with hierarchy
- **Leave balance tracking**
- **Department-wise leave management**

---

## Database Schema

### User Model
```javascript
{
  email: String (unique, required),
  password: String (hashed),
  role: ['admin', 'hr', 'manager', 'employee'],
  profile: {
    firstName, lastName, phone, gender, address,
    emergencyContact: { name, relationship, phone }
  },
  employment: {
    employeeId (auto-generated),
    department: ['IT', 'Operations', 'Management', 'HR', 'Support'],
    position, hireDate, salary,
    manager: ObjectId (ref: 'User'),
    shiftAssignment: ['day', 'night', 'flexible'],
    shiftEligibility: ['day', 'night'],
    workSchedule: { monday-sunday: { start, end } }
  },
  status: ['active', 'inactive', 'on-leave', 'terminated'],
  permissions: [{ resource, actions }],
  lastLogin: Date
}
```

### Attendance Model
```javascript
{
  employee: ObjectId (ref: 'User'),
  date: Date,
  clockIn: {
    time: Date,
    location: { latitude, longitude, address, accuracy },
    device, ip
  },
  clockOut: {
    time: Date,
    location: { latitude, longitude, address, accuracy },
    device, ip
  },
  shiftDetails: {
    scheduledStart, scheduledEnd,
    actualClockIn, actualClockOut,
    gracePeriodEnd, gracePeriodMinutes,
    isLate, lateMinutes, overtimeHours
  },
  lateArrivalTracking: {
    isLateArrival, lateMinutes,
    monthlyLateCount, maxAllowedLatePerMonth,
    salaryDeductionApplied, salaryDeductionPercentage,
    deductionAmount, lateArrivalDate, notificationSent
  },
  geofencing: {
    officeLocation: { latitude, longitude },
    radius, distanceFromOffice, withinGeofence
  },
  authentication: {
    validationResults: {
      ipValid, locationValid, networkValid,
      timeValid, withinGracePeriod
    }
  },
  workDuration: {
    durationMs, durationHours, durationMinutes,
    formattedDuration, minimumHours,
    isMinimumDurationMet, durationShortfall,
    expectedClockOutTime, isEarlyClockOut,
    earlyClockOutMinutes, shouldBlockClockOut
  },
  totalHours, overtimeHours,
  status: ['present', 'absent', 'late', 'half-day', 'holiday', 'leave', 'incomplete_shift'],
  notes, approvedBy, approvedAt
}
```

---

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update profile

### Attendance
- `POST /api/attendance/clock-in` - Clock in
- `POST /api/attendance/clock-out` - Clock out
- `GET /api/attendance/my-attendance` - Employee attendance
- `GET /api/attendance/admin/dashboard` - Admin dashboard data
- `GET /api/attendance/admin/analytics` - Late arrival analytics
- `GET /api/attendance/admin/export` - Export attendance data
- `GET /api/attendance/employee/late-summary/:month` - Employee late summary

### Users
- `GET /api/users` - Get all users (admin/hr)
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Leave Management
- `POST /api/leave/request` - Submit leave request
- `GET /api/leave/my-requests` - Get employee leave requests
- `GET /api/leave/pending-approvals` - Get pending approvals (manager/hr)
- `PUT /api/leave/:id/approve` - Approve leave request
- `PUT /api/leave/:id/reject` - Reject leave request

---

## Frontend Components

### Layout Components
- **Header.js** - Navigation bar with ClockInOutWidget
- **Sidebar.js** - Navigation menu based on user role
- **Footer.js** - Application footer

### Authentication Components
- **Login.js** - Login form
- **Register.js** - Registration form
- **ProtectedRoute.js** - Route protection wrapper

### Attendance Components
- **ClockInOutWidget.js** - Prominent clock in/out button
- **AdminAttendanceDashboard.js** - Admin dashboard
- **EmployeeAttendanceView.js** - Employee attendance interface
- **AttendanceHistory.js** - Attendance history display

### User Management
- **UserList.js** - User listing for admin/hr
- **UserProfile.js** - User profile view/edit
- **EmployeeManagement.js** - Employee management interface

### Leave Management
- **LeaveRequestForm.js** - Leave request submission
- **LeaveRequestsList.js** - Leave requests listing
- **LeaveApproval.js** - Leave approval interface

---

## Business Logic & Rules

### Late Arrival Policy
1. **Office Hours:** 19:00 to 04:00 (next day)
2. **Grace Period:** 15 minutes (until 19:15)
3. **Late Detection:** Any clock-in after 19:15 is marked late
4. **Monthly Limit:** Maximum 3 late entries per month
5. **Salary Deduction:** 50% of daily salary for ALL days when exceeding 3 lates

### Shift Management
- **Day Shift:** 09:00 - 17:00 (IT department only)
- **Night Shift:** 19:00 - 04:00 (Operations, Support)
- **Flexible:** Can work either shift based on department eligibility

### Work Duration Validation
- **Minimum Hours:** 9 hours required per day
- **Early Clock-out:** Blocked if less than 9 hours worked
- **Overtime:** Calculated for hours beyond 8 hours

### Geofencing
- **Office Location:** 28.623680687199343, 77.37996646488854
- **Radius:** 100 meters
- **Validation:** Location must be within geofence for valid attendance

---

## Test Data Setup

### Users Created (Password: password123 for all)

**Admin:**
- admin@hrflow.com - System Administrator

**HR:**
- hr.manager@hrflow.com - HR Manager
- hr.specialist@hrflow.com - HR Specialist

**Managers:**
- it.manager@hrflow.com - IT Manager
- ops.manager@hrflow.com - Operations Manager

**Employees:**
- john.employee@hrflow.com - Software Developer (IT)
- jane.employee@hrflow.com - UI/UX Designer (IT)
- robert.employee@hrflow.com - Operations Specialist (Operations)
- lisa.employee@hrflow.com - Customer Support Rep (Support)
- james.employee@hrflow.com - Technical Support (Support)

### Attendance Data
- **210 records** total (21 days × 10 users)
- **42 late arrivals** with varying minutes (1-45 minutes)
- **30 days** of historical data
- **Realistic patterns** based on roles and departments

### Setup Scripts
- `create-test-users-and-attendance.js` - Creates test data
- `verify-data.js` - Verifies data insertion

---

## Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB Atlas account
- Git

### 1. Clone the Repository
```bash
git clone <repository-url>
cd HRFLOW
```

### 2. Backend Setup
```bash
cd backend
npm install
```

### 3. Frontend Setup
```bash
cd ../frontend
npm install
```

### 4. Environment Configuration
Create `.env` file in `backend/` directory:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://your-connection-string
JWT_SECRET=your-secret-key
JWT_EXPIRE=7d
```

### 5. Database Setup
- Create MongoDB Atlas cluster
- Update `MONGODB_URI` in `.env` file
- Run test data creation script:
```bash
cd backend
node create-test-users-and-attendance.js
```

### 6. Start the Application

**Development Mode:**
```bash
# Start both backend and frontend
npm run dev
```

**Or start individually:**
```bash
# Backend
cd backend && npm start

# Frontend (in another terminal)
cd frontend && npm start
```

### 7. Access the Application
- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:5000

---

## How to Use the System

### For Employees
1. **Login** with your credentials (all test users use `password123`)
2. **Clock In/Out** using the prominent widget in the header
3. **View your attendance** in the Dashboard
4. **Check late arrival status** and monthly summary
5. **Apply for leave** through the Leave Management section

### For Managers
1. **Monitor team attendance** through the dashboard
2. **Approve/reject leave requests** from your team members
3. **View department analytics** and late arrival patterns
4. **Export attendance data** for reporting

### For HR
1. **Manage all employees** through User Management
2. **Handle leave requests** across departments
3. **Generate reports** and export data
4. **Monitor company-wide attendance patterns**

### For Admin
1. **Full system access** to all features
2. **User management** and role assignments
3. **System configuration** and settings
4. **Complete analytics** and reporting

---

## Future Enhancements

### Planned Features
1. **Mobile Application** - React Native app for mobile attendance
2. **Biometric Authentication** - Fingerprint/Face recognition
3. **Advanced Reporting** - Custom reports and analytics
4. **Payroll Integration** - Automatic salary calculations
5. **Notification System** - Email/SMS alerts for important events
6. **Performance Management** - Employee performance tracking
7. **Recruitment Module** - Job posting and applicant tracking
8. **Document Management** - Employee document storage
9. **Training Management** - Training program tracking
10. **Asset Management** - Company asset assignment

### Technical Improvements
1. **Microservices Architecture** - Split into smaller services
2. **Redis Caching** - Improve performance with caching
3. **Docker Containerization** - Easy deployment and scaling
4. **CI/CD Pipeline** - Automated testing and deployment
5. **Enhanced Security** - Multi-factor authentication
6. **API Rate Limiting** - Prevent abuse
7. **Database Optimization** - Improve query performance

---

## Troubleshooting

### Common Issues

#### 1. Database Connection Issues
**Problem:** Cannot connect to MongoDB Atlas
**Solution:**
- Check internet connection
- Verify MongoDB Atlas cluster is running
- Update `MONGODB_URI` in `.env` file
- Check IP whitelist in MongoDB Atlas settings

#### 2. Authentication Issues
**Problem:** Login not working
**Solution:**
- Verify user credentials (test users use `password123`)
- Check JWT_SECRET in `.env` file
- Clear browser cache and cookies
- Check backend console for errors

#### 3. Clock In/Out Not Working
**Problem:** Cannot clock in or out
**Solution:**
- Check browser location permissions
- Verify geolocation coordinates
- Check if user already clocked in/out for the day
- Check backend logs for validation errors

#### 4. Late Arrival Not Detected
**Problem:** Late arrivals not being marked
**Solution:**
- Check system time and timezone
- Verify grace period settings (15 minutes)
- Check shift assignment for user
- Review attendance validation logic

#### 5. Frontend Not Loading
**Problem:** Frontend shows blank page or errors
**Solution:**
- Check if backend is running on port 5000
- Verify API endpoints are accessible
- Check browser console for JavaScript errors
- Clear browser cache

#### 6. Export Functionality Not Working
**Problem:** Cannot export attendance data
**Solution:**
- Check user permissions (admin/hr only)
- Verify backend export endpoints
- Check browser download settings
- Review file size limits

### Debug Mode
Enable debug mode by setting:
```env
NODE_ENV=development
DEBUG=hrflow:*
```

### Log Files
- **Backend logs:** Console output
- **Frontend logs:** Browser developer console
- **Database logs:** MongoDB Atlas dashboard

### Support
For technical support:
1. Check this documentation first
2. Review error messages in logs
3. Test with different user roles
4. Verify all environment variables are set correctly

---

## Conclusion

HRFlow is a robust, scalable HR management system that addresses real business needs for attendance tracking and employee management. The system provides comprehensive features for employees, managers, HR personnel, and administrators with role-based access control and real-time monitoring capabilities.

The implementation follows industry best practices for security, performance, and user experience. The modular architecture allows for easy extension and maintenance. With the test data provided, you can immediately start exploring all features of the system.

For any questions or support, refer to the troubleshooting section or review the code comments for detailed explanations of specific implementations.
