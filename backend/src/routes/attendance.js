const express = require('express');
const router = express.Router();
const { auth, authorize, checkPermission } = require('../middleware/auth');
const { 
  validateAttendance, 
  checkDuplicateClockIn, 
  validateClockOut 
} = require('../middleware/attendanceValidation');
const {
  clockIn,
  clockOut,
  getAttendanceHistory,
  getTodayAttendance,
  addBreak,
  endBreak,
  getAttendanceStats,
  approveAttendance,
  getValidationStatus,
  getWorkDurationStatus,
  getAttendanceCalendar,
  getHighRiskAttendances,
  getAdminDashboard,
  exportAttendanceData,
  getPayrollSummary,
  getEmployeeLateArrivalSummary,
  getLateArrivalAnalytics,
  getAttendanceAnalytics,
  getAttendanceTrends,
  getAbsencePatterns,
  getMonthlyAttendance,
  getDateRangeAttendance,
  overrideAttendanceStatus,
  getAbsentOverrides,
  manualAbsentDetection,
  retroactiveAbsentDetection,
  processAbsentRange,
  manualAutoClockOut,
  getSchedulerStatus,
  getEmployeeAttendance,
  getEmployeeAttendanceSummary,
  debugDepartments
} = require('../controllers/attendanceController');

console.log('Attendance routes loaded');

// All routes require authentication
router.use(auth);

// Validation check endpoint (for pre-validation)
router.post('/validate', getValidationStatus);

// Clock in/out with validation middleware
router.post('/clock-in', 
  validateAttendance,
  checkDuplicateClockIn,
  clockIn
);
router.post('/clock-out', 
  validateClockOut,
  clockOut
);

// Break management
router.post('/break', addBreak);
router.put('/break/:breakIndex/end', endBreak);

// Get today's attendance
router.get('/today', getTodayAttendance);

// Get work duration status for active attendance
router.get('/work-duration-status', getWorkDurationStatus);

// Get attendance statistics
router.get('/stats', getAttendanceStats);

// Get attendance history
router.get('/history', getAttendanceHistory);

// Get attendance calendar
router.get('/calendar', getAttendanceCalendar);

// Get high-risk attendances (Admin/HR only)
router.get('/high-risk', 
  authorize('admin', 'hr'),
  getHighRiskAttendances
);

// Approve attendance (HR, Manager, Admin)
router.put('/:id/approve', 
  authorize('admin', 'hr', 'manager'),
  approveAttendance
);

// Admin dashboard endpoints
router.get('/admin/dashboard', 
  authorize('admin', 'hr'),
  getAdminDashboard
);

console.log('Admin dashboard route registered');

// Get today's attendance for admin (Admin/HR only)
router.get('/admin/today', 
  authorize('admin', 'hr'),
  getTodayAttendance
);

// Get live attendance (Admin/HR only)
router.get('/admin/live', 
  authorize('admin', 'hr'),
  getTodayAttendance
);

// Export attendance data (Admin/HR only)
router.get('/admin/export', 
  authorize('admin', 'hr'),
  exportAttendanceData
);

// Payroll summary with attendance details (Admin/HR only)
router.get('/admin/payroll-summary', 
  authorize('admin', 'hr'),
  getPayrollSummary
);

// Company-wide late arrival analytics (Admin/HR only)
router.get('/admin/late-arrival-analytics', 
  authorize('admin', 'hr'),
  getLateArrivalAnalytics
);

// Late arrivals endpoint (Admin/HR only) - alias for late-arrival-analytics
router.get('/admin/late-arrivals', 
  authorize('admin', 'hr'),
  getLateArrivalAnalytics
);

console.log('Admin late arrivals route registered');

// Employee late arrival summary
router.get('/employee/:employeeId/late-arrival-summary', 
  getEmployeeLateArrivalSummary
);

// Get employee attendance details (Admin/HR/Manager only)
router.get('/employee/:employeeId', 
  authorize('admin', 'hr', 'manager'),
  getEmployeeAttendance
);

// Get employee attendance summary (Admin/HR/Manager only)
router.get('/employee/:employeeId/summary', 
  authorize('admin', 'hr', 'manager'),
  getEmployeeAttendanceSummary
);

// Get all attendances (Admin/HR only) - moved to end to avoid conflicts
router.get('/admin', 
  authorize('admin', 'hr'),
  getAttendanceHistory
);

// Attendance analytics endpoints (Admin/HR only)
router.get('/analytics', 
  authorize('admin', 'hr'),
  getAttendanceAnalytics
);

router.get('/trends', 
  authorize('admin', 'hr'),
  getAttendanceTrends
);

router.get('/absence-patterns', 
  authorize('admin', 'hr'),
  getAbsencePatterns
);

router.get('/monthly', 
  authorize('admin', 'hr'),
  getMonthlyAttendance
);

router.get('/date-range', 
  authorize('admin', 'hr'),
  getDateRangeAttendance
);

// Debug endpoint for checking departments
router.get('/debug/departments', 
  authorize('admin', 'hr'),
  debugDepartments
);

// Override attendance status (Manager/HR/Admin only)
router.put('/:id/override-absent', 
  authorize('admin', 'hr', 'manager'),
  overrideAttendanceStatus
);

// Get absent overrides history (Admin/HR/Manager only)
router.get('/admin/absent-overrides', 
  authorize('admin', 'hr', 'manager'),
  getAbsentOverrides
);

// Manual trigger for absent detection (Admin only)
router.post('/admin/process-absent', 
  authorize('admin'),
  manualAbsentDetection
);

// Retroactive absent detection for specific date ranges (Admin only)
router.post('/admin/retroactive-absent', 
  authorize('admin'),
  retroactiveAbsentDetection
);

// Process absent detection for specific date ranges (Admin only)
router.post('/admin/process-absent-range', 
  authorize('admin'),
  processAbsentRange
);

// Manual trigger for auto clock-out (Admin only)
router.post('/admin/process-auto-clockout', 
  authorize('admin'),
  manualAutoClockOut
);

// Get scheduler status (Admin only)
router.get('/admin/scheduler-status', 
  authorize('admin'),
  getSchedulerStatus
);

module.exports = router;
