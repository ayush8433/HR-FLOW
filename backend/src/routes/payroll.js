const express = require('express');
const router = express.Router();
const { auth, authorize, checkPermission } = require('../middleware/auth');
const {
  createPayroll,
  getPayrolls,
  getPayrollById,
  updatePayroll,
  approvePayroll,
  processPayroll,
  generatePayslip,
  getPayrollStats,
  generateAttendanceBasedPayroll,
  generateMonthlyPayroll,
  recalculatePayroll,
  getPayrollSummary,
  processBulkPayments,
  generateEnhancedPayslip
} = require('../controllers/payrollController');

// All routes require authentication
router.use(auth);

// Create payroll (HR, Admin)
router.post('/', 
  authorize('admin', 'hr'),
  createPayroll
);

// Get payrolls
router.get('/', getPayrolls);

// Get payroll statistics
router.get('/stats', getPayrollStats);

// Get specific payroll
router.get('/:id', getPayrollById);

// Generate payslip
router.get('/:id/payslip', generatePayslip);

// Update payroll (HR, Admin)
router.put('/:id', 
  authorize('admin', 'hr'),
  updatePayroll
);

// Approve payroll (HR, Admin)
router.put('/:id/approve', 
  authorize('admin', 'hr'),
  approvePayroll
);

// Process payroll (HR, Admin)
router.put('/:id/process', 
  authorize('admin', 'hr'),
  processPayroll
);

// Generate attendance-based payroll (HR, Admin)
router.post('/generate/from-attendance', 
  authorize('admin', 'hr'),
  generateAttendanceBasedPayroll
);

// Generate monthly payroll for all employees (HR, Admin)
router.post('/generate/monthly', 
  authorize('admin', 'hr'),
  generateMonthlyPayroll
);

// Get payroll summary for period (HR, Admin)
router.get('/summary', 
  authorize('admin', 'hr'),
  getPayrollSummary
);

// Process bulk payments (HR, Admin)
router.post('/process-bulk', 
  authorize('admin', 'hr'),
  processBulkPayments
);

// Recalculate payroll based on attendance (HR, Admin)
router.put('/:id/recalculate', 
  authorize('admin', 'hr'),
  recalculatePayroll
);

// Generate enhanced payslip with attendance details
router.get('/:id/payslip/enhanced', 
  generateEnhancedPayslip
);

module.exports = router;
