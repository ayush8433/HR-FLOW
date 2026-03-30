const express = require('express');
const router = express.Router();
const { auth, authorize, checkPermission } = require('../middleware/auth');
const { payrollErrorHandler, asyncPayrollHandler, validatePayrollRequest } = require('../middleware/payrollErrorHandler');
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
  generateEnhancedPayslip,
  triggerEndOfMonthPayroll,
  calculateWorkingDays,
  getPayrollConfiguration,
  updatePayrollConfiguration,
  previewPayrollGeneration,
  getPayrollGenerationStatus
} = require('../controllers/payrollController');

// All routes require authentication
router.use(auth);

// Apply validation middleware to routes that need it
router.use('/generate', validatePayrollRequest);
router.use('/calculate', validatePayrollRequest);
router.use('/preview', validatePayrollRequest);
router.use('/status', validatePayrollRequest);

// Create payroll (HR, Admin)
router.post('/', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(createPayroll)
);

// Get payrolls
router.get('/', asyncPayrollHandler(getPayrolls));

// Get payroll statistics
router.get('/stats', asyncPayrollHandler(getPayrollStats));

// Get payroll configuration (HR, Admin)
router.get('/configuration', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(getPayrollConfiguration)
);

// Update payroll configuration (HR, Admin)
router.put('/configuration', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(updatePayrollConfiguration)
);

// Get payroll summary for period (HR, Admin)
router.get('/summary', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(getPayrollSummary)
);

// Process bulk payments (HR, Admin)
router.post('/process-bulk', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(processBulkPayments)
);

// Generate attendance-based payroll (HR, Admin)
router.post('/generate/from-attendance', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(generateAttendanceBasedPayroll)
);

// Generate monthly payroll for all employees (HR, Admin)
router.post('/generate/monthly', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(generateMonthlyPayroll)
);

// Trigger end-of-month payroll generation with Sunday exclusion (HR, Admin)
router.post('/generate/end-of-month', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(triggerEndOfMonthPayroll)
);

// Calculate working days for a period (All authenticated users)
router.get('/calculate/working-days', 
  asyncPayrollHandler(calculateWorkingDays)
);

// Preview payroll generation before finalizing (HR, Admin)
router.get('/preview', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(previewPayrollGeneration)
);

// Get payroll generation status and progress (HR, Admin)
router.get('/status', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(getPayrollGenerationStatus)
);

// Get specific payroll (must be last)
router.get('/:id', asyncPayrollHandler(getPayrollById));

// Generate payslip
router.get('/:id/payslip', asyncPayrollHandler(generatePayslip));

// Update payroll (HR, Admin)
router.put('/:id', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(updatePayroll)
);

// Approve payroll (HR, Admin)
router.put('/:id/approve', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(approvePayroll)
);

// Process payroll (HR, Admin)
router.put('/:id/process', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(processPayroll)
);

// Recalculate payroll based on attendance (HR, Admin)
router.put('/:id/recalculate', 
  authorize('admin', 'hr'),
  asyncPayrollHandler(recalculatePayroll)
);

// Generate enhanced payslip with attendance details
router.get('/:id/payslip/enhanced', 
  asyncPayrollHandler(generateEnhancedPayslip)
);

// Apply error handling middleware to all payroll routes
router.use(payrollErrorHandler);

module.exports = router;
