import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import {
  UserGroupIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  Cog6ToothIcon,
  MagnifyingGlassIcon,
  FunnelIcon
} from '@heroicons/react/24/outline';
import { adminAttendanceAPI } from '../../services/api';
import { format } from 'date-fns';
import AdvancedSearch from '../Shared/AdvancedSearch';

const AbsentManagement = () => {
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideNotes, setOverrideNotes] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    department: 'all',
    dateRange: 'week'
  });
  const [searchInput, setSearchInput] = useState('');

  const queryClient = useQueryClient();

  // Debounced search effect
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters(prev => ({ ...prev, search: searchInput }));
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput]);

  // Get absent overrides history
  const { data: overridesData, isLoading: overridesLoading, refetch: refetchOverrides } = useQuery(
    ['absentOverrides', filters],
    () => adminAttendanceAPI.getAbsentOverrides(filters),
    {
      refetchInterval: 30000, // Refetch every 30 seconds
      onError: (error) => {
        console.error('Error fetching absent overrides:', error);
      }
    }
  );

  // Get scheduler status (admin only)
  const { data: schedulerStatus, refetch: refetchSchedulerStatus } = useQuery(
    'schedulerStatus',
    adminAttendanceAPI.getSchedulerStatus,
    {
      refetchInterval: 60000, // Refetch every minute
      enabled: localStorage.getItem('userRole') === 'admin',
      onError: (error) => {
        console.error('Error fetching scheduler status:', error);
      }
    }
  );

  // Override attendance status mutation
  const overrideMutation = useMutation(
    ({ id, newStatus, reason, notes }) => 
      adminAttendanceAPI.overrideAttendanceStatus(id, { newStatus, reason, notes }),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('absentOverrides');
        setShowOverrideModal(false);
        setSelectedAttendance(null);
        setOverrideReason('');
        setOverrideNotes('');
        // Show success notification
        alert('Attendance status overridden successfully!');
      },
      onError: (error) => {
        console.error('Error overriding attendance:', error);
        alert('Error overriding attendance: ' + (error.response?.data?.message || error.message));
      }
    }
  );

  // Manual absent detection mutation
  const manualAbsentDetectionMutation = useMutation(
    adminAttendanceAPI.manualAbsentDetection,
    {
      onSuccess: () => {
        alert('Manual absent detection triggered successfully!');
        refetchOverrides();
      },
      onError: (error) => {
        console.error('Error triggering manual absent detection:', error);
        alert('Error triggering manual absent detection: ' + (error.response?.data?.message || error.message));
      }
    }
  );

  // Manual auto clock-out mutation
  const manualAutoClockOutMutation = useMutation(
    adminAttendanceAPI.manualAutoClockOut,
    {
      onSuccess: () => {
        alert('Manual auto clock-out triggered successfully!');
      },
      onError: (error) => {
        console.error('Error triggering manual auto clock-out:', error);
        alert('Error triggering manual auto clock-out: ' + (error.response?.data?.message || error.message));
      }
    }
  );

  const handleOverride = (attendance) => {
    setSelectedAttendance(attendance);
    setShowOverrideModal(true);
  };

  const confirmOverride = () => {
    if (!selectedAttendance || !overrideReason) {
      alert('Please provide a reason for the override');
      return;
    }

    overrideMutation.mutate({
      id: selectedAttendance._id,
      newStatus: 'present',
      reason: overrideReason,
      notes: overrideNotes
    });
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'present': return 'text-green-600 bg-green-100';
      case 'absent': return 'text-red-600 bg-red-100';
      case 'late': return 'text-yellow-600 bg-yellow-100';
      case 'half-day': return 'text-orange-600 bg-orange-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const filteredOverrides = overridesData?.data?.overrides || overridesData?.overrides || [];
  
  const filteredData = filteredOverrides.filter(override => {
    const searchLower = filters.search?.toLowerCase() || '';
    const employeeName = `${override.employee?.profile?.firstName || ''} ${override.employee?.profile?.lastName || ''}`.toLowerCase();
    const employeeId = override.employee?.employment?.employeeId?.toLowerCase() || '';
    const department = override.employee?.employment?.department?.toLowerCase() || '';
    
    return (
      employeeName.includes(searchLower) ||
      employeeId.includes(searchLower) ||
      department.includes(searchLower)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Absent Management</h2>
          <p className="mt-1 text-sm text-gray-500">
            Manage attendance overrides and monitor automatic absent detection
          </p>
        </div>
        <div className="mt-4 sm:mt-0 flex space-x-3">
          {localStorage.getItem('userRole') === 'admin' && (
            <>
              <button
                onClick={() => manualAbsentDetectionMutation.mutate()}
                disabled={manualAbsentDetectionMutation.isLoading}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
              >
                <ArrowPathIcon className="h-4 w-4 mr-2" />
                {manualAbsentDetectionMutation.isLoading ? 'Processing...' : 'Run Absent Detection'}
              </button>
              <button
                onClick={() => manualAutoClockOutMutation.mutate()}
                disabled={manualAutoClockOutMutation.isLoading}
                className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
              >
                <ClockIcon className="h-4 w-4 mr-2" />
                {manualAutoClockOutMutation.isLoading ? 'Processing...' : 'Run Auto Clock-Out'}
              </button>
            </>
          )}
          <button
            onClick={() => refetchOverrides()}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
          >
            <ArrowPathIcon className="h-4 w-4 mr-2" />
            Refresh
          </button>
        </div>
      </div>

      {/* Scheduler Status (Admin only) */}
      {localStorage.getItem('userRole') === 'admin' && schedulerStatus && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">Scheduler Status</h3>
            <Cog6ToothIcon className="h-5 w-5 text-gray-400" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Object.entries(schedulerStatus.scheduler || {}).map(([jobName, status]) => (
              <div key={jobName} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900 capitalize">{jobName.replace(/([A-Z])/g, ' $1').trim()}</p>
                  <p className="text-xs text-gray-500">
                    Last run: {status.lastRun ? format(new Date(status.lastRun), 'MMM dd, HH:mm') : 'Never'}
                  </p>
                </div>
                <div className="flex items-center">
                  <div className={`h-2 w-2 rounded-full mr-2 ${status.running ? 'bg-green-400' : 'bg-gray-300'}`}></div>
                  <span className={`text-xs font-medium ${status.running ? 'text-green-600' : 'text-gray-500'}`}>
                    {status.running ? 'Running' : 'Stopped'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white shadow rounded-lg p-6">
        <AdvancedSearch
            onSearch={(term) => setSearchInput(term)}
            onFilterChange={(newFilters) => setFilters(newFilters)}
            placeholder="Search by name, ID, or department..."
            showFilters={true}
            showHistory={true}
            initialFilters={filters}
            filterOptions={{
              departments: ['all', 'IT', 'HR', 'Engineering', 'Sales', 'Marketing'],
              statuses: ['all'], // Absent management doesn't need status filter
              dateRanges: ['all', 'today', 'week', 'month']
            }}
          />
      </div>

      {/* Overrides List */}
      <div className="bg-white shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900">Attendance Overrides</h3>
            <span className="text-sm text-gray-500">
              {filteredData.length} records
            </span>
          </div>

          {overridesLoading ? (
            <div className="text-center py-12">
              <div className="inline-flex items-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
                <span className="ml-2 text-gray-600">Loading overrides...</span>
              </div>
            </div>
          ) : filteredData.length === 0 ? (
            <div className="text-center py-12">
              <ExclamationTriangleIcon className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">No attendance overrides found</h3>
              <p className="mt-1 text-sm text-gray-500">
                No attendance status overrides have been recorded yet.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 md:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Employee
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status Change
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Overridden By
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Reason
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredData.map((override) => (
                    <tr key={override._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {override.employee?.profile?.firstName} {override.employee?.profile?.lastName}
                          </div>
                          <div className="text-sm text-gray-500">
                            {override.employee?.employment?.employeeId} • {override.employee?.employment?.department}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {format(new Date(override.date), 'MMM dd, yyyy')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          {override.manualOverride ? (
                            // Show override history for overridden records
                            <>
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(override.manualOverride.originalStatus)}`}>
                                {override.manualOverride.originalStatus}
                              </span>
                              <span className="text-gray-400">→</span>
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(override.manualOverride.newStatus)}`}>
                                {override.manualOverride.newStatus}
                              </span>
                            </>
                          ) : (
                            // Show current status for non-overridden records
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(override.status)}`}>
                              {override.status}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {override.manualOverride?.overriddenBy ? (
                          <>
                            <div className="text-sm text-gray-900">
                              {override.manualOverride.overriddenBy.profile?.firstName} {override.manualOverride.overriddenBy.profile?.lastName}
                            </div>
                            <div className="text-xs text-gray-500">
                              {format(new Date(override.manualOverride.overriddenAt), 'MMM dd, HH:mm')}
                            </div>
                          </>
                        ) : (
                          <div className="text-sm text-gray-400">
                            No override yet
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {override.manualOverride?.reason ? (
                          <>
                            <div className="text-sm text-gray-900 truncate max-w-xs">
                              {override.manualOverride.reason}
                            </div>
                            {override.manualOverride.notes && (
                              <div className="text-xs text-gray-500 truncate max-w-xs">
                                {override.manualOverride.notes}
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="text-sm text-gray-400">
                            No reason provided
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        {override.status === 'absent' && !override.manualOverride && (
                          <button
                            onClick={() => handleOverride(override)}
                            className="text-indigo-600 hover:text-indigo-900"
                          >
                            Override to Present
                          </button>
                        )}
                        {override.status === 'present' && override.manualOverride && (
                          <span className="text-green-600">
                            <CheckCircleIcon className="h-5 w-5 inline mr-1" />
                            Overridden
                          </span>
                        )}
                        {override.status === 'absent' && override.manualOverride && (
                          <span className="text-orange-600">
                            <ExclamationTriangleIcon className="h-5 w-5 inline mr-1" />
                            Override Failed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Override Modal */}
      {showOverrideModal && selectedAttendance && (
        <div className="fixed inset-0 bg-gray-500 bg-opacity-75 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-medium text-gray-900">Override Attendance Status</h3>
              <button
                onClick={() => setShowOverrideModal(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <XCircleIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="mb-4">
              <p className="text-sm text-gray-600">
                Override attendance for <strong>{selectedAttendance.employee?.profile?.firstName} {selectedAttendance.employee?.profile?.lastName}</strong> on {format(new Date(selectedAttendance.date), 'MMM dd, yyyy')}
              </p>
              <div className="mt-2 flex items-center space-x-2">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(selectedAttendance.status)}`}>
                  {selectedAttendance.status}
                </span>
                <span className="text-gray-400">→</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-green-600 bg-green-100">
                  present
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Reason *
                </label>
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g., Employee was present but forgot to clock in"
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Additional Notes
                </label>
                <textarea
                  value={overrideNotes}
                  onChange={(e) => setOverrideNotes(e.target.value)}
                  rows={3}
                  placeholder="Additional context or details..."
                  className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setShowOverrideModal(false)}
                className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Cancel
              </button>
              <button
                onClick={confirmOverride}
                disabled={overrideMutation.isLoading || !overrideReason}
                className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
              >
                {overrideMutation.isLoading ? 'Processing...' : 'Confirm Override'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AbsentManagement;
