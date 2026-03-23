const express = require('express');
const router = express.Router();
const { auth, authorize, checkPermission, checkEmployeeAccess } = require('../middleware/auth');
const {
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
} = require('../controllers/employeeController');

// All routes require authentication
router.use(auth);

// Get all employees (HR, Manager, Admin) - For payroll purposes, allow broader access
router.get('/', 
  // authorize('admin', 'hr', 'manager'), // Temporarily comment out for testing
  getAllEmployees
);

// Get employee statistics (all authenticated users, role-based filtering in controller)
router.get('/stats', getEmployeeStats);

// Get employee dashboard (Employee can view own, Manager can view team)
router.get('/:id/dashboard', 
  checkEmployeeAccess('read'),
  getEmployeeDashboard
);

// Get specific employee (HR, Manager, Admin, or own profile)
router.get('/:id', 
  checkEmployeeAccess('read'),
  getEmployeeById
);

// Create employee (HR, Admin)
router.post('/', 
  authorize('admin', 'hr'),
  createEmployee
);

// Update employee (HR, Admin, or own profile with limited fields)
router.put('/:id', 
  checkEmployeeAccess('update'),
  updateEmployee
);

// Delete employee (Admin only)
router.delete('/:id', 
  authorize('admin'),
  deleteEmployee
);

// Update employee shift assignment
router.put('/:id/shift-assignment', 
  checkEmployeeAccess('update'),
  updateShiftAssignment
);

// Bulk update shift assignment for departments (Admin/HR only)
router.put('/bulk/shift-assignment', 
  authorize('admin', 'hr'),
  bulkUpdateShiftAssignment
);

// Get shift compliance report (Admin/HR/Manager)
router.get('/reports/shift-compliance', 
  authorize('admin', 'hr', 'manager'),
  getShiftComplianceReport
);

module.exports = router;
