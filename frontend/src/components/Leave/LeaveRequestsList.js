import React, { useState, useEffect } from 'react';
import { leaveAPI } from '../../services/leaveAPI';
import { safeSerialize } from '../../utils/safeErrorUtils';

const LeaveRequestsList = ({ 
  userId = null, 
  showActions = true, 
  showStatusTracker = true,
  filters = {},
  onActionComplete 
}) => {
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  });
  const [filtersState, setFiltersState] = useState({
    status: '',
    type: '',
    startDate: '',
    endDate: '',
    ...filters
  });

  const leaveTypes = {
    annual: 'Annual Leave',
    sick: 'Sick Leave',
    maternity: 'Maternity Leave',
    paternity: 'Paternity Leave',
    bereavement: 'Bereavement Leave',
    unpaid: 'Unpaid Leave',
    compensatory: 'Compensatory Off'
  };

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-800',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    cancelled: 'bg-gray-100 text-gray-800'
  };

  const stageColors = {
    manager: 'bg-blue-100 text-blue-800',
    hr: 'bg-purple-100 text-purple-800',
    completed: 'bg-green-100 text-green-800'
  };

  useEffect(() => {
    console.log('LeaveRequestsList: Component mounted or props changed', safeSerialize({
      userId,
      showActions,
      showStatusTracker,
      filters,
      filtersState
    }));
    fetchLeaves();
  }, [pagination.page, filtersState, userId]);

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...filtersState
      };

      if (userId) {
        params.employeeId = userId;
      }

      console.log('LeaveRequestsList: Fetching leaves with params', {
        userId,
        params,
        filtersState,
        pagination
      });

      const response = await leaveAPI.getAll(params);
      
      console.log('LeaveRequestsList: API response', {
        status: response.status,
        data: response.data,
        leavesCount: response.data?.leaves?.length || 0,
        pagination: response.data?.pagination
      });

      // Handle different response structures
      const responseData = response.data || response;
      const leaves = responseData.leaves || [];
      const paginationData = responseData.pagination || {};

      setLeaves(leaves);
      setPagination(prev => ({
        ...prev,
        ...paginationData
      }));
    } catch (error) {
      console.error('LeaveRequestsList: Error fetching leave requests:', error);
      console.error('LeaveRequestsList: Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      });
      // Set empty array on error to prevent crashes
      setLeaves([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (field, value) => {
    setFiltersState(prev => ({
      ...prev,
      [field]: value
    }));
    setPagination(prev => ({ ...prev, page: 1 })); // Reset to first page
  };

  const handleCancel = async (leaveId) => {
    if (!window.confirm('Are you sure you want to cancel this leave request?')) return;

    try {
      await leaveAPI.cancel(leaveId);
      fetchLeaves();
      if (onActionComplete) onActionComplete();
    } catch (error) {
      console.error('Error cancelling leave request:', error);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusTracker = (leave) => {
    if (!showStatusTracker) return null;

    const stages = [
      { key: 'manager', label: 'Manager' },
      { key: 'hr', label: 'HR' }
    ];

    return (
      <div className="mt-3">
        <div className="flex items-center space-x-2">
          {stages.map((stage, index) => {
            const isCompleted = leave.currentApprovalStage === 'completed' || 
                               leave.currentApprovalStage === stage.key;
            const isCurrent = leave.currentApprovalStage === stage.key;
            const isRejected = leave[`${stage.key}Approval`]?.status === 'rejected';

            let statusColor = 'bg-gray-300';
            let statusIcon = '○';

            if (isRejected) {
              statusColor = 'bg-red-500';
              statusIcon = '✗';
            } else if (isCompleted) {
              statusColor = 'bg-green-500';
              statusIcon = '✓';
            } else if (isCurrent) {
              statusColor = 'bg-blue-500';
              statusIcon = '○';
            }

            return (
              <React.Fragment key={stage.key}>
                <div className="flex items-center">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs ${statusColor}`}
                  >
                    {statusIcon}
                  </div>
                  <span className="ml-2 text-xs text-gray-600">{stage.label}</span>
                </div>
                {index < stages.length - 1 && (
                  <div className={`w-8 h-0.5 ${isCompleted ? 'bg-green-500' : 'bg-gray-300'}`} />
                )}
              </React.Fragment>
            );
          })}
        </div>
        
        {/* Approval details */}
        {(leave.managerApproval.status !== 'pending' || leave.hrApproval.status !== 'pending') && (
          <div className="mt-2 text-xs text-gray-600">
            {leave.managerApproval.status !== 'pending' && (
              <div>
                Manager: {leave.managerApproval.status} by {leave.managerApproval.approver?.profile?.firstName} {leave.managerApproval.approver?.profile?.lastName}
                {leave.managerApproval.notes && ` - "${leave.managerApproval.notes}"`}
              </div>
            )}
            {leave.hrApproval.status !== 'pending' && (
              <div>
                HR: {leave.hrApproval.status} by {leave.hrApproval.approver?.profile?.firstName} {leave.hrApproval.approver?.profile?.lastName}
                {leave.hrApproval.notes && ` - "${leave.hrApproval.notes}"`}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Filters */}
      <div className="p-6 border-b border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <select
              value={filtersState.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          
          <div>
            <select
              value={filtersState.type}
              onChange={(e) => handleFilterChange('type', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Types</option>
              {Object.entries(leaveTypes).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          
          <div>
            <input
              type="date"
              value={filtersState.startDate}
              onChange={(e) => handleFilterChange('startDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Start Date"
            />
          </div>
          
          <div>
            <input
              type="date"
              value={filtersState.endDate}
              onChange={(e) => handleFilterChange('endDate', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="End Date"
            />
          </div>
        </div>
      </div>

      {/* Leave Requests */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <p className="mt-2 text-gray-600">Loading leave requests...</p>
          </div>
        ) : leaves.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No leave requests found
          </div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Dates
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Days
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Stage
                </th>
                {showActions && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {leaves.map((leave) => (
                <tr key={leave._id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {leave.employee?.profile?.firstName} {leave.employee?.profile?.lastName}
                      </div>
                      <div className="text-sm text-gray-500">
                        {leave.employee?.employment?.employeeId}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-gray-900">
                      {leaveTypes[leave.type] || leave.type}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {formatDate(leave.startDate)} - {formatDate(leave.endDate)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {leave.days?.requested || 0} days
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${statusColors[leave.status]}`}>
                      {leave.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${stageColors[leave.currentApprovalStage]}`}>
                      {leave.currentApprovalStage}
                    </span>
                  </td>
                  {showActions && (
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {leave.status === 'pending' && (
                        <button
                          onClick={() => handleCancel(leave._id)}
                          className="text-red-600 hover:text-red-900"
                        >
                          Cancel
                        </button>
                      )}
                      {leave.status === 'cancelled' && (
                        <span className="text-gray-400">Cancelled</span>
                      )}
                      {leave.status === 'approved' && (
                        <span className="text-green-600">Approved</span>
                      )}
                      {leave.status === 'rejected' && (
                        <span className="text-red-600">Rejected</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="px-6 py-4 border-t border-gray-200">
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-700">
              Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
              {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
              {pagination.total} results
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                disabled={pagination.page === 1}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <span className="px-3 py-1 text-sm">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                disabled={pagination.page === pagination.pages}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveRequestsList;
