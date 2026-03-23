import React, { useState, useEffect, useCallback } from 'react';
import { adminAttendanceAPI } from '../../services/api';
import websocketService from '../../services/websocketService';
import AdvancedSearch from '../Shared/AdvancedSearch';
import { getEmployeeDisplayName, getEmployeeDisplayId } from '../../utils/employeeUtils';

const AttendanceTableView = ({ filters: initialFilters, onFilterChange, onEmployeeSelect, onExport }) => {
  const [attendances, setAttendances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0
  });
  const [sortConfig, setSortConfig] = useState({
    key: 'date',
    direction: 'desc'
  });
  const [selectedAttendances, setSelectedAttendances] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Debounced search effect
  useEffect(() => {
    if (searchInput.trim()) {
      setIsSearching(true);
      const timer = setTimeout(() => {
        onFilterChange({ search: searchInput });
        setIsSearching(false);
      }, 500);

      return () => clearTimeout(timer);
    } else {
      setIsSearching(false);
    }
  }, [searchInput, onFilterChange]);

  // Listen for real-time attendance updates
  useEffect(() => {
    const handleAttendanceUpdate = (data) => {
      console.log('AttendanceTableView received real-time update:', data);
      
      // Don't refresh if user is actively searching to prevent interference
      if (isSearching) {
        console.log('Skipping real-time update during active search');
        return;
      }
      
      // Refresh data if filters match the update
      if (initialFilters.dateRange === 'today') {
        const today = new Date();
        const updateDate = new Date(data.attendance?.date);
        
        if (updateDate.toDateString() === today.toDateString()) {
          console.log('Refreshing attendance data due to real-time update');
          fetchAttendances();
        }
      } else if (initialFilters.dateRange === 'all') {
        // Always refresh if showing all data
        fetchAttendances();
      }
    };

    // Register for real-time updates
    websocketService.onAttendanceUpdate(handleAttendanceUpdate);

    return () => {
      websocketService.offAttendanceUpdate(handleAttendanceUpdate);
    };
  }, [initialFilters.dateRange, isSearching]);

  const fetchAttendances = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        ...initialFilters,
        page: pagination.page,
        limit: pagination.limit,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        _t: Date.now() // Add timestamp to prevent caching
      };
      
      // Ensure dateRange is passed to backend
      if (initialFilters.dateRange) {
        params.dateRange = initialFilters.dateRange;
      }
      
      // Ensure status is handled correctly (pass 'all' as is, backend will handle it)
      if (initialFilters.status) {
        params.status = initialFilters.status;
      }
      
      // Ensure department is passed
      if (initialFilters.department) {
        params.department = initialFilters.department;
      }
      
      // Pass search term
      if (searchInput && searchInput.trim()) {
        params.search = searchInput.trim();
      }
      
      console.log('Fetching attendances with params:', params);
      const response = await adminAttendanceAPI.getAllAttendances(params);
      
      // Handle response structure more robustly
      const attendances = response.data?.attendances || response.attendances || [];
      const total = response.data?.total || response.total || 0;
      const totalPages = response.data?.totalPages || response.totalPages || 0;
      
      setAttendances(attendances);
      setPagination(prev => ({
        ...prev,
        total,
        totalPages
      }));
      setError(null);
      
      console.log('Attendance data loaded:', { attendancesCount: attendances.length, total, totalPages });
    } catch (err) {
      console.error('API error:', err);
      const errorMessage = err.response?.data?.message || err.message || 'Failed to fetch attendance data. Please check your connection and try again.';
      setError(errorMessage);
      setAttendances([]);
    } finally {
      setLoading(false);
    }
  }, [initialFilters, pagination.page, pagination.limit, sortConfig.key, sortConfig.direction, searchInput]);

  useEffect(() => {
    fetchAttendances();
  }, [fetchAttendances]);

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleSelectAll = (checked) => {
    if (!attendances || attendances.length === 0) return;
    
    if (checked) {
      setSelectedAttendances(attendances.map(att => att._id));
    } else {
      setSelectedAttendances([]);
    }
  };

  const handleSelectAttendance = (id, checked) => {
    if (checked) {
      setSelectedAttendances(prev => [...prev, id]);
    } else {
      setSelectedAttendances(prev => prev.filter(selectedId => selectedId !== id));
    }
  };

  const handleBulkApprove = async () => {
    try {
      await adminAttendanceAPI.bulkApprove({ attendanceIds: selectedAttendances });
      setSelectedAttendances([]);
      fetchAttendances();
    } catch (err) {
      console.error('Bulk approve error:', err);
      setError('Failed to approve attendances. Please try again.');
    }
  };

  const handleBulkReject = async () => {
    try {
      await adminAttendanceAPI.bulkReject({ attendanceIds: selectedAttendances });
      setSelectedAttendances([]);
      fetchAttendances();
    } catch (err) {
      console.error('Bulk reject error:', err);
      setError('Failed to reject attendances. Please try again.');
    }
  };

  const getStatusColor = (status) => {
    // Ensure status is a string, default to 'unknown' otherwise
    const statusStr = typeof status === 'string' ? status : 'unknown';
    
    switch (statusStr) {
      case 'present': return 'bg-green-100 text-green-800';
      case 'absent': return 'bg-red-100 text-red-800';
      case 'late': return 'bg-yellow-100 text-yellow-800';
      case 'half_day': return 'bg-blue-100 text-blue-800';
      case 'on_leave': return 'bg-purple-100 text-purple-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusDisplay = (status) => {
    // Ensure status is a string and handle replacement safely
    const statusStr = typeof status === 'string' ? status : 'unknown';
    return statusStr.replace('_', ' ').toUpperCase();
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Invalid Date';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid Date';
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Date formatting error:', error);
      return 'Invalid Date';
    }
  };

  const formatTime = (dateString) => {
    if (!dateString) return 'Invalid Time';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid Time';
      return date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.error('Time formatting error:', error);
      return 'Invalid Time';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="text-red-800">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Advanced Search */}
      <AdvancedSearch
        onSearch={(term) => setSearchInput(term)}
        onFilterChange={onFilterChange}
        placeholder="Search by name, ID, or department..."
        showFilters={true}
        showHistory={true}
        initialFilters={initialFilters}
        className="mb-6"
      />

      {/* Bulk Actions */}
      {selectedAttendances.length > 0 && (
        <div className="mb-4 flex items-center justify-between bg-blue-50 p-3 rounded-lg">
          <span className="text-sm text-blue-800">
            {selectedAttendances.length} attendance records selected
          </span>
          <div className="flex space-x-2">
            <button
              onClick={handleBulkApprove}
              className="px-3 py-1 bg-green-600 text-white rounded hover:bg-green-700 text-sm"
            >
              Approve Selected
            </button>
            <button
              onClick={handleBulkReject}
              className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
            >
              Reject Selected
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left">
                <input
                  type="checkbox"
                  checked={attendances && attendances.length > 0 ? selectedAttendances.length === attendances.length : false}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                  className="rounded border-gray-300"
                />
              </th>
              <th 
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer"
                onClick={() => handleSort('date')}
              >
                Date {sortConfig.key === 'date' && (sortConfig.direction === 'asc' ? '↑' : '↓')}
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Employee
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Department
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Clock In
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Clock Out
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {attendances && attendances.length > 0 ? attendances.map((attendance) => (
              <tr key={attendance._id} className="hover:bg-gray-50">
                <td className="px-6 py-4">
                  <input
                    type="checkbox"
                    checked={selectedAttendances.includes(attendance._id)}
                    onChange={(e) => handleSelectAttendance(attendance._id, e.target.checked)}
                    className="rounded border-gray-300"
                  />
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {formatDate(attendance.date)}
                </td>
                <td className="px-6 py-4">
                  <button
                    onClick={() => onEmployeeSelect(attendance.employee)}
                    className="text-sm font-medium text-blue-600 hover:text-blue-900"
                  >
                    {getEmployeeDisplayName(attendance.employee)}
                  </button>
                  <div className="text-xs text-gray-500">{getEmployeeDisplayId(attendance.employee)}</div>
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {attendance.employee?.employment?.department || 'Not Assigned'}
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {attendance.clockIn?.time ? formatTime(attendance.clockIn.time) : '-'}
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {attendance.clockOut?.time ? formatTime(attendance.clockOut.time) : '-'}
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(attendance?.status)}`}>
                    {getStatusDisplay(attendance?.status)}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm">
                  <button
                    onClick={() => onEmployeeSelect(attendance.employee)}
                    className="text-blue-600 hover:text-blue-900 mr-3"
                  >
                    View Details
                  </button>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan="8" className="px-6 py-12 text-center text-gray-500">
                  No attendance records found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="mt-6 flex items-center justify-between">
        <div className="text-sm text-gray-700">
          Showing {((pagination.page - 1) * pagination.limit) + 1} to{' '}
          {Math.min(pagination.page * pagination.limit, pagination.total)} of{' '}
          {pagination.total} results
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
            disabled={pagination.page === 1}
            className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Previous
          </button>
          <span className="px-3 py-1">
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <button
            onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
            disabled={pagination.page === pagination.totalPages}
            className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};

export default AttendanceTableView;
