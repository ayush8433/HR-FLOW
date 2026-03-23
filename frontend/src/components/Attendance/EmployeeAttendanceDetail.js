import React, { useState, useEffect, useCallback } from 'react';
import { adminAttendanceAPI } from '../../services/api';
import { extractEmployeeId, getEmployeeDisplayName, getEmployeeDisplayId } from '../../utils/employeeUtils';

const EmployeeAttendanceDetail = ({ employee, onBack }) => {
  const [attendanceData, setAttendanceData] = useState([]);
  const [summaryData, setSummaryData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('attendance');
  const [filters, setFilters] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear()
  });

  const fetchEmployeeData = useCallback(async () => {
    try {
      console.log('=== Employee Attendance Detail Fetch Debug ===');
      console.log('Employee data:', employee);
      
      // Extract MongoDB ObjectId using utility function
      const employeeId = extractEmployeeId(employee);
      console.log('Extracted employeeId:', employeeId);
      
      if (!employeeId) {
        console.error('No valid employee ID found:', employee);
        setError('Invalid employee data provided');
        setLoading(false);
        return;
      }

      console.log('Making API calls for employee:', employeeId);
      console.log('Filters:', filters);

      setLoading(true);
      
      // Make individual API calls to see which one fails
      let attendanceResponse, summaryResponse;
      
      try {
        console.log('Fetching attendance data...');
        attendanceResponse = await adminAttendanceAPI.getEmployeeAttendance(employeeId, filters);
        console.log('Attendance API response:', attendanceResponse);
      } catch (attendanceError) {
        console.error('Attendance API failed:', attendanceError);
        throw attendanceError;
      }
      
      try {
        console.log('Fetching summary data...');
        summaryResponse = await adminAttendanceAPI.getEmployeeAttendanceSummary(employeeId, filters);
        console.log('Summary API response:', summaryResponse);
      } catch (summaryError) {
        console.error('Summary API failed:', summaryError);
        throw summaryError;
      }

      // Handle different response structures for attendance data - Backend returns { success: true, attendances, pagination }
      const attendanceData = attendanceResponse.data?.attendances || attendanceResponse.attendances || [];
      console.log('Processed attendance data:', attendanceData);
      
      // Handle different response structures for summary data - Backend returns { success: true, presentDays, absentDays, ... }
      const summaryData = summaryResponse.data || summaryResponse;
      console.log('Processed summary data:', summaryData);

      setAttendanceData(Array.isArray(attendanceData) ? attendanceData : []);
      setSummaryData(summaryData);
      setError(null);
      console.log('Employee data fetch completed successfully');
    } catch (err) {
      console.error('=== Employee Attendance Fetch Error ===');
      console.error('Error details:', {
        message: err.message,
        status: err.response?.status,
        statusText: err.response?.statusText,
        data: err.response?.data,
        config: {
          url: err.config?.url,
          method: err.config?.method,
          headers: err.config?.headers
        }
      });
      
      if (err.response?.status === 404) {
        setError('Employee not found. The employee may have been deleted or you may not have permission to view this employee\'s attendance.');
      } else if (err.response?.status === 403) {
        setError('Access denied. You do not have permission to view this employee\'s attendance.');
      } else if (err.response?.status === 401) {
        setError('Authentication failed. Please log in again.');
      } else {
        setError(`Failed to fetch employee attendance data. ${err.message || 'Please check your connection and try again.'}`);
      }
    } finally {
      setLoading(false);
    }
  }, [employee, filters]);

  useEffect(() => {
    if (employee) {
      // Validate employee ID using utility function
      const employeeId = extractEmployeeId(employee);
      
      if (!employeeId) {
        setError('Invalid employee data. The employee ID is missing or in incorrect format.');
        setLoading(false);
        return;
      }
      
      fetchEmployeeData();
    } else {
      setError('No employee data provided. Please select an employee to view their attendance.');
      setLoading(false);
    }
  }, [employee, fetchEmployeeData]);

  const handleFilterChange = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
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
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      weekday: 'short'
    });
  };

  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const calculateWorkHours = (clockIn, clockOut) => {
    if (!clockIn || !clockOut) return '-';
    
    const start = new Date(clockIn);
    const end = new Date(clockOut);
    const diff = end - start;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${hours}h ${minutes}m`;
  };

  const renderAttendanceTab = () => (
    <div className="space-y-4">
      {/* Date Filter */}
      <div className="flex items-center space-x-4">
        <select
          value={filters.month}
          onChange={(e) => handleFilterChange({ month: parseInt(e.target.value) })}
          className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value={1}>January</option>
          <option value={2}>February</option>
          <option value={3}>March</option>
          <option value={4}>April</option>
          <option value={5}>May</option>
          <option value={6}>June</option>
          <option value={7}>July</option>
          <option value={8}>August</option>
          <option value={9}>September</option>
          <option value={10}>October</option>
          <option value={11}>November</option>
          <option value={12}>December</option>
        </select>
        
        <select
          value={filters.year}
          onChange={(e) => handleFilterChange({ year: parseInt(e.target.value) })}
          className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
            <option key={year} value={year}>{year}</option>
          ))}
        </select>
      </div>

      {/* Attendance Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Date
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Clock In
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Clock Out
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Work Hours
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Notes
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {attendanceData?.map((attendance) => (
              <tr key={attendance._id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm text-gray-900">
                  {formatDate(attendance.date)}
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {attendance.clockIn?.time ? formatTime(attendance.clockIn.time) : '-'}
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {attendance.clockOut?.time ? formatTime(attendance.clockOut.time) : '-'}
                </td>
                <td className="px-6 py-4 text-sm text-gray-900">
                  {calculateWorkHours(attendance.clockIn?.time, attendance.clockOut?.time)}
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(attendance?.status)}`}>
                    {getStatusDisplay(attendance?.status)}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-gray-500">
                  {attendance.notes || '-'}
                </td>
              </tr>
            )) || (
              <tr>
                <td colSpan="6" className="px-6 py-8 text-center text-gray-500">
                  No attendance records found for this employee.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderSummaryTab = () => {
    if (!summaryData) return null;

    return (
      <div className="space-y-6">
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Present Days</p>
                <p className="text-2xl font-semibold text-gray-900">{summaryData.presentDays}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Absent Days</p>
                <p className="text-2xl font-semibold text-gray-900">{summaryData.absentDays}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Late Arrivals</p>
                <p className="text-2xl font-semibold text-gray-900">{summaryData.lateArrivals}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Attendance Rate</p>
                <p className="text-2xl font-semibold text-gray-900">{summaryData.attendanceRate}%</p>
              </div>
            </div>
          </div>
        </div>

        {/* Additional Stats */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Detailed Statistics</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-3">Time Statistics</h4>
              <dl className="space-y-2">
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Average Work Hours</dt>
                  <dd className="text-sm font-medium text-gray-900">{summaryData.averageWorkHours}h</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Total Work Hours</dt>
                  <dd className="text-sm font-medium text-gray-900">{summaryData.totalWorkHours}h</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Overtime Hours</dt>
                  <dd className="text-sm font-medium text-gray-900">{summaryData.overtimeHours}h</dd>
                </div>
              </dl>
            </div>
            
            <div>
              <h4 className="text-sm font-medium text-gray-700 mb-3">Leave Statistics</h4>
              <dl className="space-y-2">
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Leave Days</dt>
                  <dd className="text-sm font-medium text-gray-900">{summaryData.leaveDays}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Half Days</dt>
                  <dd className="text-sm font-medium text-gray-900">{summaryData.halfDays}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-gray-500">Weekend Work</dt>
                  <dd className="text-sm font-medium text-gray-900">{summaryData.weekendWork}</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>

        {/* Performance Indicators */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Indicators</h3>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-700">Punctuality Score</span>
                <span className="text-sm text-gray-500">{summaryData.punctualityScore}/100</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${
                    summaryData.punctualityScore >= 90 ? 'bg-green-600' :
                    summaryData.punctualityScore >= 70 ? 'bg-yellow-600' : 'bg-red-600'
                  }`}
                  style={{ width: `${summaryData.punctualityScore}%` }}
                ></div>
              </div>
            </div>
            
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium text-gray-700">Consistency Score</span>
                <span className="text-sm text-gray-500">{summaryData.consistencyScore}/100</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${
                    summaryData.consistencyScore >= 90 ? 'bg-green-600' :
                    summaryData.consistencyScore >= 70 ? 'bg-yellow-600' : 'bg-red-600'
                  }`}
                  style={{ width: `${summaryData.consistencyScore}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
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
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={onBack}
          className="flex items-center text-blue-600 hover:text-blue-800 mb-4"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Attendance
        </button>
        
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              {getEmployeeDisplayName(employee)}
            </h2>
            <p className="text-gray-600">
              {getEmployeeDisplayId(employee)} • {employee.employment?.department || 'Not Assigned'} • {employee.employment?.position || 'Not Specified'}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            <img
              src={employee.profile?.profilePicture || '/default-avatar.png'}
              alt={employee.profile?.firstName || 'Employee'}
              className="h-12 w-12 rounded-full"
              onError={(e) => {
                e.target.src = '/default-avatar.png';
              }}
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            {[
              { id: 'attendance', label: 'Attendance History', icon: '📊' },
              { id: 'summary', label: 'Summary & Analytics', icon: '📈' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-4 px-6 text-sm font-medium border-b-2 ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <span className="mr-2">{tab.icon}</span>
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'attendance' && renderAttendanceTab()}
          {activeTab === 'summary' && renderSummaryTab()}
        </div>
      </div>
    </div>
  );
};

export default EmployeeAttendanceDetail;
