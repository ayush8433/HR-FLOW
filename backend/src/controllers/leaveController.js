const Leave = require('../models/Leave');
const User = require('../models/User');
const moment = require('moment');

const createLeaveRequest = async (req, res) => {
  try {
    const { type, startDate, endDate, reason, attachments, emergencyContact, handoverNotes } = req.body;
    const employeeId = req.user.id;

    // Validate dates
    const start = moment(startDate);
    const end = moment(endDate);
    
    if (end.isBefore(start)) {
      return res.status(400).json({ message: 'End date must be after start date' });
    }

    // Check for overlapping leave requests
    const overlappingLeave = await Leave.findOne({
      employee: employeeId,
      status: { $in: ['pending', 'approved'] },
      $or: [
        { startDate: { $lte: endDate }, endDate: { $gte: startDate } }
      ]
    });

    if (overlappingLeave) {
      return res.status(400).json({ message: 'Leave request overlaps with existing leave' });
    }

    // Get employee data to determine workflow
    let employee;
    try {
      employee = await User.findById(employeeId).populate('employment.manager');
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Error fetching employee data:', error);
      }
      // Continue without manager data if populate fails
      employee = await User.findById(employeeId);
    }
    
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    
    const leave = new Leave({
      employee: employeeId,
      type,
      startDate,
      endDate,
      reason,
      attachments: attachments || [],
      emergencyContact,
      handoverNotes
    });

    // Calculate days
    leave.calculateDays();

    // Check leave balance (simplified - in real app would have complex balance calculation)
    const leaveBalance = await calculateLeaveBalance(employeeId, type);
    if (leaveBalance < leave.days.requested) {
      return res.status(400).json({ 
        message: `Insufficient leave balance. Available: ${leaveBalance} days, Requested: ${leave.days.requested} days` 
      });
    }

    leave.balance.before = leaveBalance;
    leave.balance.after = leaveBalance - leave.days.requested;

    // Enhanced workflow logic for different employee types
    if (employee.role === 'manager' && employee.employment && employee.employment.manager) {
      // Manager requests go to their own manager (typically admin/senior management)
      leave.currentApprovalStage = 'manager';
      // Note: Still goes through manager stage first, but will be handled by their manager
    } else if (employee.employment && employee.employment.manager) {
      // Regular employees go to their assigned manager
      leave.currentApprovalStage = 'manager';
    } else {
      // If no manager assigned, route directly to HR
      leave.currentApprovalStage = 'hr';
      leave.managerApproval.status = 'approved'; // Auto-approve manager stage
      leave.managerApproval.notes = 'Auto-approved - No manager assigned';
    }

    await leave.save();

    // Trigger notification for new leave request
    await triggerLeaveNotification(leave, 'created', req.user);

    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('employee.employment.manager', 'profile.firstName profile.lastName');

    res.status(201).json({
      message: 'Leave request created successfully',
      leave: populatedLeave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Create leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while creating leave request' });
  }
};

const getLeaveRequests = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      type,
      startDate,
      endDate,
      employeeId
    } = req.query;

    console.log('getLeaveRequests: Called with', {
      userRole: req.user.role,
      userId: req.user.id,
      params: { page, limit, status, type, startDate, endDate, employeeId }
    });

    // Build filter
    const filter = {};
    
    if (employeeId) {
      // If not admin/HR/manager, can only view own requests
      if (!['admin', 'hr', 'manager'].includes(req.user.role) && employeeId !== req.user.id) {
        return res.status(403).json({ message: 'Access denied' });
      }
      filter.employee = employeeId;
      console.log('getLeaveRequests: Filtering by specific employee', employeeId);
    } else {
      // No employeeId provided - determine what to show based on user role
      if (!['admin', 'hr', 'manager'].includes(req.user.role)) {
        // Regular users can only see their own requests
        filter.employee = req.user.id;
        console.log('getLeaveRequests: Regular user - showing own requests only', req.user.id);
      } else {
        // Admin/HR/Manager users can see all requests when no employeeId is specified
        console.log('getLeaveRequests: Admin/HR/Manager user - showing all requests');
        // No filter.employee added - will show all requests
      }
    }

    if (status) {
      filter.status = status;
      console.log('getLeaveRequests: Filtering by status', status);
    }
    if (type) {
      filter.type = type;
      console.log('getLeaveRequests: Filtering by type', type);
    }

    if (startDate && endDate) {
      filter.startDate = { $gte: moment(startDate).startOf('day').toDate() };
      filter.endDate = { $lte: moment(endDate).endOf('day').toDate() };
      console.log('getLeaveRequests: Filtering by date range', { startDate, endDate });
    }

    console.log('getLeaveRequests: Final filter', filter);

    const leaves = await Leave.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approver', 'profile.firstName profile.lastName')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Leave.countDocuments(filter);

    console.log('getLeaveRequests: Results', {
      leavesCount: leaves.length,
      total,
      userRole: req.user.role
    });

    res.json({
      message: 'Leave requests retrieved successfully',
      leaves,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get leave requests error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching leave requests' });
  }
};

const updateLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    // Check permissions
    if (leave.employee.toString() !== req.user.id && !['admin', 'hr', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Can only update pending requests
    if (leave.status !== 'pending' && leave.status !== 'draft') {
      return res.status(400).json({ message: 'Cannot update approved or rejected leave requests' });
    }

    // Update fields
    Object.keys(updates).forEach(key => {
      if (key !== 'status' && key !== 'approver' && key !== 'approvalDate') {
        leave[key] = updates[key];
      }
    });

    // Recalculate days if dates changed
    if (updates.startDate || updates.endDate) {
      leave.calculateDays();
    }

    await leave.save();

    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('approver', 'profile.firstName profile.lastName');

    res.json({
      message: 'Leave request updated successfully',
      leave: populatedLeave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Update leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while updating leave request' });
  }
};

const approveLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { approvedDays, notes } = req.body;

    const leave = await Leave.findById(id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('employee.employment.manager', 'profile.firstName profile.lastName');
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ message: 'Leave request is not pending' });
    }

    // Check if user has approval permissions
    const isAdmin = req.user.role === 'admin';
    const isHR = req.user.role === 'hr';
    const isManager = req.user.role === 'manager';
    
    if (!isAdmin && !isHR && !isManager) {
      return res.status(403).json({ message: 'Insufficient permissions for approval' });
    }

    // Validate manager relationship (only for managers, admin/HR can approve any)
    if (isManager && !isAdmin) {
      if (!leave.employee.employment.manager || leave.employee.employment.manager.toString() !== req.user.id) {
        return res.status(403).json({ message: 'You can only approve leave requests for your direct reports' });
      }
    }

    console.log(`Approving leave request: ${leave._id} by ${req.user.role} (${req.user.id})`);
    
    // ANY ONE CAN APPROVE LOGIC: The first approver completes the approval
    const approverRole = req.user.role;
    
    // Set both approval stages to the same approver for simplicity
    leave.managerApproval.status = 'approved';
    leave.managerApproval.approver = req.user.id;
    leave.managerApproval.date = new Date();
    leave.managerApproval.notes = notes || `Approved by ${approverRole}`;
    
    leave.hrApproval.status = 'approved';
    leave.hrApproval.approver = req.user.id;
    leave.hrApproval.date = new Date();
    leave.hrApproval.notes = notes || `Approved by ${approverRole}`;
    
    // Mark as fully approved
    leave.currentApprovalStage = 'completed';
    leave.status = 'approved';
    leave.approver = req.user.id;
    leave.approvalDate = new Date();
    leave.days.approved = approvedDays || leave.days.requested;
    leave.days.deducted = leave.days.approved;
    
    // Add to approval history
    leave.approvalHistory.push({
      stage: approverRole,
      action: 'approved',
      approver: req.user.id,
      date: new Date(),
      notes: notes || `Leave request approved by ${approverRole}`
    });

    await leave.save();

    // Trigger notification for approval
    await triggerLeaveNotification(leave, 'approved', req.user);

    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('managerApproval.approver', 'profile.firstName profile.lastName')
      .populate('hrApproval.approver', 'profile.firstName profile.lastName');

    res.json({
      message: `Leave request approved by ${approverRole}`,
      leave: populatedLeave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Approve leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while approving leave request' });
  }
};

const rejectLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason, notes, overrideStage, finalRejection } = req.body;

    const leave = await Leave.findById(id).populate('employee', 'profile.firstName profile.lastName employment.employeeId').populate('employee.employment.manager', 'profile.firstName profile.lastName');
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    if (leave.status !== 'pending') {
      return res.status(400).json({ message: 'Leave request is not pending' });
    }

    // Enhanced rejection logic with final rejection authority
    const isAdmin = req.user.role === 'admin';
    const isHR = req.user.role === 'hr';
    const isManager = req.user.role === 'manager';
    
    let rejectionStage = 'manager';
    
    // Admin override capability for rejection
    if (isAdmin && overrideStage) {
      rejectionStage = overrideStage;
    }
    // HR can reject at any stage with final authority
    else if (isHR && finalRejection) {
      rejectionStage = 'hr';
    }
    // HR can reject after manager approval
    else if (isHR && leave.managerApproval.status === 'approved') {
      rejectionStage = 'hr';
    }
    // Manager rejection (with validation)
    else if (isManager) {
      if (!leave.employee.employment.manager || leave.employee.employment.manager.toString() !== req.user.id) {
        return res.status(403).json({ message: 'You can only reject leave requests for your direct reports' });
      }
      rejectionStage = 'manager';
    }
    // Admin rejection
    else if (isAdmin) {
      rejectionStage = 'admin';
    }

    // Update the appropriate approval stage
    if (rejectionStage === 'hr') {
      leave.hrApproval.status = 'rejected';
      leave.hrApproval.approver = req.user.id;
      leave.hrApproval.date = new Date();
      leave.hrApproval.notes = rejectionReason || notes;
    } else if (rejectionStage === 'admin') {
      // Admin rejection - mark both stages as rejected
      leave.managerApproval.status = 'rejected';
      leave.managerApproval.approver = req.user.id;
      leave.managerApproval.date = new Date();
      leave.managerApproval.notes = rejectionReason || notes;
      
      leave.hrApproval.status = 'rejected';
      leave.hrApproval.approver = req.user.id;
      leave.hrApproval.date = new Date();
      leave.hrApproval.notes = 'Admin final rejection';
    } else {
      leave.managerApproval.status = 'rejected';
      leave.managerApproval.approver = req.user.id;
      leave.managerApproval.date = new Date();
      leave.managerApproval.notes = rejectionReason || notes;
    }

    // Update overall status
    leave.status = 'rejected';
    leave.currentApprovalStage = 'completed';
    leave.approver = req.user.id;
    leave.approvalDate = new Date();
    leave.rejectionReason = rejectionReason || 'No reason provided';

    // Add to approval history
    leave.approvalHistory.push({
      stage: rejectionStage,
      action: 'rejected',
      approver: req.user.id,
      date: new Date(),
      notes: rejectionReason || notes
    });

    await leave.save();

    // Trigger notification for rejection
    await triggerLeaveNotification(leave, 'rejected', req.user);

    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('managerApproval.approver', 'profile.firstName profile.lastName')
      .populate('hrApproval.approver', 'profile.firstName profile.lastName');

    res.json({
      message: 'Leave request rejected successfully',
      leave: populatedLeave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Reject leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while rejecting leave request' });
  }
};

const cancelLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    // Check permissions
    if (leave.employee.toString() !== req.user.id && !['admin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (leave.status === 'cancelled') {
      return res.status(400).json({ message: 'Leave request is already cancelled' });
    }

    if (leave.status === 'approved' && moment(leave.startDate).isBefore(moment(), 'day')) {
      return res.status(400).json({ message: 'Cannot cancel past leave requests' });
    }

    leave.status = 'cancelled';
    await leave.save();

    res.json({
      message: 'Leave request cancelled successfully',
      leave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Cancel leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while cancelling leave request' });
  }
};

const getLeaveBalance = async (req, res) => {
  try {
    const employeeId = req.params.id || req.user.id;

    // Check permissions
    if (employeeId !== req.user.id && !['admin', 'hr', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const leaveTypes = ['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'compensatory'];
    const balance = {};

    for (const type of leaveTypes) {
      balance[type] = await calculateLeaveBalance(employeeId, type);
    }

    res.json({
      message: 'Leave balance retrieved successfully',
      balance,
      employee: employeeId
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get leave balance error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching leave balance' });
  }
};

const getLeaveStats = async (req, res) => {
  try {
    const { startDate, endDate, department } = req.query;
    
    // Default to current year
    const start = startDate ? moment(startDate).startOf('day').toDate() : moment().startOf('year').toDate();
    const end = endDate ? moment(endDate).endOf('day').toDate() : moment().endOf('year').toDate();

    let matchStage = {
      startDate: { $gte: start },
      endDate: { $lte: end }
    };

    // If department is specified, filter by department
    if (department && ['admin', 'hr'].includes(req.user.role)) {
      const employees = await User.find({ 'employment.department': department }).select('_id');
      matchStage.employee = { $in: employees.map(e => e._id) };
    } else if (!['admin', 'hr'].includes(req.user.role)) {
      // Non-admin/HR can only see their own stats
      matchStage.employee = req.user.id;
    }

    const stats = await Leave.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { type: '$type', status: '$status' },
          count: { $sum: 1 },
          totalDays: { $sum: '$days.approved' }
        }
      }
    ]);

    const summary = {
      byType: {},
      byStatus: {
        pending: 0,
        approved: 0,
        rejected: 0,
        cancelled: 0
      },
      totalDays: 0
    };

    stats.forEach(stat => {
      const { type, status } = stat._id;
      
      // By type
      if (!summary.byType[type]) {
        summary.byType[type] = { count: 0, days: 0 };
      }
      summary.byType[type].count += stat.count;
      summary.byType[type].days += stat.totalDays || 0;
      
      // By status
      if (summary.byStatus[status] !== undefined) {
        summary.byStatus[status] += stat.count;
      }
      
      // Total days
      summary.totalDays += stat.totalDays || 0;
    });

    res.json({
      message: 'Leave statistics retrieved successfully',
      stats: summary,
      period: { start, end }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get leave stats error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching leave statistics' });
  }
};

// Helper function to calculate leave balance
const calculateLeaveBalance = async (employeeId, leaveType) => {
  // This is a simplified calculation
  // In a real application, this would be more complex considering:
  // - Employment start date
  // - Carry over from previous year
  // - Company policy
  // - Accrual rates
  
  const currentYear = moment().year();
  const yearStart = moment(`${currentYear}-01-01`).toDate();
  const yearEnd = moment(`${currentYear}-12-31`).toDate();

  const approvedLeaves = await Leave.aggregate([
    {
      $match: {
        employee: employeeId,
        type: leaveType,
        status: 'approved',
        startDate: { $gte: yearStart, $lte: yearEnd }
      }
    },
    {
      $group: {
        _id: null,
        totalDays: { $sum: '$days.deducted' }
      }
    }
  ]);

  const usedDays = approvedLeaves.length > 0 ? approvedLeaves[0].totalDays : 0;
  
  // Default entitlements (simplified)
  const entitlements = {
    annual: 21,
    sick: 10,
    maternity: 90,
    paternity: 14,
    bereavement: 5,
    compensatory: 0
  };

  return Math.max(0, entitlements[leaveType] - usedDays);
};

// New functions for two-stage approval workflow
const getPendingApprovals = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    
    console.log('getPendingApprovals: Called with', {
      userRole: req.user.role,
      userId: req.user.id,
      page,
      limit
    });
    
    // For "any one can approve" logic, show all pending requests to all authorized approvers
    // But still apply manager filtering for managers (they can only see their direct reports)
    let filter = { status: 'pending' };
    
    if (req.user.role === 'manager') {
      // Managers can only see their direct reports
      try {
        const directReports = await User.find({ 
          'employment.manager': req.user.id,
          'status': 'active'
        }).select('_id profile.firstName profile.lastName employment.department');
        
        console.log('getPendingApprovals: Found direct reports for manager', {
          managerId: req.user.id,
          directReportsCount: directReports.length
        });
        
        if (directReports.length === 0) {
          console.log('getPendingApprovals: Manager has no direct reports');
          filter.employee = { $in: [] }; // Return empty results
        } else {
          filter.employee = { $in: directReports.map(emp => emp._id) };
        }
      } catch (error) {
        console.error('getPendingApprovals: Error fetching direct reports', error);
        filter.employee = { $in: [] }; // Return empty results on error
      }
    } else if (req.user.role === 'admin' || req.user.role === 'hr') {
      // Admins and HR can see all pending requests
      console.log('getPendingApprovals: Admin/HR viewing all pending requests');
    }

    console.log('getPendingApprovals: Final filter', JSON.stringify(filter, null, 2));

    const leaves = await Leave.find(filter)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId employment.department employment.manager')
      .populate('employee.employment.manager', 'profile.firstName profile.lastName')
      .populate('managerApproval.approver', 'profile.firstName profile.lastName')
      .populate('hrApproval.approver', 'profile.firstName profile.lastName')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Leave.countDocuments(filter);

    console.log('getPendingApprovals: Results', { 
      userRole: req.user.role,
      filter: JSON.stringify(filter),
      leavesCount: leaves.length, 
      total
    });

    res.json({
      message: 'Pending leave requests retrieved successfully',
      leaves,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get pending approvals error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching pending approvals' });
  }
};

const getApprovalHistory = async (req, res) => {
  try {
    const { id } = req.params;
    
    const leave = await Leave.findById(id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('managerApproval.approver', 'profile.firstName profile.lastName')
      .populate('hrApproval.approver', 'profile.firstName profile.lastName')
      .populate('approvalHistory.approver', 'profile.firstName profile.lastName');

    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    // Check permissions
    if (leave.employee.toString() !== req.user.id && !['admin', 'hr', 'manager'].includes(req.user.role)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({
      message: 'Approval history retrieved successfully',
      leave,
      approvalHistory: leave.approvalHistory
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Get approval history error:', error);
    }
    res.status(500).json({ message: 'Server error while fetching approval history' });
  }
};

const managerApproveLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const leave = await Leave.findById(id).populate('employee', 'profile.firstName profile.lastName employment.employeeId').populate('employee.employment.manager', 'profile.firstName profile.lastName');
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    if (leave.status !== 'pending' || leave.currentApprovalStage !== 'manager') {
      return res.status(400).json({ message: 'Leave request is not ready for manager approval' });
    }

    // Validate manager relationship
    if (req.user.role === 'manager' && leave.employee.employment.manager.toString() !== req.user.id) {
      return res.status(403).json({ message: 'You can only approve leave requests for your direct reports' });
    }

    // Update manager approval
    leave.managerApproval.status = 'approved';
    leave.managerApproval.approver = req.user.id;
    leave.managerApproval.date = new Date();
    leave.managerApproval.notes = notes;
    
    leave.currentApprovalStage = 'hr';
    
    // Add to approval history
    leave.approvalHistory.push({
      stage: 'manager',
      action: 'approved',
      approver: req.user.id,
      date: new Date(),
      notes: notes
    });

    await leave.save();

    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('managerApproval.approver', 'profile.firstName profile.lastName');

    res.json({
      message: 'Leave request approved by manager',
      leave: populatedLeave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Manager approve leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while approving leave request' });
  }
};

const hrApproveLeaveRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { approvedDays, notes } = req.body;

    const leave = await Leave.findById(id);
    if (!leave) {
      return res.status(404).json({ message: 'Leave request not found' });
    }

    if (leave.status !== 'pending' || leave.currentApprovalStage !== 'hr') {
      return res.status(400).json({ message: 'Leave request is not ready for HR approval' });
    }

    if (leave.managerApproval.status !== 'approved') {
      return res.status(400).json({ message: 'Manager approval is required before HR approval' });
    }

    // HR final approval
    leave.hrApproval.status = 'approved';
    leave.hrApproval.approver = req.user.id;
    leave.hrApproval.date = new Date();
    leave.hrApproval.notes = notes;
    
    leave.currentApprovalStage = 'completed';
    leave.status = 'approved';
    leave.approver = req.user.id;
    leave.approvalDate = new Date();
    leave.days.approved = approvedDays || leave.days.requested;
    leave.days.deducted = leave.days.approved;
    
    // Add to approval history
    leave.approvalHistory.push({
      stage: 'hr',
      action: 'approved',
      approver: req.user.id,
      date: new Date(),
      notes: notes
    });

    await leave.save();

    const populatedLeave = await Leave.findById(leave._id)
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('managerApproval.approver', 'profile.firstName profile.lastName')
      .populate('hrApproval.approver', 'profile.firstName profile.lastName');

    res.json({
      message: 'Leave request fully approved by HR',
      leave: populatedLeave
    });
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('HR approve leave request error:', error);
    }
    res.status(500).json({ message: 'Server error while approving leave request' });
  }
};

// Enhanced notification helper function
const triggerLeaveNotification = async (leave, action, user) => {
  try {
    // Enhanced notification system with multiple channels
    const notificationData = {
      leaveId: leave._id,
      employeeName: `${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName}`,
      employeeId: leave.employee?.employment?.employeeId,
      leaveType: leave.type,
      startDate: leave.startDate,
      endDate: leave.endDate,
      daysRequested: leave.days?.requested,
      action: action,
      approverName: `${user.profile?.firstName || user.name} ${user.profile?.lastName || ''}`,
      approverRole: user.role,
      currentStage: leave.currentApprovalStage,
      status: leave.status,
      rejectionReason: leave.rejectionReason,
      timestamp: new Date()
    };

    // Log notification for development
    if (process.env.NODE_ENV === 'development') {
      console.log(`🔔 Leave notification: ${action.toUpperCase()} for leave ${leave._id}`, {
        employee: notificationData.employeeName,
        approver: notificationData.approverName,
        stage: notificationData.currentStage,
        status: notificationData.status
      });
    }
    
    // Email notification (would integrate with SendGrid, Nodemailer, etc.)
    try {
      await sendEmailNotification(notificationData);
    } catch (emailError) {
      console.error('Email notification failed:', emailError);
    }
    
    // WebSocket notification for real-time updates
    try {
      await sendWebSocketNotification(notificationData);
    } catch (wsError) {
      console.error('WebSocket notification failed:', wsError);
    }
    
    // SMS notification for urgent cases (approved/rejected leave)
    if (['approved', 'rejected'].includes(action) && leave.days?.requested >= 3) {
      try {
        await sendSMSNotification(notificationData);
      } catch (smsError) {
        console.error('SMS notification failed:', smsError);
      }
    }
    
    return true;
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Notification system error:', error);
    }
    return false;
  }
};

// Email notification function (placeholder for actual implementation)
const sendEmailNotification = async (data) => {
  // In production, integrate with email service like SendGrid, Nodemailer, etc.
  const emailContent = {
    to: data.employeeEmail, // Would need to populate employee email
    subject: `Leave Request ${data.action.charAt(0).toUpperCase() + data.action.slice(1)} - ${data.employeeName}`,
    template: 'leave-notification',
    data: data
  };
  
  console.log('📧 Email notification would be sent:', emailContent);
  return true;
};

// WebSocket notification function (placeholder for actual implementation)
const sendWebSocketNotification = async (data) => {
  // In production, would emit to connected clients via Socket.IO or WebSocket
  const wsPayload = {
    type: 'leave_notification',
    data: data,
    timestamp: new Date()
  };
  
  console.log('🔌 WebSocket notification would be emitted:', wsPayload);
  return true;
};

// SMS notification function (placeholder for actual implementation)
const sendSMSNotification = async (data) => {
  // In production, integrate with SMS service like Twilio, AWS SNS, etc.
  const smsContent = {
    to: data.employeePhone, // Would need to populate employee phone
    message: `Your leave request (${data.daysRequested} days ${data.leaveType} leave) has been ${data.action}.`
  };
  
  console.log('📱 SMS notification would be sent:', smsContent);
  return true;
};

module.exports = {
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
};
