const express = require('express');
const router = express.Router();
const { auth, authorize, checkPermission } = require('../middleware/auth');
const { validateLeaveRequest } = require('../middleware/validation');
const {
  createLeaveRequest,
  getLeaveRequests,
  updateLeaveRequest,
  approveLeaveRequest,
  rejectLeaveRequest,
  cancelLeaveRequest,
  getLeaveBalance,
  getLeaveStats,
  getPendingApprovals,
  getApprovalHistory,
  managerApproveLeaveRequest,
  hrApproveLeaveRequest
} = require('../controllers/leaveController');

// All routes require authentication
router.use(auth);

// Create leave request
router.post('/', 
  validateLeaveRequest,
  createLeaveRequest
);

// Get leave requests
router.get('/', getLeaveRequests);

// Get leave statistics
router.get('/stats', getLeaveStats);

// Get leave balance
router.get('/balance/:id?', getLeaveBalance);

// Update leave request
router.put('/:id', updateLeaveRequest);

// Approve leave request (HR, Manager, Admin)
router.put('/:id/approve', 
  authorize('admin', 'hr', 'manager'),
  approveLeaveRequest
);

// Reject leave request (HR, Manager, Admin)
router.put('/:id/reject', 
  authorize('admin', 'hr', 'manager'),
  rejectLeaveRequest
);

// Cancel leave request
router.put('/:id/cancel', cancelLeaveRequest);

// New two-stage approval workflow routes

// Get pending approvals by stage
router.get('/pending-approval', getPendingApprovals);

// Get approval history for a specific leave request
router.get('/approval-history/:id', getApprovalHistory);

// Manager approval endpoint
router.put('/:id/manager-approve', 
  authorize('admin', 'manager'),
  managerApproveLeaveRequest
);

// HR approval endpoint
router.put('/:id/hr-approve', 
  authorize('admin', 'hr'),
  hrApproveLeaveRequest
);

module.exports = router;
