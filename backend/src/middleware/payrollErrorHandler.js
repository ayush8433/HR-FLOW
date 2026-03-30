// Payroll-specific error handling middleware
const payrollErrorHandler = (err, req, res, next) => {
  console.error('🔥 [PAYROLL ERROR] Error details:', {
    message: err.message,
    stack: err.stack,
    name: err.name,
    code: err.code,
    path: req.path,
    method: req.method,
    user: req.user?.id || 'anonymous',
    timestamp: new Date().toISOString()
  });

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
      type: 'validation_error'
    });
  }

  // Mongoose cast error
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid data format',
      details: `Invalid ${err.path}: ${err.value}`,
      type: 'cast_error'
    });
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(400).json({
      success: false,
      message: 'Duplicate entry',
      details: `${field} already exists`,
      type: 'duplicate_error'
    });
  }

  // MongoDB timeout error
  if (err.name === 'MongoTimeoutError' || err.message.includes('timeout')) {
    return res.status(503).json({
      success: false,
      message: 'Database operation timed out',
      details: 'Please try again later',
      type: 'timeout_error'
    });
  }

  // MongoDB connection error
  if (err.name === 'MongoNetworkError' || err.message.includes('connection')) {
    return res.status(503).json({
      success: false,
      message: 'Database connection error',
      details: 'Unable to connect to database',
      type: 'connection_error'
    });
  }

  // Payroll calculation errors
  if (err.message.includes('payroll calculation') || err.message.includes('salary calculation')) {
    return res.status(400).json({
      success: false,
      message: 'Payroll calculation error',
      details: err.message,
      type: 'calculation_error'
    });
  }

  // Authorization errors
  if (err.message.includes('Access denied') || err.message.includes('Unauthorized')) {
    return res.status(403).json({
      success: false,
      message: 'Access denied',
      details: 'You do not have permission to perform this action',
      type: 'authorization_error'
    });
  }

  // Default error response
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || 'Internal server error';

  res.status(statusCode).json({
    success: false,
    message,
    type: 'general_error',
    ...(process.env.NODE_ENV === 'development' && {
      stack: err.stack,
      details: err.details || err
    }),
    timestamp: new Date().toISOString()
  });
};

// Async error wrapper for payroll routes
const asyncPayrollHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Payroll route validator middleware
const validatePayrollRequest = (req, res, next) => {
  // Validate common payroll request parameters
  const { startDate, endDate, employeeId, year, month } = req.body || req.query;

  // Validate dates
  if (startDate && isNaN(Date.parse(startDate))) {
    return res.status(400).json({
      success: false,
      message: 'Invalid start date format',
      type: 'validation_error'
    });
  }

  if (endDate && isNaN(Date.parse(endDate))) {
    return res.status(400).json({
      success: false,
      message: 'Invalid end date format',
      type: 'validation_error'
    });
  }

  // Validate year and month
  if (year && (isNaN(year) || year < 2020 || year > 2030)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid year. Must be between 2020 and 2030',
      type: 'validation_error'
    });
  }

  if (month && (isNaN(month) || month < 1 || month > 12)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid month. Must be between 1 and 12',
      type: 'validation_error'
    });
  }

  // Validate date range
  if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
    return res.status(400).json({
      success: false,
      message: 'Start date must be before end date',
      type: 'validation_error'
    });
  }

  next();
};

module.exports = {
  payrollErrorHandler,
  asyncPayrollHandler,
  validatePayrollRequest
};
