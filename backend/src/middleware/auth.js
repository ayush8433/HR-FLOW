const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    // Development mode bypass - allow demo user without token or with demo token
    if (process.env.NODE_ENV === 'development') {
      // Allow requests without token or with demo token
      if (!token || token === 'demo-token' || token === 'dev-token') {
        const mongoose = require('mongoose');
        const demoUser = {
          _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'), // Valid ObjectId
          email: 'demo@hrflow.com',
          role: 'admin',
          status: 'active',
          permissions: [
            { resource: 'attendance', actions: ['read', 'create', 'update'] },
            { resource: 'employees', actions: ['read', 'create', 'update'] },
            { resource: 'leave', actions: ['read', 'create', 'update'] }
          ]
        };
        req.user = demoUser;
        return next();
      }
    }
    
    if (!token) {
      return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
    const user = await User.findById(decoded.id);
    
    if (!user) {
      return res.status(401).json({ message: 'Invalid token. User not found.' });
    }

    if (user.status !== 'active') {
      return res.status(401).json({ message: 'Account is not active.' });
    }

    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Invalid token.' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    // Development mode bypass
    if (process.env.NODE_ENV === 'development') {
      const token = req.header('Authorization')?.replace('Bearer ', '');
      if (!token || token === 'demo-token' || token === 'dev-token') {
        const mongoose = require('mongoose');
        const demoUser = {
          _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'),
          role: 'admin',
          status: 'active',
          permissions: [
            { resource: 'attendance', actions: ['read', 'create', 'update'] },
            { resource: 'employees', actions: ['read', 'create', 'update'] },
            { resource: 'leave', actions: ['read', 'create', 'update'] }
          ]
        };
        req.user = demoUser;
      }
    }

    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: 'Access denied. Insufficient permissions.' 
      });
    }
    next();
  };
};

const checkPermission = (resource, action) => {
  return async (req, res, next) => {
    const user = req.user;
    
    // Admin has all permissions
    if (user.role === 'admin') {
      return next();
    }
    
    // Check if user is trying to access their own data
    if (resource === 'employees' && action === 'read' && req.params.id === user._id.toString()) {
      return next();
    }
    
    // Check if manager is trying to access their team members
    if (user.role === 'manager' && resource === 'employees' && action === 'read') {
      const targetEmployee = await User.findById(req.params.id);
      if (targetEmployee && targetEmployee.employment.manager?.toString() === user._id.toString()) {
        return next();
      }
    }
    
    // Check user permissions
    const hasPermission = user.permissions.some(perm => 
      perm.resource === resource && perm.actions.includes(action)
    );
    
    if (!hasPermission) {
      return res.status(403).json({ 
        message: `Access denied. No permission to ${action} ${resource}.` 
      });
    }
    
    next();
  };
};

// Enhanced permission checker for employee operations
const checkEmployeeAccess = (action) => {
  return async (req, res, next) => {
    try {
      console.log('=== Employee Access Check ===');
      console.log('Action:', action, 'Target ID:', req.params.id, 'User:', req.user.email, 'Role:', req.user.role);

      // Development mode bypass
      if (process.env.NODE_ENV === 'development') {
        const token = req.header('Authorization')?.replace('Bearer ', '');
        if (!token || token === 'demo-token' || token === 'dev-token') {
          const mongoose = require('mongoose');
          const demoUser = {
            _id: new mongoose.Types.ObjectId('507f1f77bcf86cd799439011'),
            role: 'admin',
            status: 'active',
            permissions: [
              { resource: 'attendance', actions: ['read', 'create', 'update'] },
              { resource: 'employees', actions: ['read', 'create', 'update'] },
              { resource: 'leave', actions: ['read', 'create', 'update'] }
            ]
          };
          req.user = demoUser;
          console.log('Development mode: Admin access granted');
          return next(); // Admin has full access
        }
      }

      const user = req.user;
      const targetEmployeeId = req.params.id;
      
      // Validate target employee ID
      if (!targetEmployeeId) {
        console.log('Access denied: No employee ID provided');
        return res.status(400).json({ 
          success: false,
          message: 'Employee ID is required' 
        });
      }

      // Validate ObjectId format
      if (!require('mongoose').Types.ObjectId.isValid(targetEmployeeId)) {
        console.log('Access denied: Invalid ObjectId format:', targetEmployeeId);
        return res.status(400).json({ 
          success: false,
          message: 'Invalid employee ID format. Please provide a valid employee ID.' 
        });
      }
      
      // Admin has full access
      if (user.role === 'admin') {
        console.log('Access granted: User is admin');
        return next();
      }
      
      // HR can read and update but not delete
      if (user.role === 'hr') {
        if (action === 'delete') {
          console.log('Access denied: HR cannot delete employees');
          return res.status(403).json({ 
            success: false,
            message: 'Access denied. HR personnel cannot delete employees.' 
          });
        }
        console.log('Access granted: User is HR with action:', action);
        return next();
      }
      
      // Manager can read their team members and update limited info
      if (user.role === 'manager') {
        try {
          const User = require('../models/User');
          const targetEmployee = await User.findById(targetEmployeeId).select('_id employment.manager');
          
          if (!targetEmployee) {
            console.log('Access denied: Target employee not found');
            return res.status(404).json({ 
              success: false,
              message: 'Employee not found. The employee may have been deleted.' 
            });
          }
          
          const isManagerOfTarget = targetEmployee.employment.manager?.toString() === user._id.toString();
          
          if (action === 'read' && isManagerOfTarget) {
            console.log('Access granted: Manager accessing their team member');
            return next();
          }
          
          if (action === 'update' && isManagerOfTarget) {
            // Managers can only update certain fields
            const allowedUpdates = ['status', 'performance'];
            const updateKeys = Object.keys(req.body);
            const hasOnlyAllowedUpdates = updateKeys.every(key => 
              allowedUpdates.includes(key) || 
              key.startsWith('performance.') ||
              key.startsWith('employment.status')
            );
            
            if (!hasOnlyAllowedUpdates) {
              console.log('Access denied: Manager trying to update restricted fields:', updateKeys);
              return res.status(403).json({ 
                success: false,
                message: 'Access denied. Managers can only update status and performance information.' 
              });
            }
            console.log('Access granted: Manager updating allowed fields');
            return next();
          }
          
          console.log('Access denied: Manager cannot access this employee (not their team member)');
          return res.status(403).json({ 
            success: false,
            message: 'Access denied. Managers can only access their team members.' 
          });
        } catch (dbError) {
          console.error('Database error in manager permission check:', dbError.message);
          return res.status(500).json({ 
            success: false,
            message: 'Server error while checking permissions. Please try again.' 
          });
        }
      }
      
      // Employee can only access their own data
      if (user.role === 'employee') {
        if (targetEmployeeId === user._id.toString()) {
          if (action === 'read' || action === 'update') {
            // Employees can only update their own profile information
            if (action === 'update') {
              const allowedUpdates = ['profile', 'password'];
              const updateKeys = Object.keys(req.body);
              const hasOnlyAllowedUpdates = updateKeys.every(key => 
                allowedUpdates.includes(key) || 
                key.startsWith('profile.') ||
                key.startsWith('employment.') && key.includes('contact') // Allow updating contact info
              );
              
              if (!hasOnlyAllowedUpdates) {
                console.log('Access denied: Employee trying to update restricted fields:', updateKeys);
                return res.status(403).json({ 
                  success: false,
                  message: 'Access denied. Employees can only update their profile and contact information.' 
                });
              }
            }
            console.log('Access granted: Employee accessing own data');
            return next();
          }
        } else {
          console.log('Access denied: Employee trying to access another employee data');
          return res.status(403).json({ 
            success: false,
            message: 'Access denied. Employees can only access their own information.' 
          });
        }
      }
      
      console.log('Access denied: No matching permissions found for role:', user.role);
      return res.status(403).json({ 
        success: false,
        message: 'Access denied. Insufficient permissions for this operation.' 
      });
    } catch (error) {
      console.error('=== Check Employee Access Error ===');
      console.error('Error:', error.message);
      console.error('Stack:', error.stack);
      
      return res.status(500).json({ 
        success: false,
        message: 'Server error while checking permissions. Please try again.',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
      });
    }
  };
};

module.exports = { auth, authorize, checkPermission, checkEmployeeAccess };
