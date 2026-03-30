require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { connectDB } = require('./config/database');
const http = require('http');
const { Server } = require('socket.io');

// Import routes
const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employees');
const attendanceRoutes = require('./routes/attendance');
const leaveRoutes = require('./routes/leave');
const payrollRoutes = require('./routes/payroll');

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server for Socket.IO
const server = http.createServer(app);

// Configure Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || ['http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:51779', 'http://127.0.0.1:3000', 'http://127.0.0.1:54520', 'http://localhost:54520'],
    credentials: true
  }
});

// Store io instance globally for access in controllers
global.io = io;

// Enhanced Socket.IO connection handling with better error management
io.on('connection', (socket) => {
  console.log('User connected to Socket.IO:', socket.id);
  
  // Set up error handling for this socket
  socket.on('error', (error) => {
    console.error(`Socket.IO error for ${socket.id}:`, error);
  });

  // Join user to role-based rooms
  socket.on('join-rooms', (userData) => {
    try {
      console.log('User joining rooms:', userData);
      
      // Validate userData
      if (!userData || typeof userData !== 'object') {
        console.error('Invalid userData received for join-rooms:', userData);
        return;
      }
      
      // Join role-based room
      if (userData.role) {
        socket.join(userData.role);
        console.log(`User ${socket.id} joined room: ${userData.role}`);
      }
      
      // Join manager-specific room if manager
      if (userData.role === 'manager' && userData.managerId) {
        socket.join(`manager-${userData.managerId}`);
        console.log(`Manager ${socket.id} joined manager room: manager-${userData.managerId}`);
      }
      
      // Join user-specific room for personal notifications
      if (userData.userId) {
        socket.join(`user-${userData.userId}`);
        console.log(`User ${socket.id} joined personal room: user-${userData.userId}`);
      }
    } catch (error) {
      console.error('Error joining rooms:', error);
    }
  });
  
  // Handle ping for connection testing
  socket.on('ping', (callback) => {
    try {
      console.log('Ping received from:', socket.id);
      if (callback && typeof callback === 'function') {
        callback('pong');
      } else {
        socket.emit('pong');
      }
    } catch (error) {
      console.error('Error handling ping:', error);
    }
  });
  
  // Handle disconnection with cleanup
  socket.on('disconnect', (reason) => {
    console.log(`User disconnected from Socket.IO: ${socket.id}, reason: ${reason}`);
    
    // Clean up any user-specific data or rooms if needed
    // This prevents memory leaks from accumulated data
  });
  
  // Handle connection errors
  socket.on('connect_error', (error) => {
    console.error(`Socket.IO connection error for ${socket.id}:`, error);
  });
  
  // Log all events for debugging (only in development)
  if (process.env.NODE_ENV === 'development') {
    socket.onAny((eventName, ...args) => {
      console.log(`Socket.IO event: ${eventName}`, args);
    });
  }
});

// Enhanced connection monitoring
setInterval(() => {
  const connectedSockets = io.sockets.sockets.size;
  if (process.env.NODE_ENV === 'development') {
    console.log(`📊 Socket.IO Status: ${connectedSockets} active connections`);
  }
}, 30000); // Check every 30 seconds

// Make io available to routes
app.set('io', io);

// Connect to database
connectDB();

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || ['http://localhost:3000', 'http://localhost:3001', 'http://127.0.0.1:51779', 'http://127.0.0.1:3000', 'http://127.0.0.1:54520', 'http://localhost:54520'],
  credentials: true
}));

// Rate limiting (more lenient for development)
const limiter = rateLimit({
  windowMs: (process.env.RATE_LIMIT_WINDOW || 15) * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'development' ? 1000 : 100, // Higher limit for development
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true, // Return rate limit info in headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  // Skip rate limiting for health checks in development
  skip: (req) => {
    return process.env.NODE_ENV === 'development' && req.path.includes('/health');
  }
});
app.use('/api/', limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files for uploads
app.use('/uploads', express.static('uploads'));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/leave', leaveRoutes);
app.use('/api/payroll', payrollRoutes);

// Health check endpoint with database status
app.get('/api/health', async (req, res) => {
  try {
    const mongoose = require('mongoose');
    const dbStatus = mongoose.connection.readyState;
    const dbStatusText = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };
    
    const healthInfo = {
      status: 'OK',
      message: 'HRFlow API is running',
      timestamp: new Date().toISOString(),
      database: {
        status: dbStatusText[dbStatus] || 'unknown',
        host: mongoose.connection.host || 'unknown',
        name: mongoose.connection.name || 'unknown'
      },
      socketIO: {
        activeConnections: global.io ? global.io.sockets.sockets.size : 0
      },
      environment: process.env.NODE_ENV || 'development'
    };
    
    // If database is disconnected, mark health as degraded
    if (dbStatus !== 1) {
      healthInfo.status = 'DEGRADED';
      healthInfo.message = 'API running but database connection issues detected';
    }
    
    res.status(dbStatus === 1 ? 200 : 503).json(healthInfo);
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      message: 'Health check failed',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.log('🔥 Global error handler called:', err.name, err.message);
  
  // Log error details for debugging (remove in production)
  if (process.env.NODE_ENV === 'development') {
    console.error('Error details:', {
      message: err.message,
      stack: err.stack,
      url: req.url,
      method: req.method
    });
  }
  
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({
      message: 'Validation Error',
      errors
    });
  }
  
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(400).json({
      message: `${field} already exists`
    });
  }
  
  // Handle Mongoose CastError
  if (err.name === 'CastError' || (err.message && err.message.includes('Cast to'))) {
    let errorMessage = 'Invalid data format provided. Please check all fields.';
    
    if (err.message && err.message.includes('Number failed')) {
      errorMessage = 'Invalid number format. Please check numeric fields like salary.';
    } else if (err.message && err.message.includes('ObjectId failed')) {
      errorMessage = 'Invalid ID format. Please check all ID fields.';
    } else if (err.message && err.message.includes('Date failed')) {
      errorMessage = 'Invalid date format. Please check date fields.';
    }
    
    return res.status(400).json({
      message: errorMessage
    });
  }
  
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      message: 'Invalid token'
    });
  }
  
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      message: 'Token expired'
    });
  }
  
  res.status(500).json({
    message: 'Internal server error'
  });
});

// Connect to database and start server
const startServer = async () => {
  try {
    await connectDB();
    
    // Initialize attendance scheduler
    const attendanceScheduler = require('./services/attendanceScheduler');
    await attendanceScheduler.initialize();
    
    // Handle potential port conflicts
    server.listen(PORT, '0.0.0.0', () => {
      if (process.env.NODE_ENV === 'development') {
        console.log(`🚀 Server is running on port ${PORT}`);
        console.log(`📝 Environment: ${process.env.NODE_ENV || 'development'}`);
        console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
        console.log(`🔌 Socket.IO enabled for real-time updates`);
        console.log(`⏰ Attendance scheduler initialized`);
      }
    });
    
    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use. Please kill the process using this port or change the PORT.`);
        console.log(`💡 To find the process: netstat -ano | findstr :${PORT}`);
        console.log(`💡 To kill the process: taskkill /PID <PID> /F`);
      } else {
        console.error('❌ Server error:', error);
      }
      process.exit(1);
    });
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  
  const attendanceScheduler = require('./services/attendanceScheduler');
  attendanceScheduler.stop();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...');
  
  const attendanceScheduler = require('./services/attendanceScheduler');
  attendanceScheduler.stop();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

startServer();
