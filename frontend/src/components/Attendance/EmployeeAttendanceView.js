import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  FunnelIcon,
  ChevronLeftIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';
import { attendanceAPI } from '../../services/api';
import { safeFormatDate, safeFormatTime, safeFormatDateTime } from '../../utils/dateUtils';

const EmployeeAttendanceView = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedMonth, setSelectedMonth] = useState(new Date());
  const [showLateOnly, setShowLateOnly] = useState(false);

  // Get user info for query keys
  const getUserId = () => {
    try {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      return user.id || 'anonymous';
    } catch {
      return 'anonymous';
    }
  };

  const userId = getUserId();

  // Get today's attendance
  const { data: todayAttendanceData, isLoading: todayLoading } = useQuery(
    ['todayAttendance', userId, new Date().toISOString().slice(0, 10)],
    attendanceAPI.getTodayAttendance,
    {
      refetchInterval: 30000,
      cacheTime: 0,
      staleTime: 0,
      enabled: !!userId,
      select: (data) => data.attendances?.[0]
    }
  );

  // Get attendance history
  const { data: historyData, isLoading: historyLoading } = useQuery(
    ['attendanceHistory', userId, selectedMonth.toISOString().slice(0, 7), showLateOnly],
    () => attendanceAPI.getHistory({
      startDate: new Date(selectedMonth.getFullYear(), selectedMonth.getMonth(), 1).toISOString().split('T')[0],
      endDate: new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 0).toISOString().split('T')[0],
      limit: 50
    }),
    {
      cacheTime: 0,
      staleTime: 0,
      enabled: !!userId,
      select: (data) => {
        let attendances = data.attendances || [];
        if (showLateOnly) {
          attendances = attendances.filter(att => att.status === 'late');
        }
        return attendances;
      }
    }
  );

  // Calculate work duration summary from history data
  const workDurationSummary = React.useMemo(() => {
    if (!historyData) return null;
    
    const currentMonth = new Date();
    const currentMonthAttendances = historyData.filter(att => {
      const attDate = new Date(att.date);
      return attDate.getMonth() === currentMonth.getMonth() && 
             attDate.getFullYear() === currentMonth.getFullYear();
    });
    
    const attendancesWithDuration = currentMonthAttendances.filter(att => att.workDuration || att.totalHours);
    const totalWorkHours = attendancesWithDuration.reduce((sum, att) => {
      const hours = att.workDuration?.durationHours || att.totalHours || 0;
      return sum + hours;
    }, 0);
    
    const incompleteShifts = currentMonthAttendances.filter(att => 
      att.status === 'incomplete_shift' || (att.workDuration && !att.workDuration.isMinimumDurationMet)
    );
    
    const averageHours = attendancesWithDuration.length > 0 ? totalWorkHours / attendancesWithDuration.length : 0;
    
    return {
      summary: {
        totalWorkDays: attendancesWithDuration.length,
        totalWorkHours: totalWorkHours.toFixed(1),
        averageHours: averageHours.toFixed(1),
        incompleteShifts: incompleteShifts.length,
        complianceRate: attendancesWithDuration.length > 0 ? 
          ((attendancesWithDuration.length - incompleteShifts.length) / attendancesWithDuration.length * 100).toFixed(1) : 0
      }
    };
  }, [historyData, selectedMonth]);

  // Calculate late arrival summary from history data
  const lateArrivalSummary = React.useMemo(() => {
    if (!historyData) return null;
    
    const currentMonth = new Date();
    const currentMonthAttendances = historyData.filter(att => {
      const attDate = new Date(att.date);
      return attDate.getMonth() === currentMonth.getMonth() && 
             attDate.getFullYear() === currentMonth.getFullYear();
    });
    
    const lateArrivals = currentMonthAttendances.filter(att => att.status === 'late');
    const totalLateMinutes = lateArrivals.reduce((sum, att) => sum + (att.shiftDetails?.lateMinutes || 0), 0);
    
    return {
      summary: {
        lateArrivals: lateArrivals.length,
        totalLateMinutes: totalLateMinutes,
        remainingLateEntries: Math.max(0, 3 - lateArrivals.length),
        maxAllowedLatePerMonth: 3,
        salaryDeductionApplied: lateArrivals.length >= 3,
        totalDeductionAmount: lateArrivals.length >= 3 ? totalLateMinutes * 0.5 : 0 // Simplified calculation
      }
    };
  }, [historyData, selectedMonth]);

  // Clock in mutation
  const clockInMutation = useMutation(attendanceAPI.clockIn, {
    onSuccess: (data) => {
      toast.success(data.message || 'Clocked in successfully!');
      queryClient.invalidateQueries(['todayAttendance', userId]);
      queryClient.invalidateQueries(['attendanceHistory', userId]);
      queryClient.clear();
      
      if (data.lateArrivalWarning) {
        const warning = data.lateArrivalWarning;
        if (warning.salaryDeductionApplied) {
          toast.error(`Salary deduction applied: $${warning.deductionAmount.toFixed(2)}`, {
            duration: 6000
          });
        } else if (warning.remainingLateEntries <= 1) {
          toast.warning(`Only ${warning.remainingLateEntries} late entry remaining this month!`, {
            duration: 5000
          });
        }
      }
    },
    onError: (error) => {
      const message = error.response?.data?.message || 'Failed to clock in';
      toast.error(message);
    }
  });

  // Clock out mutation
  const clockOutMutation = useMutation(attendanceAPI.clockOut, {
    onSuccess: (data) => {
      toast.success(data.message || 'Clocked out successfully!');
      queryClient.invalidateQueries('todayAttendance');
      queryClient.invalidateQueries('attendanceHistory');
    },
    onError: (error) => {
      const message = error.response?.data?.message || 'Failed to clock out';
      toast.error(message);
    }
  });

  const handleClockIn = () => {
    // Get location (simplified)
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          clockInMutation.mutate({
            location: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              timestamp: new Date()
            }
          });
        },
        () => {
          clockInMutation.mutate({});
        }
      );
    } else {
      clockInMutation.mutate({});
    }
  };

  const handleClockOut = () => {
    clockOutMutation.mutate({});
  };

  const getStatusColor = (status) => {
    // Ensure status is a string, default to 'unknown' otherwise
    const statusStr = typeof status === 'string' ? status : 'unknown';
    
    switch (statusStr) {
      case 'present': return 'bg-green-100 text-green-800';
      case 'absent': return 'bg-red-100 text-red-800';
      case 'late': return 'bg-yellow-100 text-yellow-800';
      case 'half-day': return 'bg-blue-100 text-blue-800';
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
    return safeFormatDate(dateString, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      weekday: 'short'
    });
  };

  const formatTime = (dateString) => {
    return safeFormatTime(dateString);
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

  const navigateMonth = (direction) => {
    const newMonth = new Date(selectedMonth);
    if (direction === 'prev') {
      newMonth.setMonth(newMonth.getMonth() - 1);
    } else {
      newMonth.setMonth(newMonth.getMonth() + 1);
    }
    setSelectedMonth(newMonth);
  };

  const todayAttendance = todayAttendanceData || null;

  if (todayLoading && historyLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">My Attendance</h1>
        <p className="mt-2 text-gray-600">Track your attendance and work hours</p>
      </div>

      {/* Work Duration Summary Card */}
      {workDurationSummary?.summary && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Work Duration Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-600">Total Work Days</p>
              <p className="text-2xl font-bold text-blue-900">
                {workDurationSummary.summary.totalWorkDays}
              </p>
              <p className="text-xs text-blue-700">days</p>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-green-600">Total Hours</p>
              <p className="text-2xl font-bold text-green-900">
                {workDurationSummary.summary.totalWorkHours}
              </p>
              <p className="text-xs text-green-700">hours</p>
            </div>

            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <p className="text-sm text-purple-600">Average Hours</p>
              <p className="text-2xl font-bold text-purple-900">
                {workDurationSummary.summary.averageHours}
              </p>
              <p className="text-xs text-purple-700">hours/day</p>
            </div>

            <div className="text-center p-4 bg-amber-50 rounded-lg">
              <p className="text-sm text-amber-600">Compliance Rate</p>
              <p className="text-2xl font-bold text-amber-900">
                {workDurationSummary.summary.complianceRate}%
              </p>
              <p className="text-xs text-amber-700">9+ hours/day</p>
            </div>
          </div>

          {/* Work Duration Warnings */}
          {parseInt(workDurationSummary.summary.incompleteShifts) > 0 && (
            <div className="mt-4 bg-amber-50 border border-amber-200 rounded-md p-3">
              <div className="flex items-center text-amber-800">
                <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
                <span className="font-medium">Incomplete Shifts</span>
              </div>
              <div className="mt-1 text-amber-700 text-sm">
                You have {workDurationSummary.summary.incompleteShifts} shift{workDurationSummary.summary.incompleteShifts !== 1 ? 's' : ''} 
                {' '}with less than 9 hours of work duration this month.
              </div>
            </div>
          )}

          {parseFloat(workDurationSummary.summary.complianceRate) < 90 && (
            <div className="mt-2 bg-blue-50 border border-blue-200 rounded-md p-3">
              <div className="flex items-center text-blue-800">
                <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
                <span className="font-medium">Work Duration Tip</span>
              </div>
              <div className="mt-1 text-blue-700 text-sm">
                Maintain a 9-hour minimum work duration to ensure compliance with company policy.
              </div>
            </div>
          )}
        </div>
      )}

      {/* Late Arrival Summary Card */}
      {lateArrivalSummary?.summary && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Monthly Late Arrival Summary</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-600">Current Month</p>
              <p className="text-2xl font-bold text-blue-900">
                {lateArrivalSummary.summary.lateArrivals || 0}
              </p>
              <p className="text-xs text-blue-700">late arrivals</p>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-green-600">Remaining</p>
              <p className="text-2xl font-bold text-green-900">
                {lateArrivalSummary.summary.remainingLateEntries || 3}
              </p>
              <p className="text-xs text-green-700">late entries</p>
            </div>

            <div className="text-center p-4 bg-amber-50 rounded-lg">
              <p className="text-sm text-amber-600">Total Late Minutes</p>
              <p className="text-2xl font-bold text-amber-900">
                {lateArrivalSummary.summary.totalLateMinutes || 0}
              </p>
              <p className="text-xs text-amber-700">minutes</p>
            </div>

            <div className="text-center p-4 bg-red-50 rounded-lg">
              <p className="text-sm text-red-600">Deduction Status</p>
              <p className="text-2xl font-bold text-red-900">
                {(lateArrivalSummary.summary.salaryDeductionApplied || 0) > 0 ? 'Applied' : 'None'}
              </p>
              <p className="text-xs text-red-700">
                ${(lateArrivalSummary.summary.totalDeductionAmount || 0).toFixed(2)}
              </p>
            </div>
          </div>

          {/* Warning Messages */}
          <div className="mt-4 space-y-2">
            {(lateArrivalSummary.summary.remainingLateEntries || 3) <= 1 && (
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
                <div className="flex items-center text-amber-800">
                  <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
                  <span className="font-medium">Warning</span>
                </div>
                <div className="mt-1 text-amber-700 text-sm">
                  Only {lateArrivalSummary.summary.remainingLateEntries || 0} late entry left this month!
                </div>
              </div>
            )}

            {(lateArrivalSummary.summary.salaryDeductionApplied || 0) > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <div className="flex items-center text-red-800">
                  <ExclamationTriangleIcon className="h-5 w-5 mr-2" />
                  <span className="font-medium">Salary Deduction Applied</span>
                </div>
                <div className="mt-1 text-red-700 text-sm">
                  ${lateArrivalSummary.summary.totalDeductionAmount?.toFixed(2) || '0.00'} deducted this month
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Clock In/Out Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Clock In/Out</h2>
          
          <div className="text-center">
            <div className="mb-4">
              <p className="text-sm text-gray-500">Current Time</p>
              <p className="text-2xl font-bold text-gray-900">
                {safeFormatTime(new Date(), { second: '2-digit' })}
              </p>
            </div>

            {todayAttendance ? (
              <div className="space-y-4">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600">Today's Status</p>
                  <span className={`inline-flex px-3 py-1 text-sm font-semibold rounded-full mt-1 ${getStatusColor(todayAttendance?.status)}`}>
                    {getStatusDisplay(todayAttendance?.status)}
                  </span>
                  {todayAttendance?.status === 'late' && (
                    <div className="mt-2 text-sm text-amber-600">
                      Late by {todayAttendance.shiftDetails?.lateMinutes || 0} minutes
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-500">Clock In</p>
                    <p className="font-medium">
                      {todayAttendance.clockIn?.time ? formatTime(todayAttendance.clockIn.time) : '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-500">Clock Out</p>
                    <p className="font-medium">
                      {todayAttendance.clockOut?.time ? formatTime(todayAttendance.clockOut.time) : '-'}
                    </p>
                  </div>
                </div>

                <div className="flex space-x-3">
                  {!todayAttendance.clockIn?.time && (
                    <button
                      onClick={handleClockIn}
                      disabled={clockInMutation.isLoading}
                      className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {clockInMutation.isLoading ? 'Clocking In...' : 'Clock In'}
                    </button>
                  )}
                  
                  {todayAttendance.clockIn?.time && !todayAttendance.clockOut?.time && (
                    <button
                      onClick={handleClockOut}
                      disabled={clockOutMutation.isLoading}
                      className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {clockOutMutation.isLoading ? 'Clocking Out...' : 'Clock Out'}
                    </button>
                  )}

                  {todayAttendance.clockOut?.time && (
                    <div className="flex-1 px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-center">
                      Completed for today
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-gray-500">No attendance record for today</p>
                <button
                  onClick={handleClockIn}
                  disabled={clockInMutation.isLoading}
                  className="w-full px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                >
                  {clockInMutation.isLoading ? 'Clocking In...' : 'Clock In'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Today's Summary */}
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Today's Summary</h2>
          
          {todayAttendance ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm text-blue-600">Work Hours</p>
                  <p className="text-lg font-semibold text-blue-900">
                    {calculateWorkHours(todayAttendance.clockIn?.time, todayAttendance.clockOut?.time)}
                  </p>
                </div>
                
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <p className="text-sm text-green-600">Status</p>
                  <p className="text-lg font-semibold text-green-900 capitalize">
                    {getStatusDisplay(todayAttendance?.status)}
                  </p>
                </div>
              </div>

              {todayAttendance.totalHours && (
                <div className="text-center p-3 bg-amber-50 rounded-lg">
                  <p className="text-sm text-amber-600">Total Hours</p>
                  <p className="text-lg font-semibold text-amber-900">
                    {todayAttendance.totalHours.toFixed(2)} hours
                  </p>
                </div>
              )}

              {todayAttendance.overtimeHours && todayAttendance.overtimeHours > 0 && (
                <div className="text-center p-3 bg-purple-50 rounded-lg">
                  <p className="text-sm text-purple-600">Overtime</p>
                  <p className="text-lg font-semibold text-purple-900">
                    {todayAttendance.overtimeHours.toFixed(2)} hours
                  </p>
                </div>
              )}

              {todayAttendance.notes && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Notes</p>
                  <p className="text-sm text-gray-600">{todayAttendance.notes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <ClockIcon className="mx-auto h-12 w-12 text-gray-400" />
              <p className="mt-2">No attendance data for today</p>
            </div>
          )}
        </div>
      </div>

      {/* Attendance History */}
      <div className="bg-white rounded-lg shadow">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold text-gray-900">Attendance History</h2>
            <div className="flex items-center space-x-4">
              {/* Month Navigation */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => navigateMonth('prev')}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
                >
                  <ChevronLeftIcon className="h-5 w-5" />
                </button>
                <span className="text-sm font-medium text-gray-900 min-w-[120px] text-center">
                  {selectedMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </span>
                <button
                  onClick={() => navigateMonth('next')}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
                >
                  <ChevronRightIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Filter Toggle */}
              <button
                onClick={() => setShowLateOnly(!showLateOnly)}
                className={`flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  showLateOnly 
                    ? 'bg-amber-100 text-amber-800 hover:bg-amber-200' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <FunnelIcon className="h-4 w-4" />
                <span>{showLateOnly ? 'Late Only' : 'All'}</span>
              </button>
            </div>
          </div>
        </div>
        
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
                  Work Duration
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Late Minutes
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Duration Status
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {historyData?.length > 0 ? (
                historyData.map((attendance) => (
                  <tr 
                    key={attendance._id} 
                    className={`hover:bg-gray-50 ${attendance.status === 'late' ? 'bg-amber-50' : ''}`}
                  >
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {formatDate(attendance.date)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {attendance.clockIn?.time ? formatTime(attendance.clockIn.time) : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {attendance.clockOut?.time ? formatTime(attendance.clockOut.time) : '-'}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {attendance.workDuration ? (
                        <div className="space-y-1">
                          <div className="font-medium text-gray-900">
                            {attendance.workDuration.formattedDuration || calculateWorkHours(attendance.clockIn?.time, attendance.clockOut?.time)}
                          </div>
                          {attendance.workDuration.isMinimumDurationMet === false && (
                            <div className="text-xs text-red-600">
                              Short by {attendance.workDuration.durationShortfall?.toFixed(1)}h
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-900">
                          {calculateWorkHours(attendance.clockIn?.time, attendance.clockOut?.time)}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(attendance?.status)}`}>
                        {getStatusDisplay(attendance?.status)}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {attendance.shiftDetails?.lateMinutes ? (
                        <span className="text-amber-600 font-medium">
                          {attendance.shiftDetails.lateMinutes} min
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm">
                      {attendance.workDuration ? (
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          attendance.workDuration.isMinimumDurationMet
                            ? 'bg-green-100 text-green-800'
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {attendance.workDuration.isMinimumDurationMet ? '✓ 9+ hours' : '✗ < 9 hours'}
                        </span>
                      ) : attendance.status === 'incomplete_shift' ? (
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
                          ✗ Incomplete
                        </span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="px-6 py-8 text-center text-gray-500">
                    {showLateOnly ? 'No late arrivals found' : 'No attendance records found'}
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

export default EmployeeAttendanceView;
