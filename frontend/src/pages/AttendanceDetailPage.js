import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from 'react-query';
import { attendanceAPI } from '../services/api';
import attendanceAPIService from '../services/attendanceAPI';
import {
  ClockIcon,
  MapPinIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
  ArrowDownTrayIcon,
  FunnelIcon,
  MagnifyingGlassIcon
} from '@heroicons/react/24/outline';
import AttendanceDetailCard from '../components/Attendance/AttendanceDetailCard';

const AttendanceDetailPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Get URL parameters
  const filter = searchParams.get('filter') || 'all';
  const status = searchParams.get('status') || 'all';

  // Fetch attendance data
  const { data: attendanceData, isLoading, error } = useQuery(
    ['attendance-detail', filter, status],
    async () => {
      if (filter === 'today') {
        const response = await attendanceAPI.getToday();
        return response.attendances || [];
      } else {
        // For other filters, we might need different API calls
        const response = await attendanceAPI.getStats();
        return response.data?.attendances || [];
      }
    },
    {
      staleTime: 2 * 60 * 1000, // 2 minutes
      refetchInterval: 5 * 60 * 1000, // 5 minutes for real-time updates
    }
  );

  // Filter attendance based on URL parameters and user filters
  const filteredAttendance = attendanceData?.filter(attendance => {
    // Apply URL status filter
    if (status !== 'all' && attendance.status !== status) {
      return false;
    }

    // Apply search filter
    if (searchTerm) {
      const employeeName = `${attendance.employee?.profile?.firstName} ${attendance.employee?.profile?.lastName}`.toLowerCase();
      const employeeId = attendance.employee?.employment?.employeeId?.toLowerCase() || '';
      if (!employeeName.includes(searchTerm.toLowerCase()) && !employeeId.includes(searchTerm.toLowerCase())) {
        return false;
      }
    }

    // Apply department filter
    if (selectedDepartment !== 'all' && attendance.employee?.employment?.department !== selectedDepartment) {
      return false;
    }

    // Apply status filter
    if (selectedStatus !== 'all' && attendance.status !== selectedStatus) {
      return false;
    }

    return true;
  }) || [];

  // Get unique departments for filter
  const departments = [...new Set(attendanceData?.map(a => a.employee?.employment?.department).filter(Boolean))] || [];

  // Export functionality
  const handleExport = async (format) => {
    try {
      const response = await attendanceAPIService.exportAttendanceData({
        format,
        filter: 'today',
        status: selectedStatus !== 'all' ? selectedStatus : undefined
      });

      const blob = new Blob([response.data], {
        type: format === 'csv' ? 'text/csv' : 'application/json'
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `attendance-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const getStatusCounts = () => {
    const counts = {
      present: 0,
      absent: 0,
      late: 0,
      onLeave: 0
    };

    filteredAttendance.forEach(attendance => {
      counts[attendance.status] = (counts[attendance.status] || 0) + 1;
    });

    return counts;
  };

  const statusCounts = getStatusCounts();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 p-8">
        <div className="text-red-500 mb-4">
          <ExclamationTriangleIcon className="h-16 w-16 mx-auto" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Error Loading Attendance Data</h2>
        <p className="text-gray-600 text-center mb-4">
          Unable to load attendance data. Please try again.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Attendance Details</h1>
          <p className="mt-2 text-gray-600">
            {filter === 'today' ? "Today's Attendance" : 'Attendance Overview'}
            {status !== 'all' && ` - ${status.charAt(0).toUpperCase() + status.slice(1)}`}
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => handleExport('csv')}
            className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
          >
            <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
            Export CSV
          </button>
          <button
            onClick={() => handleExport('json')}
            className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            <ArrowDownTrayIcon className="h-4 w-4 mr-2" />
            Export JSON
          </button>
        </div>
      </div>

      {/* Breadcrumb Navigation */}
      <nav className="flex" aria-label="Breadcrumb">
        <ol className="flex items-center space-x-4">
          <li>
            <button
              onClick={() => navigate('/dashboard')}
              className="text-gray-500 hover:text-gray-700"
            >
              Dashboard
            </button>
          </li>
          <li>
            <div className="flex items-center">
              <svg className="flex-shrink-0 h-5 w-5 text-gray-300" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z" clipRule="evenodd" />
              </svg>
              <span className="ml-4 text-gray-500">Attendance</span>
            </div>
          </li>
        </ol>
      </nav>

      {/* Status Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-green-500 rounded-md p-3">
              <CheckCircleIcon className="h-6 w-6 text-white" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Present</dt>
                <dd className="text-2xl font-semibold text-gray-900">{statusCounts.present}</dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-yellow-500 rounded-md p-3">
              <ExclamationTriangleIcon className="h-6 w-6 text-white" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Late</dt>
                <dd className="text-2xl font-semibold text-gray-900">{statusCounts.late}</dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-red-500 rounded-md p-3">
              <XCircleIcon className="h-6 w-6 text-white" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">Absent</dt>
                <dd className="text-2xl font-semibold text-gray-900">{statusCounts.absent}</dd>
              </dl>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-blue-500 rounded-md p-3">
              <ClockIcon className="h-6 w-6 text-white" />
            </div>
            <div className="ml-5 w-0 flex-1">
              <dl>
                <dt className="text-sm font-medium text-gray-500 truncate">On Leave</dt>
                <dd className="text-2xl font-semibold text-gray-900">{statusCounts.onLeave}</dd>
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900">Filters</h3>
          <FunnelIcon className="h-5 w-5 text-gray-400" />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search by name or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <select
            value={selectedDepartment}
            onChange={(e) => setSelectedDepartment(e.target.value)}
            className="block w-full px-3 py-2 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Departments</option>
            {departments.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="block w-full px-3 py-2 border border-gray-300 bg-white rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Status</option>
            <option value="present">Present</option>
            <option value="late">Late</option>
            <option value="absent">Absent</option>
            <option value="onLeave">On Leave</option>
          </select>

          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedDepartment('all');
              setSelectedStatus('all');
            }}
            className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
          >
            Clear Filters
          </button>
        </div>
      </div>

      {/* Attendance List */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900">
            Employee Attendance ({filteredAttendance.length})
          </h3>
        </div>

        {filteredAttendance.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No attendance records found matching the current filters.
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredAttendance.map((attendance) => (
              <AttendanceDetailCard
                key={attendance._id}
                attendance={attendance}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AttendanceDetailPage;
