// Remove demoDatabase import
// const demoDatabase = require('../utils/demoDatabase');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Performance = require('../models/Performance');
const User = require('../models/User');

// Update employee shift assignment
const updateShiftAssignment = async (req, res) => {
  try {
    const { id } = req.params;
    const { shiftAssignment, shiftEligibility, reason } = req.body;
    
    // Validate shift assignment
    const validAssignments = ['day', 'night', 'flexible'];
    if (!validAssignments.includes(shiftAssignment)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid shift assignment. Must be day, night, or flexible'
      });
    }
    
    // Find employee
    const employee = await User.findById(id);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }
    
    // Check permissions
    if (req.user.role === 'employee' && id !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own shift assignment'
      });
    }
    
    // Store old assignment for audit
    const oldAssignment = employee.employment.shiftAssignment;
    
    // Update shift assignment
    employee.employment.shiftAssignment = shiftAssignment;
    
    // Auto-set shift eligibility if not provided
    if (shiftEligibility && Array.isArray(shiftEligibility)) {
      employee.employment.shiftEligibility = shiftEligibility;
    }
    
    // Save changes
    await employee.save();
    
    // Log the change for audit purposes
    console.log(`Shift assignment updated for employee ${employee.employment.employeeId}: ${oldAssignment} -> ${shiftAssignment} by ${req.user.email}`);
    
    res.json({
      success: true,
      message: 'Shift assignment updated successfully',
      data: {
        employeeId: employee.employment.employeeId,
        oldAssignment,
        newAssignment: shiftAssignment,
        shiftEligibility: employee.employment.shiftEligibility,
        department: employee.employment.department,
        updatedBy: req.user.email,
        reason: reason || 'Shift assignment update'
      }
    });
    
  } catch (error) {
    console.error('Error updating shift assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating shift assignment'
    });
  }
};

// Bulk shift assignment for departments
const bulkUpdateShiftAssignment = async (req, res) => {
  try {
    const { department, shiftAssignment, shiftEligibility, reason } = req.body;
    
    // Validate permissions (only admin/hr can do bulk updates)
    if (!['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Only administrators and HR can perform bulk shift assignments'
      });
    }
    
    // Validate shift assignment
    const validAssignments = ['day', 'night', 'flexible'];
    if (!validAssignments.includes(shiftAssignment)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid shift assignment. Must be day, night, or flexible'
      });
    }
    
    // Find all employees in the department
    const employees = await User.find({ 'employment.department': department });
    
    if (employees.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No employees found in department: ${department}`
      });
    }
    
    // Update all employees
    const updatePromises = employees.map(async (employee) => {
      const oldAssignment = employee.employment.shiftAssignment;
      employee.employment.shiftAssignment = shiftAssignment;
      
      if (shiftEligibility && Array.isArray(shiftEligibility)) {
        employee.employment.shiftEligibility = shiftEligibility;
      }
      
      await employee.save();
      
      return {
        employeeId: employee.employment.employeeId,
        name: `${employee.profile.firstName} ${employee.profile.lastName}`,
        oldAssignment,
        newAssignment: shiftAssignment
      };
    });
    
    const results = await Promise.all(updatePromises);
    
    console.log(`Bulk shift assignment completed for ${results.length} employees in ${department} by ${req.user.email}`);
    
    res.json({
      success: true,
      message: `Successfully updated shift assignment for ${results.length} employees in ${department}`,
      data: {
        department,
        shiftAssignment,
        updatedCount: results.length,
        updatedBy: req.user.email,
        reason: reason || `Bulk shift assignment for ${department}`,
        employees: results
      }
    });
    
  } catch (error) {
    console.error('Error in bulk shift assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while performing bulk shift assignment'
    });
  }
};

// Get shift compliance report
const getShiftComplianceReport = async (req, res) => {
  try {
    const { department, dateRange, shiftType } = req.query;
    
    // Build date filter
    let dateFilter = {};
    if (dateRange) {
      const { start, end } = JSON.parse(dateRange);
      dateFilter = {
        date: {
          $gte: new Date(start),
          $lte: new Date(end)
        }
      };
    } else {
      // Default to last 30 days
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 30);
      dateFilter = {
        date: {
          $gte: startDate,
          $lte: endDate
        }
      };
    }
    
    // Build additional filters
    let additionalFilters = {};
    if (department) {
      // Get employees in department first
      const employees = await User.find({ 'employment.department': department }).select('_id');
      const employeeIds = employees.map(emp => emp._id);
      additionalFilters.employee = { $in: employeeIds };
    }
    
    if (shiftType) {
      additionalFilters.actualShift = shiftType;
    }
    
    // Get attendance records
    const attendanceRecords = await Attendance.find({
      ...dateFilter,
      ...additionalFilters
    }).populate('employee', 'profile.firstName profile.lastName employment.department employment.shiftAssignment');
    
    // Calculate compliance metrics
    const totalRecords = attendanceRecords.length;
    const earlyClockIns = attendanceRecords.filter(record => record.earlyClockIn).length;
    const lateArrivals = attendanceRecords.filter(record => record.status === 'late').length;
    
    // Group by shift type
    const shiftBreakdown = attendanceRecords.reduce((acc, record) => {
      const shift = record.actualShift || 'unassigned';
      if (!acc[shift]) {
        acc[shift] = {
          total: 0,
          earlyClockIn: 0,
          lateArrival: 0,
          averageEarlyMinutes: 0
        };
      }
      acc[shift].total++;
      if (record.earlyClockIn) {
        acc[shift].earlyClockIn++;
        acc[shift].averageEarlyMinutes += record.earlyClockInMinutes || 0;
      }
      if (record.status === 'late') {
        acc[shift].lateArrival++;
      }
      return acc;
    }, {});
    
    // Calculate averages
    Object.keys(shiftBreakdown).forEach(shift => {
      const shiftData = shiftBreakdown[shift];
      if (shiftData.earlyClockIn > 0) {
        shiftData.averageEarlyMinutes = Math.round(shiftData.averageEarlyMinutes / shiftData.earlyClockIn);
      }
    });
    
    res.json({
      success: true,
      data: {
        summary: {
          totalAttendanceRecords: totalRecords,
          earlyClockIns,
          lateArrivals,
          earlyClockInPercentage: totalRecords > 0 ? (earlyClockIns / totalRecords * 100).toFixed(2) : 0,
          lateArrivalPercentage: totalRecords > 0 ? (lateArrivals / totalRecords * 100).toFixed(2) : 0
        },
        shiftBreakdown,
        filters: {
          department,
          dateRange: dateFilter.date,
          shiftType
        }
      }
    });
    
  } catch (error) {
    console.error('Error generating shift compliance report:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while generating shift compliance report'
    });
  }
};

const getAllEmployees = async (req, res) => {
  try {
    console.log('=== GET ALL EMPLOYEES DEBUG ===');
    console.log('User role:', req.user.role);
    console.log('User ID:', req.user._id);
    console.log('Query params:', req.query);
    console.log('PayrollAccess param:', req.query.payrollAccess);
    
    const {
      page = 1,
      limit = 10,
      department,
      position,
      status,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build query
    const query = {};
    
    // Role-based filtering - For payroll purposes, allow broader access
    if (req.user.role === 'manager') {
      // Managers can only see their direct reports
      query['employment.manager'] = req.user._id;
      console.log('Manager filter applied - showing direct reports only');
    } else if (req.user.role === 'employee') {
      // For payroll dropdown, allow employees to see all active employees
      // This is needed for payroll creation functionality
      if (req.query.payrollAccess) {
        // Allow access to all active employees for payroll dropdown
        query.status = 'active';
        console.log('Employee payroll access granted - showing all active employees');
      } else {
        // Employees can only see themselves for other operations
        query._id = req.user._id;
        console.log('Employee self-access only');
      }
    }
    // Admin and HR can see all employees (no filtering needed)
    if (['admin', 'hr'].includes(req.user.role)) {
      console.log('Admin/HR access - showing all employees');
    }
    
    // Additional filters
    if (department) query['employment.department'] = department;
    if (position) query['employment.position'] = position;
    if (status) query.status = status;
    
    if (search) {
      query.$or = [
        { 'profile.firstName': { $regex: search, $options: 'i' } },
        { 'profile.lastName': { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { 'employment.employeeId': { $regex: search, $options: 'i' } }
      ];
    }

    // Build sort
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const User = require('../models/User');
    const employees = await User.find(query)
      .populate('employment.manager', 'profile.firstName profile.lastName email')
      .sort(sort)
      .skip(skip)
      .limit(limitNum)
      .select('-password');

    const total = await User.countDocuments(query);

    console.log('Query executed:', JSON.stringify(query, null, 2));
    console.log('Employees found:', employees.length);
    console.log('Total employees count:', total);
    console.log('First few employees:', employees.slice(0, 3).map(emp => ({
      id: emp._id,
      name: `${emp.profile?.firstName} ${emp.profile?.lastName}`,
      email: emp.email,
      status: emp.status,
      employeeId: emp.employment?.employeeId
    })));

    res.json({
      message: 'Employees retrieved successfully',
      employees,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get employees error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching employees' });
  }
};

const getEmployeeById = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Enhanced ObjectId validation with detailed logging
    console.log('=== Get Employee By ID ===');
    console.log('Employee ID:', id);
    console.log('Requesting user:', req.user.email, 'Role:', req.user.role);

    // Validate ObjectId format
    if (!require('mongoose').Types.ObjectId.isValid(id)) {
      console.log('Invalid ObjectId format:', id);
      return res.status(400).json({ 
        success: false,
        message: 'Invalid employee ID format. Please provide a valid employee ID.' 
      });
    }

    const User = require('../models/User');
    const employee = await User.findById(id)
      .populate('employment.manager', 'profile.firstName profile.lastName email')
      .select('-password');

    if (!employee) {
      console.log('Employee not found with ID:', id);
      return res.status(404).json({ 
        success: false,
        message: 'Employee not found. The employee may have been deleted or you may not have permission to view this employee.' 
      });
    }

    console.log('Employee found successfully:', employee.email);
    res.json({
      success: true,
      message: 'Employee retrieved successfully',
      employee
    });
  } catch (error) {
    console.error('=== Get Employee By ID Error ===');
    console.error('Error:', error.message);
    console.error('Stack:', error.stack);
    
    if (process.env.NODE_ENV === 'development') {
      console.error('Full error object:', error);
    }
    
    // Handle CastError for invalid ObjectId
    if (error.name === 'CastError') {
      console.error('Cast error - invalid ObjectId format');
      return res.status(400).json({ 
        success: false,
        message: 'Invalid employee ID format. Please provide a valid employee ID.' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      message: 'Server error while fetching employee',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

const createEmployee = async (req, res) => {
  try {
    const {
      email,
      password,
      role,
      profile,
      employment,
      permissions
    } = req.body;

    const User = require('../models/User');
    
    // Validate required fields
    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }
    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long' });
    }
    if (!profile?.firstName) {
      return res.status(400).json({ message: 'First name is required' });
    }
    if (!profile?.lastName) {
      return res.status(400).json({ message: 'Last name is required' });
    }
    
    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Generate employee ID if not provided
    if (!employment.employeeId) {
      const timestamp = Date.now().toString().slice(-6);
      employment.employeeId = `EMP${timestamp}`;
    }

    const employeeData = {
      email,
      password,
      role: role || 'employee',
      profile,
      employment,
      permissions: permissions || [],
      status: 'active'
    };

    const employee = await User.create(employeeData);

    // Populate manager information
    const populatedEmployee = await User.findById(employee._id)
      .populate('employment.manager', 'profile.firstName profile.lastName email')
      .select('-password');

    res.status(201).json({
      message: 'Employee created successfully',
      employee: populatedEmployee
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Create employee error:', error);
    }
    
    // Provide more detailed error messages
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors 
      });
    }
    
    if (error.code === 11000) {
      // Duplicate key error
      const field = Object.keys(error.keyValue)[0];
      return res.status(400).json({ 
        message: `${field} already exists` 
      });
    }
    
    res.status(500).json({ message: 'Server error while creating employee' });
  }
};

const updateEmployee = async (req, res) => {
  try {
    console.log('=== Update Employee Request ===');
    console.log('Employee ID:', req.params.id);
    console.log('User:', req.user.email, 'Role:', req.user.role);
    console.log('Request body keys:', Object.keys(req.body));

    const { id } = req.params;
    const updates = req.body;

    // Enhanced ObjectId validation
    if (!require('mongoose').Types.ObjectId.isValid(id)) {
      console.log('Invalid ObjectId format:', id);
      return res.status(400).json({ 
        success: false,
        message: 'Invalid employee ID format. Please provide a valid employee ID.' 
      });
    }

    // Remove sensitive fields that shouldn't be updated
    const sensitiveFields = ['password', '_id', 'createdAt', '__v'];
    sensitiveFields.forEach(field => delete updates[field]);

    // Validate that required fields are present if being updated
    if (updates.profile) {
      if (updates.profile.firstName === '' || updates.profile.lastName === '') {
        console.log('Validation failed: Empty names');
        return res.status(400).json({ 
          success: false,
          message: 'First name and last name cannot be empty' 
        });
      }
    }

    if (updates.email === '') {
      console.log('Validation failed: Empty email');
      return res.status(400).json({ 
        success: false,
        message: 'Email cannot be empty' 
      });
    }

    // Validate email format if provided
    if (updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)) {
      console.log('Validation failed: Invalid email format:', updates.email);
      return res.status(400).json({ 
        success: false,
        message: 'Invalid email format' 
      });
    }

    const User = require('../models/User');
    
    // First check if employee exists
    console.log('Checking if employee exists with ID:', id);
    const existingEmployee = await User.findById(id);
    if (!existingEmployee) {
      console.log('Employee not found with ID:', id);
      return res.status(404).json({ 
        success: false,
        message: 'Employee not found. The employee may have been deleted.' 
      });
    }

    // If email is being updated, check for duplicates
    if (updates.email && updates.email !== existingEmployee.email) {
      console.log('Checking for email duplicate:', updates.email);
      const emailExists = await User.findOne({ 
        email: updates.email, 
        _id: { $ne: id } 
      });
      if (emailExists) {
        console.log('Email already exists:', updates.email);
        return res.status(400).json({ 
          success: false,
          message: 'Email already exists. Please use a different email address.' 
        });
      }
    }

    // If employeeId is being updated, check for duplicates
    if (updates.employment?.employeeId && updates.employment.employeeId !== existingEmployee.employment?.employeeId) {
      console.log('Checking for employeeId duplicate:', updates.employment.employeeId);
      const employeeIdExists = await User.findOne({ 
        'employment.employeeId': updates.employment.employeeId, 
        _id: { $ne: id } 
      });
      if (employeeIdExists) {
        console.log('Employee ID already exists:', updates.employment.employeeId);
        return res.status(400).json({ 
          success: false,
          message: 'Employee ID already exists. Please use a different employee ID.' 
        });
      }
    }

    console.log('Attempting to update employee...');
    console.log('Update fields:', Object.keys(updates));
    
    // Wrap the update operation in a try-catch to catch Mongoose errors
    try {
      // Update employee with enhanced error handling
      const employee = await User.findByIdAndUpdate(
        id, 
        { ...updates, updatedAt: new Date() },
        { new: true, runValidators: true }
      ).populate('employment.manager', 'profile.firstName profile.lastName email')
       .select('-password');

      if (!employee) {
        console.log('Failed to update employee - not found after update');
        return res.status(404).json({ 
          success: false,
          message: 'Employee not found after update attempt' 
        });
      }

      console.log('Update successful for:', employee.email);
      res.json({
        success: true,
        message: 'Employee updated successfully',
        employee
      });
    } catch (mongooseError) {
      console.error('Mongoose update error:', mongooseError.name, mongooseError.message);
      
      // Handle specific Mongoose errors here
      if (mongooseError.name === 'CastError' || mongooseError.message.includes('Cast to')) {
        let errorMessage = 'Invalid data format provided. Please check all fields.';
        
        if (mongooseError.message.includes('Number failed')) {
          errorMessage = 'Invalid number format. Please check numeric fields like salary.';
        } else if (mongooseError.message.includes('ObjectId failed')) {
          errorMessage = 'Invalid ID format. Please check all ID fields.';
        } else if (mongooseError.message.includes('Date failed')) {
          errorMessage = 'Invalid date format. Please check date fields.';
        }
        
        return res.status(400).json({ 
          success: false,
          message: errorMessage 
        });
      }
      
      // Re-throw for the outer catch block
      throw mongooseError;
    }
  } catch (error) {
    console.error('=== Update Employee Error ===');
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    
    if (process.env.NODE_ENV === 'development') {
      console.error('Full error object:', error);
      console.error('Error stack:', error.stack);
    }
    
    // Handle validation errors specifically
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      console.error('Validation errors:', errors);
      return res.status(400).json({ 
        success: false,
        message: 'Validation failed', 
        details: errors 
      });
    }
    
    // Handle duplicate key errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || error.keyValue)[0];
      console.error('Duplicate key error for field:', field);
      return res.status(400).json({ 
        success: false,
        message: `${field} already exists. Please use a different value.` 
      });
    }
    
    // Handle cast errors (invalid ObjectId, etc.)
    if (error.name === 'CastError') {
      console.error('Cast error:', error.message);
      let errorMessage = 'Invalid data format provided. Please check all fields.';
      
      // Provide more specific messages for common cast errors
      if (error.message.includes('Cast to Number failed')) {
        errorMessage = 'Invalid number format. Please check numeric fields like salary.';
      } else if (error.message.includes('Cast to ObjectId failed')) {
        errorMessage = 'Invalid ID format. Please check all ID fields.';
      } else if (error.message.includes('Cast to Date failed')) {
        errorMessage = 'Invalid date format. Please check date fields.';
      }
      
      return res.status(400).json({ 
        success: false,
        message: errorMessage 
      });
    }
    
    // Handle Mongoose validation errors that might not be caught by ValidationError
    if (error.message && error.message.includes('Cast to')) {
      console.error('Mongoose cast error:', error.message);
      let errorMessage = 'Invalid data format provided. Please check all fields.';
      
      if (error.message.includes('Number failed')) {
        errorMessage = 'Invalid number format. Please check numeric fields like salary.';
      } else if (error.message.includes('ObjectId failed')) {
        errorMessage = 'Invalid ID format. Please check all ID fields.';
      } else if (error.message.includes('Date failed')) {
        errorMessage = 'Invalid date format. Please check date fields.';
      }
      
      return res.status(400).json({ 
        success: false,
        message: errorMessage 
      });
    }
    
    console.error('Generic server error during employee update');
    console.error('Error details:', {
      name: error.name,
      message: error.message,
      code: error.code,
      keyValue: error.keyValue,
      keyPattern: error.keyPattern,
      errors: error.errors
    });
    
    // Try to extract more specific error information
    let errorMessage = 'Server error while updating employee. Please try again later.';
    
    // Handle Mongoose cast errors that might not be caught by CastError
    if (error.message && error.message.includes('Cast to')) {
      console.error('Mongoose cast error detected:', error.message);
      if (error.message.includes('Number failed')) {
        errorMessage = 'Invalid number format. Please check numeric fields like salary.';
      } else if (error.message.includes('ObjectId failed')) {
        errorMessage = 'Invalid ID format. Please check all ID fields.';
      } else if (error.message.includes('Date failed')) {
        errorMessage = 'Invalid date format. Please check date fields.';
      } else {
        errorMessage = 'Invalid data format provided. Please check all fields.';
      }
      return res.status(400).json({ 
        success: false,
        message: errorMessage 
      });
    }
    
    if (error.errors) {
      const errorMessages = Object.values(error.errors).map(err => err.message);
      errorMessage = `Validation failed: ${errorMessages.join(', ')}`;
    } else if (error.message && error.message.includes('duplicate key')) {
      errorMessage = 'Duplicate entry found. Please check all unique fields.';
    } else if (error.message) {
      errorMessage = `Server error: ${error.message}`;
    }
    
    res.status(500).json({ 
      success: false,
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

const deleteEmployee = async (req, res) => {
  try {
    const { id } = req.params;

    const User = require('../models/User');
    const employee = await User.findByIdAndUpdate(
      id,
      { status: 'terminated', updatedAt: new Date() },
      { new: true }
    ).select('-password');
    
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    res.json({
      message: 'Employee deleted successfully'
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Delete employee error:', error);
    }
    res.status(500).json({ message: 'Server error while deleting employee' });
  }
};

const getEmployeeStats = async (req, res) => {
  try {
    const User = require('../models/User');
    
    // Handle development mode with demo user
    if (req.user._id === 'dev-user') {
      // Return demo data for development
      return res.json({
        message: 'Employee statistics retrieved successfully (demo mode)',
        stats: {
          total: 6,
          active: 6,
          inactive: 0,
          onLeave: 0,
          terminated: 0,
          byDepartment: [
            { _id: 'Engineering', count: 3 },
            { _id: 'HR', count: 1 },
            { _id: 'Sales', count: 2 }
          ],
          byRole: [
            { _id: 'admin', count: 1 },
            { _id: 'employee', count: 4 },
            { _id: 'hr', count: 1 }
          ]
        }
      });
    }
    
    // For non-admin users, return only basic stats
    if (req.user.role === 'employee') {
      const total = await User.countDocuments({ status: 'active' });
      return res.json({
        message: 'Employee statistics retrieved successfully',
        stats: {
          total
        }
      });
    }
    
    // For managers, return stats for their team
    let matchFilter = {};
    if (req.user.role === 'manager') {
      matchFilter = { 'employment.manager': req.user._id };
    }
    
    const stats = await User.aggregate([
      { $match: matchFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Group by department
    const departmentStats = await User.aggregate([
      { $match: { ...matchFilter, status: 'active' } },
      {
        $group: {
          _id: '$employment.department',
          count: { $sum: 1 }
        }
      }
    ]);

    // Group by role
    const roleStats = await User.aggregate([
      { $match: { ...matchFilter, status: 'active' } },
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    const total = await User.countDocuments(matchFilter);
    const active = stats.find(s => s._id === 'active')?.count || 0;
    const inactive = stats.find(s => s._id === 'inactive')?.count || 0;
    const onLeave = stats.find(s => s._id === 'on-leave')?.count || 0;
    const terminated = stats.find(s => s._id === 'terminated')?.count || 0;

    res.json({
      message: 'Employee statistics retrieved successfully',
      stats: {
        total,
        active,
        inactive,
        onLeave,
        terminated,
        byDepartment: departmentStats,
        byRole: roleStats
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get employee stats error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching employee statistics' });
  }
};

const getEmployeeDashboard = async (req, res) => {
  try {
    const { id } = req.params;
    const currentMonth = new Date();
    currentMonth.setDate(1);
    const nextMonth = new Date(currentMonth);
    nextMonth.setMonth(nextMonth.getMonth() + 1);

    // For demo purposes, return mock dashboard data
    // In a real application, this would query actual attendance, leave, performance, and payroll data
    const dashboard = {
      attendanceStats: [
        { _id: 'present', count: 20 },
        { _id: 'absent', count: 1 },
        { _id: 'late', count: 2 }
      ],
      leaveBalance: [
        { _id: 'annual', totalDays: 15 },
        { _id: 'sick', totalDays: 10 },
        { _id: 'personal', totalDays: 5 }
      ],
      recentLeaves: [
        {
          _id: '1',
          type: 'annual',
          startDate: new Date('2024-01-15'),
          endDate: new Date('2024-01-17'),
          days: { requested: 3, approved: 3 },
          status: 'approved',
          reason: 'Family vacation',
          createdAt: new Date('2024-01-10')
        }
      ],
      performanceReviews: [
        {
          _id: '1',
          employee: id,
          reviewer: { _id: '3', profile: { firstName: 'Michael', lastName: 'Chen' } },
          period: 'Q4 2023',
          overallRating: 4.5,
          goals: ['Complete project X', 'Improve code quality'],
          achievements: ['Successfully launched new feature', 'Mentored junior developer'],
          areasForImprovement: ['Time management', 'Documentation'],
          comments: 'Excellent performance, great team player',
          status: 'approved',
          createdAt: new Date('2024-01-05')
        }
      ],
      payrollInfo: {
        _id: '1',
        employee: id,
        payPeriod: 'January 2024',
        basicSalary: 85000,
        allowances: 5000,
        deductions: 8000,
        overtime: 2000,
        netSalary: 84000,
        payDate: new Date('2024-01-31'),
        status: 'processed'
      }
    };

    res.json({
      message: 'Employee dashboard data retrieved successfully',
      dashboard
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get employee dashboard error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching employee dashboard' });
  }
};

module.exports = {
  getAllEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getEmployeeStats,
  getEmployeeDashboard,
  updateShiftAssignment,
  bulkUpdateShiftAssignment,
  getShiftComplianceReport
};
