import React from 'react';
import { useQuery } from 'react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  UsersIcon,
  ClockIcon,
  CalendarIcon,
  CurrencyDollarIcon,
  BriefcaseIcon,
  ChartBarIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon
} from '@heroicons/react/24/outline';
import { employeeAPI, attendanceAPI, leaveAPI, payrollAPI } from '../services/api';

const Dashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?._id;

  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery(
    'dashboard-stats',
    async () => {
      console.log('Dashboard: Fetching stats...');
      
      try {
        const results = await Promise.allSettled([
          employeeAPI.getStats(),
          attendanceAPI.getStats(),
          attendanceAPI.getToday(),
          leaveAPI.getStats(),
          payrollAPI.getStats()
        ]);

        console.log('Dashboard: API results:', results);
        
        // Debug leave stats specifically
        const leaveStatsResult = results[3];
        console.log('Dashboard: Leave stats API result:', {
          status: leaveStatsResult.status,
          value: leaveStatsResult.status === 'fulfilled' ? leaveStatsResult.value : null,
          reason: leaveStatsResult.status === 'rejected' ? leaveStatsResult.reason : null
        });

        const finalStats = {
          employees: results[0].status === 'fulfilled' ? results[0].value?.data?.stats || {} : { total: 0 },
          attendance: results[1].status === 'fulfilled' ? results[1].value?.data?.stats || {} : { present: 0, absent: 0, late: 0, onLeave: 0 },
          todayAttendance: results[2].status === 'fulfilled' ? results[2].value?.data?.attendances || [] : [],
          leave: results[3].status === 'fulfilled' ? results[3].value?.data?.stats || {} : { byStatus: { pending: 0, approved: 0, rejected: 0 }, totalDays: 0 },
          payroll: results[4].status === 'fulfilled' ? results[4].value?.data?.stats || {} : { byStatus: { processed: 0 } }
        };

        console.log('Dashboard: Final stats:', finalStats);
        console.log('Dashboard: Leave pending count for display:', finalStats.leave?.byStatus?.pending);
        return finalStats;
      } catch (error) {
        console.error('Dashboard stats error:', error);
        // Return fallback data
        return {
          employees: { total: 0 },
          attendance: { present: 0, absent: 0, late: 0, onLeave: 0 },
          todayAttendance: [],
          leave: { byStatus: { pending: 0, approved: 0, rejected: 0 }, totalDays: 0 },
          payroll: { byStatus: { processed: 0 } }
        };
      }
    },
    {
      staleTime: 5 * 60 * 1000, // 5 minutes
      retry: 2,
      retryDelay: 1000,
      onError: (error) => {
        console.error('Dashboard query failed:', error);
      }
    }
  );

  console.log('Dashboard: Component rendering', { userId, user, statsLoading, statsError });

  // Add more debugging
  if (!user) {
    console.log('Dashboard: No user found in auth context');
  }
  if (!userId) {
    console.log('Dashboard: No userId found');
  }

  // Get today's attendance for current user
  const { data: todayAttendance } = useQuery(
    ['todayAttendance', userId, new Date().toISOString().slice(0, 10)],
    async () => {
      try {
        const response = await attendanceAPI.getToday();
        console.log('Dashboard: Today attendance response:', response);
        return response.attendances?.[0] || null;
      } catch (error) {
        console.error('Failed to fetch today attendance:', error);
        return null;
      }
    },
    {
      refetchInterval: 30000, // Refetch every 30 seconds
      cacheTime: 0,
      staleTime: 0,
      enabled: !!userId,
      onError: (error) => {
        console.error('Today attendance query failed:', error);
      }
    }
  );

  // Get current month's late arrival summary
  const { data: lateSummary } = useQuery(
    ['lateArrivalSummary', userId, new Date().toISOString().slice(0, 7)],
    async () => {
      try {
        const response = await attendanceAPI.getEmployeeLateArrivalSummary(userId);
        return response;
      } catch (error) {
        console.error('Failed to fetch late arrival summary:', error);
        return { summary: { lateArrivals: 0, maxAllowedLatePerMonth: 3, remainingLateEntries: 3, salaryDeductionApplied: 0 } };
      }
    },
    {
      refetchInterval: 60000, // Refetch every minute
      cacheTime: 0,
      staleTime: 0,
      enabled: !!userId && userId !== 'anonymous' && userId !== 'dev-user', // Disable for dev user
      onError: (error) => {
        console.error('Late arrival summary query failed:', error);
      }
    }
  );

  // Fallback mock data for testing
  const mockStats = {
    employees: { total: 6, active: 6, inactive: 0 },
    attendance: { present: 51, absent: 0, late: 11, onLeave: 0 },
    leave: { byStatus: { pending: 3, approved: 17, rejected: 1 }, totalDays: 74 },
    payroll: { byStatus: { processed: 6, paid: 0 } }
  };

  const displayStats = stats || mockStats;

  const statCards = [
    {
      name: 'Total Employees',
      value: displayStats?.employees?.total || 0,
      icon: UsersIcon,
      color: 'bg-blue-500',
      change: '+2.5%',
      changeType: 'positive',
      clickable: false
    },
    // {
    //   name: 'Present Today',
    //   value: stats?.todayAttendance?.filter(a => a.status === 'present').length || 0,
    //   icon: ClockIcon,
    //   color: 'bg-green-500',
    //   change: '+1.2%',
    //   changeType: 'positive',
    //   clickable: true,
    //   path: '/attendance/details?filter=today&status=present'
    // },
    {
      name: 'Leave Requests',
      value: displayStats?.leave?.byStatus?.pending || 0,
      icon: CalendarIcon,
      color: 'bg-yellow-500',
      change: '+0.8%',
      changeType: 'positive',
      clickable: true,
      path: '/leave?view=pending-approvals'
    },
    {
      name: 'Payroll Processed',
      value: displayStats?.payroll?.byStatus?.processed || 0,
      icon: CurrencyDollarIcon,
      color: 'bg-purple-500',
      change: '+3.1%',
      changeType: 'positive',
      clickable: false
    }
  ];

  if (statsLoading) {
    console.log('Dashboard: Showing loading state');
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (statsError) {
    console.log('Dashboard: Showing error state', statsError);
    return (
      <div className="flex flex-col items-center justify-center h-64 p-8">
        <div className="text-red-500 mb-4">
          <ExclamationTriangleIcon className="h-16 w-16 mx-auto" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Dashboard Loading Error</h2>
        <p className="text-gray-600 text-center mb-4">
          Unable to load dashboard data. Please check your connection and try again.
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

  console.log('Dashboard: Rendering main content with stats:', stats);

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-2 text-gray-600">Welcome to your HR Management Dashboard</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {statCards.map((stat) => (
          <div
            key={stat.name}
            className={`bg-white rounded-lg shadow p-6 transition-all duration-200 ${
              stat.clickable 
                ? 'cursor-pointer hover:shadow-lg hover:scale-105 border-2 border-transparent hover:border-blue-200' 
                : ''
            }`}
            onClick={() => stat.clickable && navigate(stat.path)}
          >
            <div className="flex items-center">
              <div className={`flex-shrink-0 ${stat.color} rounded-md p-3`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    {stat.name}
                  </dt>
                  <dd className="flex items-baseline">
                    <div className="text-2xl font-semibold text-gray-900">
                      {stat.value}
                    </div>
                    <div className={`ml-2 flex items-baseline text-sm font-semibold ${
                      stat.changeType === 'positive' ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {stat.change}
                    </div>
                  </dd>
                </dl>
              </div>
            </div>
            {stat.clickable && (
              <div className="mt-3 text-xs text-blue-600 font-medium">
                Click to view details →
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Personal Attendance Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Today's Attendance Status */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Today's Attendance</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500">Status</span>
              <div className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm font-medium ${
                todayAttendance?.clockIn?.time && !todayAttendance?.clockOut?.time
                  ? 'bg-green-100 text-green-800'
                  : 'bg-gray-100 text-gray-800'
              }`}>
                {todayAttendance?.clockIn?.time && !todayAttendance?.clockOut?.time ? (
                  <>
                    <CheckCircleIcon className="h-4 w-4" />
                    <span>Clocked In</span>
                  </>
                ) : (
                  <>
                    <XCircleIcon className="h-4 w-4" />
                    <span>Not Clocked In</span>
                  </>
                )}
              </div>
            </div>

            {todayAttendance?.clockIn?.time && (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">Clock In</span>
                  <span className="text-sm font-medium text-gray-900">
                    {new Date(todayAttendance.clockIn.time).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>

                {todayAttendance?.status === 'late' && (
                  <div className="flex items-center text-amber-600 text-sm">
                    <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
                    <span>Late by {todayAttendance.shiftDetails?.lateMinutes || 0} min</span>
                  </div>
                )}

                {todayAttendance?.clockOut?.time && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">Clock Out</span>
                    <span className="text-sm font-medium text-gray-900">
                      {new Date(todayAttendance.clockOut.time).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                )}

                {todayAttendance?.totalHours && (
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-500">Total Hours</span>
                    <span className="text-sm font-medium text-gray-900">
                      {todayAttendance.totalHours.toFixed(2)}h
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Late Arrival Tracking */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Late Arrival Status</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">This Month</span>
              <span className={`text-sm font-medium ${
                (lateSummary?.summary?.lateArrivals || 0) >= 3 ? 'text-red-600' : 'text-gray-900'
              }`}>
                {lateSummary?.summary?.lateArrivals || 0} / {lateSummary?.summary?.maxAllowedLatePerMonth || 3}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Remaining</span>
              <span className={`text-sm font-medium ${
                (lateSummary?.summary?.remainingLateEntries || 3) <= 1 ? 'text-red-600' : 'text-green-600'
              }`}>
                {lateSummary?.summary?.remainingLateEntries || 3}
              </span>
            </div>

            {(lateSummary?.summary?.salaryDeductionApplied || 0) > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-md p-3">
                <div className="flex items-center text-red-800 text-sm">
                  <ExclamationTriangleIcon className="h-4 w-4 mr-2" />
                  <span className="font-medium">Salary Deduction Applied</span>
                </div>
                <div className="mt-1 text-red-700 text-sm">
                  ${lateSummary.summary.totalDeductionAmount?.toFixed(2) || '0.00'} deducted this month
                </div>
              </div>
            )}

            {(lateSummary?.summary?.remainingLateEntries || 3) <= 1 && (
              <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
                <div className="flex items-center text-amber-800 text-sm">
                  <ExclamationTriangleIcon className="h-4 w-4 mr-2" />
                  <span className="font-medium">Warning</span>
                </div>
                <div className="mt-1 text-amber-700 text-sm">
                  Only {lateSummary?.summary?.remainingLateEntries || 0} late entry left this month!
                </div>
              </div>
            )}

            <button
              onClick={() => navigate('/attendance')}
              className="w-full mt-2 px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors"
            >
              View Attendance History
            </button>
          </div>
        </div>

        {/* Working Hours Info */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Working Hours</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Office Hours</span>
              <span className="text-sm font-medium text-gray-900">7:00 PM - 4:00 AM</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Grace Period</span>
              <span className="text-sm font-medium text-gray-900">15 minutes</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Max Late/Month</span>
              <span className="text-sm font-medium text-gray-900">3 entries</span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Deduction</span>
              <span className="text-sm font-medium text-red-600">50% daily salary</span>
            </div>

            <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-md">
              <div className="text-blue-800 text-sm">
                <strong>Policy:</strong> After 3 late arrivals, 50% daily salary deduction applies to all days for the remainder of the month.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Charts and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Overview */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Attendance Overview</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Present</span>
              <span className="text-sm font-medium text-green-600">
                {displayStats?.attendance?.present || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Absent</span>
              <span className="text-sm font-medium text-red-600">
                {displayStats?.attendance?.absent || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Late</span>
              <span className="text-sm font-medium text-yellow-600">
                {displayStats?.attendance?.late || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">On Leave</span>
              <span className="text-sm font-medium text-blue-600">
                {displayStats?.attendance?.onLeave || 0}
              </span>
            </div>
          </div>
        </div>

        {/* Leave Balance */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Leave Statistics</h3>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Pending Requests</span>
              <span className="text-sm font-medium text-yellow-600">
                {displayStats?.leave?.byStatus?.pending || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Approved</span>
              <span className="text-sm font-medium text-green-600">
                {displayStats?.leave?.byStatus?.approved || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Rejected</span>
              <span className="text-sm font-medium text-red-600">
                {displayStats?.leave?.byStatus?.rejected || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-500">Total Days This Month</span>
              <span className="text-sm font-medium text-blue-600">
                {displayStats?.leave?.totalDays || 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mt-8">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Quick Actions</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button className="p-4 bg-white rounded-lg shadow hover:shadow-md transition-shadow">
            <ClockIcon className="h-8 w-8 text-blue-500 mb-2" />
            <p className="text-sm font-medium text-gray-900">Clock In/Out</p>
          </button>
          <button className="p-4 bg-white rounded-lg shadow hover:shadow-md transition-shadow">
            <CalendarIcon className="h-8 w-8 text-green-500 mb-2" />
            <p className="text-sm font-medium text-gray-900">Request Leave</p>
          </button>
          <button className="p-4 bg-white rounded-lg shadow hover:shadow-md transition-shadow">
            <UsersIcon className="h-8 w-8 text-purple-500 mb-2" />
            <p className="text-sm font-medium text-gray-900">View Team</p>
          </button>
          <button className="p-4 bg-white rounded-lg shadow hover:shadow-md transition-shadow">
            <CurrencyDollarIcon className="h-8 w-8 text-yellow-500 mb-2" />
            <p className="text-sm font-medium text-gray-900">View Payslip</p>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
