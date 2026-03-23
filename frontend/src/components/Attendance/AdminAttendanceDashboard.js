import React, { useState, useEffect } from 'react';
import { useQuery } from 'react-query';
import { useAuth } from '../../contexts/AuthContext';
import {
  UsersIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CurrencyDollarIcon,
  ArrowDownTrayIcon,
  CalendarIcon,
  ChartBarIcon,
  TableCellsIcon,
  BugAntIcon,
  UserGroupIcon
} from '@heroicons/react/24/outline';
import { adminAttendanceAPI } from '../../services/api';
import websocketService from '../../services/websocketService';
import { debugWebSocketConnection, testManualConnection, getTroubleshootingSteps } from '../../utils/websocketDebug';
import AttendanceTableView from './AttendanceTableView';
import AttendanceCalendarView from './AttendanceCalendarView';
import AttendanceAnalytics from './AttendanceAnalytics';
import EmployeeAttendanceDetail from './EmployeeAttendanceDetail';
import AbsentManagement from './AbsentManagement';

const AdminAttendanceDashboard = () => {
  const { user, token } = useAuth();
  const [activeView, setActiveView] = useState('table');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [filters, setFilters] = useState({
    dateRange: 'today',
    department: 'all',
    status: 'all',
    search: ''
  });
  const [exportLoading, setExportLoading] = useState(false);
  const [realtimeUpdate, setRealtimeUpdate] = useState(null);
  const [showDebugInfo, setShowDebugInfo] = useState(false);

  // Handle debug connection
  const handleDebugConnection = async () => {
    setShowDebugInfo(true);
    await debugWebSocketConnection();
  };

  const handleManualReconnect = async () => {
    await testManualConnection();
  };

  // Get admin dashboard data
  const { data: dashboardData, isLoading: dashboardLoading, error: dashboardError, refetch: refetchDashboard } = useQuery(
    ['adminDashboard', filters],
    () => adminAttendanceAPI.getDashboard(filters),
    {
      refetchInterval: 60000, // Refetch every minute
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      onError: (error) => {
        console.error('Dashboard data fetch error:', error);
      }
    }
  );

  // Get late arrival analytics
  const { data: lateAnalytics, isLoading: lateLoading, error: lateError, refetch: refetchLateAnalytics } = useQuery(
    ['lateArrivalAnalytics', filters],
    () => adminAttendanceAPI.getLateArrivals(filters),
    {
      refetchInterval: 120000, // Refetch every 2 minutes
      retry: 3,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      onError: (error) => {
        console.error('Late analytics fetch error:', error);
      }
    }
  );

  // Initialize WebSocket connection (moved after useQuery hooks)
  useEffect(() => {
    console.log('🔌 Initializing WebSocket connection with user data:', user);
    console.log('🔍 User role check:', user?.role, user?.userType, user?.employment?.position);
    
    if (token && user) {
      // Check for different possible role fields
      const userRole = user.role || user.userType || user.employment?.position;
      const validRoles = ['admin', 'hr', 'manager', 'Admin', 'HR', 'Manager'];
      const hasValidRole = validRoles.includes(userRole);
      
      console.log('🔍 Determined user role:', userRole, 'Valid for WebSocket:', hasValidRole);
      
      if (hasValidRole) {
        // Normalize role to lowercase
        const normalizedUserData = {
          ...user,
          role: userRole.toLowerCase(),
          id: user._id || user.id
        };
        
        console.log('🔌 Connecting with normalized user data:', normalizedUserData);
        
        // Connect to WebSocket
        websocketService.connect(token, normalizedUserData)
          .then(() => {
            console.log('✅ WebSocket connection established successfully');
          })
          .catch((error) => {
            console.error('❌ Failed to connect to WebSocket:', error);
          });
        
        // Listen for attendance updates
        const handleAttendanceUpdate = (data) => {
          console.log('📡 Received attendance update in dashboard:', data);
          setRealtimeUpdate(data);
          
          // Refetch dashboard data to get latest updates
          refetchDashboard();
          refetchLateAnalytics();
        };
        
        // Register callback
        websocketService.onAttendanceUpdate(handleAttendanceUpdate);
        
        return () => {
          console.log('🧹 Cleaning up WebSocket connection');
          websocketService.offAttendanceUpdate(handleAttendanceUpdate);
          // Don't disconnect on unmount to allow other components to use it
        };
      } else {
        console.log('⚠️ WebSocket connection not initialized - user role not valid for real-time updates:', userRole);
        console.log('💡 WebSocket is only available for admin, HR, and manager roles');
      }
    } else {
      console.log('⚠️ WebSocket connection not initialized - missing token or user data');
      console.log('🔍 Token exists:', !!token);
      console.log('🔍 User data:', user);
    }
  }, [token, user, refetchDashboard, refetchLateAnalytics]);

  const handleFilterChange = (newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const handleEmployeeSelect = (employee) => {
    setSelectedEmployee(employee);
    setActiveView('employee-detail');
  };

  const handleExport = async (format) => {
    setExportLoading(true);
    try {
      const response = await adminAttendanceAPI.exportToCSV({
        ...filters,
        format
      });
      
      // Handle different response types
      let data;
      let filename;
      
      if (format === 'csv') {
        // CSV responses come as blob/arraybuffer
        data = response.data;
        filename = `attendance_${new Date().toISOString().split('T')[0]}.csv`;
        
        // Create download link
        const url = window.URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      } else {
        // JSON responses
        data = response.data.data;
        filename = `attendance_${new Date().toISOString().split('T')[0]}.json`;
        
        // Create download link for JSON
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', filename);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (err) {
      console.error('Export failed:', err);
      // Show user-friendly error message
      const errorMessage = err.response?.data?.message || err.message || 'Export failed. Please try again or contact support.';
      alert(errorMessage);
    } finally {
      setExportLoading(false);
    }
  };

  const renderActiveView = () => {
    switch (activeView) {
      case 'table':
        return (
          <AttendanceTableView
            filters={filters}
            onFilterChange={handleFilterChange}
            onEmployeeSelect={handleEmployeeSelect}
            onExport={handleExport}
          />
        );
      case 'calendar':
        return (
          <AttendanceCalendarView
            filters={filters}
            onFilterChange={handleFilterChange}
            onEmployeeSelect={handleEmployeeSelect}
          />
        );
      case 'analytics':
        return (
          <AttendanceAnalytics
            filters={filters}
            onFilterChange={handleFilterChange}
          />
        );
      case 'late-arrival':
        return <LateArrivalAnalytics analytics={lateAnalytics} loading={lateLoading} />;
      case 'absent-management':
        return <AbsentManagement />;
      case 'employee-detail':
        return (
          <EmployeeAttendanceDetail
            employee={selectedEmployee}
            onBack={() => setActiveView('table')}
          />
        );
      default:
        return null;
    }
  };

  if (dashboardLoading && !dashboardData) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <p className="mt-4 text-gray-600">Loading dashboard data...</p>
      </div>
    );
  }

  if (dashboardError) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-6">
        <div className="flex items-center">
          <ExclamationTriangleIcon className="h-5 w-5 text-red-400 mr-2" />
          <div>
            <h3 className="text-red-800 font-medium">Failed to load dashboard data</h3>
            <p className="text-red-600 text-sm mt-1">
              {dashboardError.response?.data?.message || dashboardError.message || 'An unexpected error occurred'}
            </p>
            <button
              onClick={() => refetchDashboard()}
              className="mt-3 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 text-sm"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Attendance Management</h1>
          <p className="mt-2 text-gray-600">Manage and monitor employee attendance</p>
          {/* Real-time status indicator */}
          <div className="mt-2 flex items-center">
            <div className={`w-2 h-2 rounded-full mr-2 ${websocketService.getConnectionStatus().connected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm text-gray-500">
              {websocketService.getConnectionStatus().connected ? 'Real-time updates active' : 'Real-time updates disconnected'}
            </span>
            {websocketService.getConnectionStatus().socketId && (
              <span className="ml-2 text-xs text-gray-400">
                ID: {websocketService.getConnectionStatus().socketId.substring(0, 8)}...
              </span>
            )}
            {realtimeUpdate && (
              <span className="ml-4 text-sm text-blue-600">
                Last update: {realtimeUpdate.attendance?.employee?.profile?.firstName} {realtimeUpdate.attendance?.employee?.profile?.lastName} {realtimeUpdate.type === 'clock-in' ? 'clocked in' : 'clocked out'}
              </span>
            )}
            {!websocketService.getConnectionStatus().connected && websocketService.getConnectionStatus().reconnectAttempts > 0 && (
              <span className="ml-2 text-xs text-orange-600">
                Reconnecting... ({websocketService.getConnectionStatus().reconnectAttempts}/5)
              </span>
            )}
          </div>
        </div>
        <div className="flex space-x-3">
          {/* Debug buttons */}
          <button
            onClick={handleDebugConnection}
            className="flex items-center px-3 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
          >
            <BugAntIcon className="h-4 w-4 mr-2" />
            Debug
          </button>
          {!websocketService.getConnectionStatus().connected && (
            <button
              onClick={handleManualReconnect}
              className="flex items-center px-3 py-2 border border-orange-300 rounded-md text-orange-700 hover:bg-orange-50"
            >
              Reconnect
            </button>
          )}
          
          <button
            onClick={() => handleExport('csv')}
            disabled={exportLoading}
            className={`flex items-center px-4 py-2 rounded-lg ${
              exportLoading
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                : 'bg-green-600 text-white hover:bg-green-700'
            }`}
          >
            {exportLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Exporting...
              </>
            ) : (
              <>
                <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
                Export CSV
              </>
            )}
          </button>
          <button
            onClick={() => handleExport('json')}
            disabled={exportLoading}
            className={`flex items-center px-4 py-2 rounded-lg ${
              exportLoading
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {exportLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Exporting...
              </>
            ) : (
              <>
                <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
                Export JSON
              </>
            )}
          </button>
        </div>
      </div>

      {/* Debug Information Panel */}
      {showDebugInfo && (
        <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
          <div className="flex justify-between items-start mb-3">
            <h3 className="text-blue-800 font-medium">WebSocket Debug Information</h3>
            <button
              onClick={() => setShowDebugInfo(false)}
              className="text-blue-600 hover:text-blue-800"
            >
              ×
            </button>
          </div>
          
          <div className="text-sm text-blue-700 space-y-2">
            <div><strong>Connection Status:</strong> {websocketService.getConnectionStatus().connected ? 'Connected' : 'Disconnected'}</div>
            <div><strong>Socket ID:</strong> {websocketService.getConnectionStatus().socketId || 'N/A'}</div>
            <div><strong>Reconnect Attempts:</strong> {websocketService.getConnectionStatus().reconnectAttempts}</div>
            
            <div className="mt-3">
              <strong>Troubleshooting Steps:</strong>
              <ul className="list-disc list-inside mt-1 space-y-1">
                {getTroubleshootingSteps().map((step, index) => (
                  <li key={index}>{step}</li>
                ))}
              </ul>
            </div>
            
            <div className="mt-3">
              <strong>Console Logs:</strong>
              <div className="text-xs bg-blue-100 p-2 rounded mt-1">
                Check browser console (F12) for detailed WebSocket connection logs
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Stats Cards */}
      {dashboardData?.overview && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-lg p-3">
                <UsersIcon className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Present Today</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {dashboardData.overview.presentDays !== undefined && dashboardData.overview.presentDays !== null ? dashboardData.overview.presentDays : 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-100 rounded-lg p-3">
                <ExclamationTriangleIcon className="h-6 w-6 text-red-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Absent Today</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {dashboardData.overview.absentDays !== undefined && dashboardData.overview.absentDays !== null ? dashboardData.overview.absentDays : 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-100 rounded-lg p-3">
                <ClockIcon className="h-6 w-6 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Late Today</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {dashboardData.overview.lateDays !== undefined && dashboardData.overview.lateDays !== null ? dashboardData.overview.lateDays : 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-purple-100 rounded-lg p-3">
                <CurrencyDollarIcon className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Hours</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {dashboardData.overview.totalHours !== undefined && dashboardData.overview.totalHours !== null ? Math.round(dashboardData.overview.totalHours) : 0}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-amber-100 rounded-lg p-3">
                <ExclamationTriangleIcon className="h-6 w-6 text-amber-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">High Risk</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {dashboardData.overview.highRiskCount !== undefined && dashboardData.overview.highRiskCount !== null ? dashboardData.overview.highRiskCount : 0}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Work Duration Analytics */}
      {dashboardData?.workDurationAnalytics && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Work Duration Analytics</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-600">Average Work Hours</p>
              <p className="text-2xl font-bold text-blue-900">
                {dashboardData.workDurationAnalytics.averageHours?.toFixed(1) || '0.0'}
              </p>
              <p className="text-xs text-blue-700">hours/day</p>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-green-600">Compliance Rate</p>
              <p className="text-2xl font-bold text-green-900">
                {dashboardData.workDurationAnalytics.complianceRate?.toFixed(1) || '0.0'}%
              </p>
              <p className="text-xs text-green-700">9+ hours/day</p>
            </div>

            <div className="text-center p-4 bg-amber-50 rounded-lg">
              <p className="text-sm text-amber-600">Incomplete Shifts</p>
              <p className="text-2xl font-bold text-amber-900">
                {dashboardData.workDurationAnalytics.incompleteShifts || 0}
              </p>
              <p className="text-xs text-amber-700">shifts this period</p>
            </div>

            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <p className="text-sm text-purple-600">Total Shortfall</p>
              <p className="text-2xl font-bold text-purple-900">
                {dashboardData.workDurationAnalytics.totalShortfall?.toFixed(1) || '0.0'}
              </p>
              <p className="text-xs text-purple-700">hours</p>
            </div>
          </div>

          {/* Work Duration Warnings */}
          {dashboardData.workDurationAnalytics.incompleteShifts > 0 && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-md p-3">
              <div className="flex items-center text-amber-800">
                <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
                <span className="font-medium">Work Duration Compliance Alert</span>
              </div>
              <div className="mt-1 text-amber-700 text-sm">
                {dashboardData.workDurationAnalytics.incompleteShifts} shift{dashboardData.workDurationAnalytics.incompleteShifts !== 1 ? 's' : ''} 
                {' '}with less than 9 hours of work duration detected. Review may be required.
              </div>
            </div>
          )}
        </div>
      )}

      {/* Late Arrival Summary */}
      {lateError ? (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-6">
          <div className="flex items-center">
            <ExclamationTriangleIcon className="h-5 w-5 text-amber-400 mr-2" />
            <div>
              <h3 className="text-amber-800 font-medium">Failed to load late arrival analytics</h3>
              <p className="text-amber-600 text-sm mt-1">
                {lateError.response?.data?.message || lateError.message || 'An unexpected error occurred'}
              </p>
              <button
                onClick={() => refetchLateAnalytics()}
                className="mt-3 px-4 py-2 bg-amber-600 text-white rounded-md hover:bg-amber-700 text-sm"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      ) : lateAnalytics?.overallSummary ? (
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Late Arrival Analytics</h2>
            {lateLoading && (
              <div className="flex items-center text-sm text-gray-500">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                Updating...
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-red-50 rounded-lg">
              <p className="text-sm text-red-600">Total Late Arrivals</p>
              <p className="text-2xl font-bold text-red-900">
                {lateAnalytics.overallSummary.totalLateArrivals !== undefined && lateAnalytics.overallSummary.totalLateArrivals !== null ? lateAnalytics.overallSummary.totalLateArrivals : 0}
              </p>
              <p className="text-xs text-red-700">this period</p>
            </div>
            
            <div className="text-center p-4 bg-amber-50 rounded-lg">
              <p className="text-sm text-amber-600">Total Late Minutes</p>
              <p className="text-2xl font-bold text-amber-900">
                {lateAnalytics.overallSummary.totalLateMinutes !== undefined && lateAnalytics.overallSummary.totalLateMinutes !== null ? lateAnalytics.overallSummary.totalLateMinutes : 0}
              </p>
              <p className="text-xs text-amber-700">minutes</p>
            </div>

            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <p className="text-sm text-purple-600">Affected Employees</p>
              <p className="text-2xl font-bold text-purple-900">
                {lateAnalytics.overallSummary.employeeCount !== undefined && lateAnalytics.overallSummary.employeeCount !== null ? lateAnalytics.overallSummary.employeeCount : 0}
              </p>
              <p className="text-xs text-purple-700">employees</p>
            </div>

            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-600">Total Deductions</p>
              <p className="text-2xl font-bold text-blue-900">
                ${lateAnalytics.overallSummary.totalDeductionAmount !== undefined && lateAnalytics.overallSummary.totalDeductionAmount !== null ? Number(lateAnalytics.overallSummary.totalDeductionAmount).toFixed(2) : '0.00'}
              </p>
              <p className="text-xs text-blue-700">deducted</p>
            </div>
          </div>
        </div>
      ) : lateLoading ? (
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          </div>
        </div>
      ) : null}

      {/* View Navigation */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            {[
              { id: 'table', label: 'Table View', icon: TableCellsIcon },
              { id: 'calendar', label: 'Calendar View', icon: CalendarIcon },
              { id: 'analytics', label: 'Analytics', icon: ChartBarIcon },
              { id: 'late-arrival', label: 'Late Arrivals', icon: ExclamationTriangleIcon },
              { id: 'absent-management', label: 'Absent Management', icon: UserGroupIcon },
            ].map((view) => (
              <button
                key={view.id}
                onClick={() => setActiveView(view.id)}
                className={`py-4 px-6 text-sm font-medium border-b-2 flex items-center ${
                  activeView === view.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <view.icon className="h-4 w-4 mr-2" />
                {view.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Active View Content */}
      <div className="bg-white rounded-lg shadow">
        {renderActiveView()}
      </div>
    </div>
  );
};

// Simple Late Arrival Analytics Component
const LateArrivalAnalytics = ({ analytics, loading }) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Employee Late Arrival Details</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Department
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Late Arrivals
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Total Late Minutes
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Average Late
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Deduction Amount
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {analytics?.employeeAnalytics?.length > 0 ? (
                analytics.employeeAnalytics.map((employee) => (
                  <tr key={employee.employee?._id || employee.employee?.id || Math.random()} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {employee.employee?.firstName && employee.employee?.lastName 
                        ? `${employee.employee.firstName} ${employee.employee.lastName}`
                        : 'Unknown Employee'
                      }
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {employee.employee?.department || 'Not Assigned'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800">
                        {employee.totalLateArrivals !== undefined && employee.totalLateArrivals !== null ? employee.totalLateArrivals : 0}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {employee.totalLateMinutes !== undefined && employee.totalLateMinutes !== null ? employee.totalLateMinutes : 0} min
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {employee.averageLateMinutes !== undefined && employee.averageLateMinutes !== null ? employee.averageLateMinutes : 0} min
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                        ${employee.totalDeductionAmount !== undefined && employee.totalDeductionAmount !== null ? Number(employee.totalDeductionAmount).toFixed(2) : '0.00'}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-8 text-center text-gray-500">
                    No late arrival data found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminAttendanceDashboard;
