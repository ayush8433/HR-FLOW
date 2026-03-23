# HRFlow - Comprehensive HR Management System

A modern, full-stack HR Management System built with Node.js, Express, MongoDB, and React.

## 🚀 Features

### Core Modules
- **Employee Management**: Complete CRUD operations for employee data
- **Attendance Tracking**: Clock in/out, break management, attendance reports
- **Leave Management**: Leave requests, approvals, balance tracking
- **Payroll Management**: Salary calculations, payslip generation, tax deductions
<!-- - **Performance Management**: Performance reviews, goal setting, feedback -->
<!-- - **Recruitment System**: Job postings, application tracking, interview scheduling -->

### Key Features
- Role-based access control (Admin, HR, Manager, Employee)
- Real-time dashboard with analytics
- Responsive design for all devices
- RESTful API with comprehensive documentation
- Secure authentication and authorization
- Email notifications for important events
- Data export capabilities (PDF, Excel)
- Audit trail for all activities

## 🛠 Technology Stack

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM for MongoDB
- **JWT** - Authentication
- **bcryptjs** - Password hashing
- **Multer** - File uploads
- **Nodemailer** - Email service
- **PDFKit** - PDF generation
- **ExcelJS** - Excel file generation

### Frontend
- **React** - UI framework
- **React Router** - Navigation
- **React Query** - Data fetching and caching
- **React Hook Form** - Form handling
- **Tailwind CSS** - Styling
- **Heroicons** - Icons
- **Axios** - HTTP client

## 📋 Prerequisites

- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

## 🚀 Installation

### Backend Setup

1. Clone the repository:
```bash
git clone <repository-url>
cd HRFLOW
```

2. Install backend dependencies:
```bash
cd backend
npm install
```

3. Create environment file:
```bash
cp .env.example .env
```

4. Configure environment variables:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/hrflow
JWT_SECRET=your-super-secret-jwt-key-here
JWT_EXPIRE=7d

# Email Configuration
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

5. Start the backend server:
```bash
npm run dev
```

### Frontend Setup

1. Install frontend dependencies:
```bash
cd frontend
npm install
```

2. Start the frontend development server:
```bash
npm start
```

## 🗄 Database Setup

1. Make sure MongoDB is running on your system
2. The application will automatically create the database and collections
3. For initial setup, you can run the seed script (if available):
```bash
npm run seed
```

## 🔐 Default Login Credentials

For testing purposes, you can use these default credentials:

- **Admin**: admin@hrflow.com / admin123
- **HR**: hr@hrflow.com / hr123
- **Manager**: manager@hrflow.com / manager123
- **Employee**: employee@hrflow.com / employee123

## 📚 API Documentation

The API documentation is available at `http://localhost:5000/api-docs` (when Swagger is configured)

### Main API Endpoints

#### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update user profile

#### Employees
- `GET /api/employees` - Get all employees
- `GET /api/employees/:id` - Get employee by ID
- `POST /api/employees` - Create new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee

#### Attendance
- `POST /api/attendance/clock-in` - Clock in
- `POST /api/attendance/clock-out` - Clock out
- `GET /api/attendance/history` - Get attendance history
- `GET /api/attendance/today` - Get today's attendance

#### Leave
- `POST /api/leave` - Create leave request
- `GET /api/leave` - Get leave requests
- `PUT /api/leave/:id/approve` - Approve leave request
- `PUT /api/leave/:id/reject` - Reject leave request

#### Payroll
- `POST /api/payroll` - Create payroll
- `GET /api/payroll` - Get payroll records
- `GET /api/payroll/:id/payslip` - Generate payslip

## 🎯 Usage

1. **Login**: Use the default credentials or create a new account
2. **Dashboard**: View overview of all HR activities
3. **Employee Management**: Add, edit, and manage employee data
4. **Attendance**: Track daily attendance and generate reports
5. **Leave Management**: Handle leave requests and approvals
6. **Payroll**: Process salaries and generate payslips
<!-- 7. **Performance**: Conduct performance reviews and track goals -->
<!-- 8. **Recruitment**: Manage job postings and applications -->

## 🔧 Configuration

### Environment Variables

Key environment variables to configure:

- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret key for JWT tokens
- `EMAIL_HOST`: SMTP server for emails
- `EMAIL_USER`: Email username
- `EMAIL_PASS`: Email password

### Role Permissions

- **Admin**: Full access to all modules
- **HR**: Manage employees, attendance, leave, payroll
- **Manager**: View team data, approve requests
- **Employee**: View own data, request leave, mark attendance

## 🧪 Testing

Run the test suite:

```bash
# Backend tests
cd backend
npm test

# Frontend tests
cd frontend
npm test
```

## 📦 Deployment

### Backend Deployment

1. Set production environment variables
2. Build the application:
```bash
npm run build
```
3. Start the production server:
```bash
npm start
```

### Frontend Deployment

1. Build the React application:
```bash
npm run build
```
2. Deploy the `build` folder to your hosting service

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new features
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Contact the development team

## 🔄 Updates

Regular updates are planned to include:
- Advanced reporting and analytics
- Mobile app development
- Integration with third-party HR systems
- AI-powered features for recruitment
- Enhanced security features

## 📊 Project Status

This is a comprehensive HR Management System with the following completion status:

- ✅ Backend API (Complete)
- ✅ Frontend UI (Basic implementation)
- ✅ Authentication System
- ✅ Employee Management
- ✅ Attendance Tracking
- ✅ Leave Management
- ✅ Payroll Management
<!-- - 🚧 Performance Management (In Progress) -->
<!-- - 🚧 Recruitment System (In Progress) -->
- 📋 Documentation (In Progress)
- 📋 Testing (Pending)
