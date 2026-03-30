import React, { useState, useEffect } from 'react';
import { leaveAPI } from '../../services/api';
import { safeSerialize } from '../../utils/safeErrorUtils';

const ApprovalDashboard = ({ userRole, userId }) => {
  console.log('🔍 ApprovalDashboard: Component rendering with props', safeSerialize({ userRole, userId }));
  
  const [pendingLeaves, setPendingLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLeave, setSelectedLeave] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [approvedDays, setApprovedDays] = useState('');
  const [notifications, setNotifications] = useState([]);

  console.log('🔍 ApprovalDashboard: State initialized', safeSerialize({ loading, pendingLeavesLength: pendingLeaves.length }));

  const leaveTypes = {
    annual: 'Annual Leave',
    sick: 'Sick Leave',
    maternity: 'Maternity Leave',
    paternity: 'Paternity Leave',
    bereavement: 'Bereavement Leave',
    unpaid: 'Unpaid Leave',
    compensatory: 'Compensatory Off'
  };

  useEffect(() => {
    console.log('🔍 ApprovalDashboard: Component mounted', safeSerialize({ userRole, userId }));
    fetchPendingLeaves();
  }, [userRole, userId]);

  const fetchPendingLeaves = async () => {
    console.log('🚀 ApprovalDashboard: Starting fetchPendingLeaves');
    setLoading(true);
    try {
      console.log('📡 ApprovalDashboard: Fetching pending leaves', { userRole, userId });
      
      // Simplified API call - no stage parameter needed since any one can approve
      // The backend will handle filtering based on user role
      const response = await leaveAPI.getPendingApprovals();
      
      console.log('✅ ApprovalDashboard: API response received', { 
        userRole,
        responseData: response.data,
        leavesCount: response.data?.leaves?.length || 0,
        leaves: response.data?.leaves
      });
      
      setPendingLeaves(response.data.leaves || []);
    } catch (error) {
      console.error('❌ ApprovalDashboard: Error fetching pending approvals:', error);
      console.error('❌ ApprovalDashboard: Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      // Set empty array on error to prevent crashes
      setPendingLeaves([]);
    } finally {
      setLoading(false);
      console.log('🏁 ApprovalDashboard: fetchPendingLeaves completed', { loading: false });
    }
  };

  const handleApprove = async (leaveId) => {
    setActionLoading(true);
    try {
      const data = {
        notes: notes.trim() || undefined,
        ...(approvedDays && { approvedDays: parseInt(approvedDays) })
      };

      // Simplified approval - any authorized role can approve directly
      await leaveAPI.approve(leaveId, data);

      // Show success notification
      addNotification('Leave request approved successfully', 'success');

      // Reset form and refresh list
      setNotes('');
      setApprovedDays('');
      setSelectedLeave(null);
      setShowDetails(false);
      fetchPendingLeaves();
    } catch (error) {
      console.error('Error approving leave request:', error);
      addNotification(error.response?.data?.message || 'Failed to approve leave request', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async (leaveId) => {
    const reason = prompt('Please provide a reason for rejection:');
    if (!reason) return;

    setActionLoading(true);
    try {
      const data = { rejectionReason: reason };
      
      // Simplified rejection - any authorized role can reject directly
      await leaveAPI.reject(leaveId, data);
      
      addNotification('Leave request rejected successfully', 'success');
      fetchPendingLeaves();
      setSelectedLeave(null);
      setShowDetails(false);
    } catch (error) {
      console.error('Error rejecting leave request:', error);
      addNotification(error.response?.data?.message || 'Failed to reject leave request', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const addNotification = (message, type) => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  const getHierarchyInfo = (leave) => {
    const employee = leave.employee;
    const manager = employee?.employment?.manager;
    const isManagerRequest = employee?.role === 'manager';
    
    return {
      isManagerRequest,
      managerName: manager?.profile ? `${manager.profile.firstName} ${manager.profile.lastName}` : 'Not assigned',
      department: employee?.employment?.department,
      position: employee?.employment?.position
    };
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const canViewTab = (tab) => {
    if (tab === 'manager') {
      return userRole === 'manager' || userRole === 'admin';
    }
    if (tab === 'hr') {
      return userRole === 'hr' || userRole === 'admin';
    }
    return false;
  };

  const getStatusBadge = (leave) => {
    const stages = [
      { key: 'manager', label: 'Manager', status: leave.managerApproval?.status },
      { key: 'hr', label: 'HR', status: leave.hrApproval?.status }
    ];

    return (
      <div className="flex items-center space-x-2">
        {stages.map((stage) => {
          const isApproved = stage.status === 'approved';
          const isPending = stage.status === 'pending';
          const isRejected = stage.status === 'rejected';

          let colorClass = 'bg-gray-100 text-gray-800';
          if (isApproved) colorClass = 'bg-green-100 text-green-800';
          if (isPending) colorClass = 'bg-yellow-100 text-yellow-800';
          if (isRejected) colorClass = 'bg-red-100 text-red-800';

          return (
            <span
              key={stage.key}
              className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${colorClass}`}
            >
              {stage.label}: {stage.status}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Notifications */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {notifications.map((notification) => (
          <div
            key={notification.id}
            className={`px-4 py-3 rounded-lg shadow-lg text-white ${
              notification.type === 'success' ? 'bg-green-500' : 'bg-red-500'
            }`}
          >
            {notification.message}
          </div>
        ))}
      </div>

      {/* Simple Header - No tabs needed since any one can approve */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Pending Leave Requests
            {pendingLeaves.length > 0 && (
              <span className="ml-2 bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
                {pendingLeaves.length}
              </span>
            )}
          </h3>
          <p className="mt-1 text-sm text-gray-500">
            {userRole === 'manager' 
              ? 'Requests from your direct reports' 
              : userRole === 'admin' 
              ? 'All pending requests in the organization'
              : 'All pending requests requiring approval'
            }
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-gray-600">Loading pending approvals...</p>
          </div>
        ) : pendingLeaves.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No pending leave requests
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {pendingLeaves.map((leave) => (
                <div key={leave._id} className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h4 className="text-lg font-medium text-gray-900">
                          {leave.employee?.profile?.firstName} {leave.employee?.profile?.lastName}
                        </h4>
                        <span className="text-sm text-gray-500">
                          {leave.employee?.employment?.employeeId}
                        </span>
                        {getStatusBadge(leave)}
                      </div>
                      
                      <div className="mt-2 grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                        <div>
                          <span className="font-medium text-gray-700">Type:</span>
                          <span className="ml-2 text-gray-900">
                            {leaveTypes[leave.type] || leave.type}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">Duration:</span>
                          <span className="ml-2 text-gray-900">
                            {formatDate(leave.startDate)} - {formatDate(leave.endDate)}
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">Days:</span>
                          <span className="ml-2 text-gray-900">
                            {leave.days?.requested || 0} working days
                          </span>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">Department:</span>
                          <span className="ml-2 text-gray-900">
                            {leave.employee?.employment?.department}
                          </span>
                        </div>
                      </div>

                      {/* Enhanced Hierarchy Display */}
                      <div className="mt-3 p-3 bg-gray-50 rounded">
                        <div className="flex items-center space-x-4 text-sm">
                          <div className="flex items-center">
                            <span className="font-medium text-gray-700">Position:</span>
                            <span className="ml-2 text-gray-900">
                              {leave.employee?.employment?.position}
                            </span>
                          </div>
                          {leave.employee?.employment?.manager && (
                            <div className="flex items-center">
                              <span className="font-medium text-gray-700">Reports to:</span>
                              <span className="ml-2 text-gray-900">
                                {getHierarchyInfo(leave).managerName}
                              </span>
                            </div>
                          )}
                          {getHierarchyInfo(leave).isManagerRequest && (
                            <div className="flex items-center">
                              <span className="px-2 py-1 bg-purple-100 text-purple-800 text-xs font-semibold rounded-full">
                                Manager Request
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        <span className="font-medium text-gray-700">Reason:</span>
                        <p className="mt-1 text-sm text-gray-900">{leave.reason}</p>
                      </div>

                      {leave.handoverNotes && (
                        <div className="mt-3">
                          <span className="font-medium text-gray-700">Handover Notes:</span>
                          <p className="mt-1 text-sm text-gray-900">{leave.handoverNotes}</p>
                        </div>
                      )}

                      {leave.emergencyContact && (
                        <div className="mt-3">
                          <span className="font-medium text-gray-700">Emergency Contact:</span>
                          <p className="mt-1 text-sm text-gray-900">
                            {leave.emergencyContact.name} - {leave.emergencyContact.phone}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="ml-4 flex flex-col space-y-2">
                      <div className="flex space-x-2">
                        <button
                          onClick={() => {
                            setSelectedLeave(leave);
                            setShowDetails(true);
                            setApprovedDays(leave.days?.requested?.toString() || '');
                          }}
                          className="px-3 py-1 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
                        >
                          Review
                        </button>
                        <button
                          onClick={() => handleReject(leave._id)}
                          disabled={actionLoading}
                          className="px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Approval Modal */}
      {showDetails && selectedLeave && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-3/4 lg:w-1/2 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <h3 className="text-lg font-medium text-gray-900 mb-4">
                Review Leave Request
              </h3>
              
              <div className="space-y-4">
                {/* Leave Details */}
                <div className="bg-gray-50 p-4 rounded">
                  <h4 className="font-medium text-gray-900 mb-2">Leave Details</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div><strong>Employee:</strong> {selectedLeave.employee?.profile?.firstName} {selectedLeave.employee?.profile?.lastName}</div>
                    <div><strong>Type:</strong> {leaveTypes[selectedLeave.type]}</div>
                    <div><strong>Start Date:</strong> {formatDate(selectedLeave.startDate)}</div>
                    <div><strong>End Date:</strong> {formatDate(selectedLeave.endDate)}</div>
                    <div><strong>Requested Days:</strong> {selectedLeave.days?.requested || 0}</div>
                    <div><strong>Department:</strong> {selectedLeave.employee?.employment?.department}</div>
                  </div>
                  <div className="mt-2">
                    <strong>Reason:</strong>
                    <p className="text-sm text-gray-700 mt-1">{selectedLeave.reason}</p>
                  </div>
                </div>

                {/* Approval Form */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Approved Days (if different from requested)
                    </label>
                    <input
                      type="number"
                      value={approvedDays}
                      onChange={(e) => setApprovedDays(e.target.value)}
                      min="0"
                      max={selectedLeave.days?.requested || 0}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder={selectedLeave.days?.requested?.toString()}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Approval Notes (Optional)
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Add any notes about this approval..."
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3 mt-6">
                <button
                  onClick={() => {
                    setShowDetails(false);
                    setSelectedLeave(null);
                    setNotes('');
                    setApprovedDays('');
                  }}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleApprove(selectedLeave._id)}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                >
                  {actionLoading ? 'Approving...' : 'Approve'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApprovalDashboard;
