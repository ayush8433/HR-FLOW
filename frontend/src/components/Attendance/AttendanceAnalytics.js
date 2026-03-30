import React, { useState, useEffect, useCallback } from 'react';
import { adminAttendanceAPI } from '../../services/api';
import { safeSerialize } from '../../utils/safeErrorUtils';

const AttendanceAnalytics = ({ filters, onFilterChange }) => {
  console.log('🔍 [COMPONENT_DEBUG] AttendanceAnalytics component mounted with filters:', safeSerialize(filters));
  const [analyticsData, setAnalyticsData] = useState(null);
  const [trendsData, setTrendsData] = useState(null);
  const [lateArrivalsData, setLateArrivalsData] = useState([]);
  const [absencePatternsData, setAbsencePatternsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  const fetchAnalyticsData = useCallback(async () => {
    try {
      setLoading(true);
      const [analytics, trends, lateArrivals, absencePatterns] = await Promise.all([
        adminAttendanceAPI.getAnalytics(filters),
        adminAttendanceAPI.getTrends(filters),
        adminAttendanceAPI.getLateArrivals(filters),
        adminAttendanceAPI.getAbsencePatterns(filters)
      ]);

      setAnalyticsData(analytics.data || analytics);
      setTrendsData(trends.data || trends);
      setLateArrivalsData(lateArrivals.data || lateArrivals);
      setAbsencePatternsData(absencePatterns.data || absencePatterns);
      
      // Debug: Log late arrivals data structure
      console.log('🚀 [LATE_ARRIVALS_DEBUG] Raw response:', lateArrivals);
      console.log('🚀 [LATE_ARRIVALS_DEBUG] Processed data:', lateArrivals.data || lateArrivals);
      console.log('🚀 [LATE_ARRIVALS_DEBUG] EmployeeAnalytics length:', (lateArrivals.data || lateArrivals)?.employeeAnalytics?.length);
      console.log('🚀 [LATE_ARRIVALS_DEBUG] OverallSummary:', (lateArrivals.data || lateArrivals)?.overallSummary);
      setError(null);
    } catch (err) {
      console.error('Analytics fetch error:', err);
      console.error('Error response:', err.response);
      console.error('🚨 [LATE_ARRIVALS_ERROR] Failed to fetch late arrivals:', err);
      setError('Failed to fetch analytics data. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAnalyticsData();
  }, [fetchAnalyticsData]);

  const renderOverviewTab = () => {
    if (!analyticsData) return null;

    return (
      <div className="space-y-6">
        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-blue-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Avg Attendance Rate</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {analyticsData.overall?.attendanceRate || 0}%
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-green-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Avg Work Hours</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {analyticsData.overall?.averageHoursPerDay?.toFixed(1) || 0}h
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-yellow-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Late Arrivals</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {analyticsData.overall?.lateDays ? ((analyticsData.overall.lateDays / analyticsData.overall.totalAttendances) * 100).toFixed(1) : 0}%
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <div className="flex-shrink-0 bg-red-100 rounded-lg p-3">
                <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Absenteeism Rate</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {analyticsData.overall?.absentDays ? ((analyticsData.overall.absentDays / analyticsData.overall.totalAttendances) * 100).toFixed(1) : 0}%
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Department Performance */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Department Performance</h3>
          <div className="space-y-4">
            {analyticsData.departmentAnalytics?.map((dept) => (
              <div key={dept.department} className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-gray-700">{dept.department}</span>
                    <span className="text-sm text-gray-500">{dept.attendanceRate}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${
                        dept.attendanceRate >= 90 ? 'bg-green-600' :
                        dept.attendanceRate >= 70 ? 'bg-yellow-600' : 'bg-red-600'
                      }`}
                      style={{ width: `${dept.attendanceRate}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderTrendsTab = () => {
    if (!trendsData) return null;

    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Attendance Trends (Last 30 Days)</h3>
          <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
            <div className="text-center">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <p className="mt-2 text-sm text-gray-500">Chart visualization would be integrated here</p>
              <p className="text-xs text-gray-400 mt-1">Consider using Chart.js or Recharts for data visualization</p>
            </div>
          </div>
          
          {/* Trend Summary */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <p className="text-sm text-green-600 font-medium">Best Day</p>
              <p className="text-lg font-semibold text-green-900">
                {trendsData.bestDay?.date || 'N/A'}
              </p>
              <p className="text-sm text-green-600">
                {trendsData.trends?.length > 0 ? Math.max(...trendsData.trends.map(t => t.attendanceRate || 0)).toFixed(1) : 0}%
              </p>
            </div>
            <div className="text-center p-4 bg-red-50 rounded-lg">
              <p className="text-sm text-red-600 font-medium">Worst Day</p>
              <p className="text-lg font-semibold text-red-900">
                {trendsData.worstDay?.date || 'N/A'}
              </p>
              <p className="text-sm text-red-600">
                {trendsData.trends?.length > 0 ? Math.min(...trendsData.trends.map(t => t.attendanceRate || 0)).toFixed(1) : 0}%
              </p>
            </div>
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-600 font-medium">Average</p>
              <p className="text-lg font-semibold text-blue-900">
                {trendsData.trends?.length > 0 ? (trendsData.trends.reduce((sum, t) => sum + (t.attendanceRate || 0), 0) / trendsData.trends.length).toFixed(1) : 0}%
              </p>
              <p className="text-sm text-blue-600">Last 30 days</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderLateArrivalsTab = () => {
    console.log('🔍 [TAB_DEBUG] renderLateArrivalsTab called');
    // Debug: Log current data state
    console.log('🔍 [RENDER_DEBUG] lateArrivalsData:', lateArrivalsData);
    console.log('🔍 [RENDER_DEBUG] employeeAnalytics:', lateArrivalsData?.employeeAnalytics);
    console.log('🔍 [RENDER_DEBUG] employeeAnalytics length:', lateArrivalsData?.employeeAnalytics?.length);
    
    // Handle different possible data structures
    const employeeData = lateArrivalsData?.employeeAnalytics || lateArrivalsData || [];
    const hasData = Array.isArray(employeeData) && employeeData.length > 0;
    
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Frequent Late Arrivals</h3>
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading late arrival data...</p>
            </div>
          ) : hasData ? (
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
                      Late Count
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Total Late Minutes
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Avg Late Time
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Deduction Applied
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {employeeData.map((employee, index) => {
                    // Handle both nested and flat employee structures
                    const empInfo = employee.employee || employee;
                    return (
                      <tr key={employee._id || index} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">
                            {empInfo?.firstName} {empInfo?.lastName}
                          </div>
                          <div className="text-sm text-gray-500">{empInfo?.employeeId}</div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {empInfo?.department || 'Not Assigned'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {employee.totalLateArrivals || 0}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {employee.totalLateMinutes || 0} mins
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {employee.averageLateMinutes || 0} mins
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            (employee.salaryDeductionApplied || 0) > 0 ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                          }`}>
                            {(employee.salaryDeductionApplied || 0) > 0 ? `$${employee.totalDeductionAmount || 0}` : 'None'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="mt-2 text-sm font-medium text-gray-900">No late arrival data found</h3>
              <p className="mt-1 text-sm text-gray-500">
                {lateArrivalsData ? 'No employees have late arrivals in the selected period.' : 'Failed to load late arrival data. Please try refreshing.'}
              </p>
              <button
                onClick={() => window.location.reload()}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                Refresh Data
              </button>
            </div>
          )}
        </div>
        
        {/* Summary Statistics */}
        {lateArrivalsData?.overallSummary && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-sm font-medium text-gray-500">Total Late Arrivals</div>
              <div className="text-2xl font-semibold text-gray-900">
                {lateArrivalsData.overallSummary.totalLateArrivals || 0}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-sm font-medium text-gray-500">Total Late Minutes</div>
              <div className="text-2xl font-semibold text-gray-900">
                {lateArrivalsData.overallSummary.totalLateMinutes || 0}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-sm font-medium text-gray-500">Employees Affected</div>
              <div className="text-2xl font-semibold text-gray-900">
                {lateArrivalsData.overallSummary.employeeCount || 0}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <div className="text-sm font-medium text-gray-500">Avg Late Per Employee</div>
              <div className="text-2xl font-semibold text-gray-900">
                {lateArrivalsData.overallSummary.averageLatePerEmployee || 0}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderAbsencePatternsTab = () => {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Absence Patterns</h3>
          {absencePatternsData.dayOfWeekPatterns?.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {absencePatternsData.dayOfWeekPatterns.map((pattern, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-gray-900">{pattern.dayName}</h4>
                    <span className="text-sm text-gray-500">{pattern.totalAbsences} occurrences</span>
                  </div>
                  <div className="text-sm text-gray-600">
                    <p>Full-day absences: {pattern.fullDayAbsences}, Half-day absences: {pattern.halfDayAbsences}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No absence patterns detected
            </div>
          )}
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
    <div className="space-y-6">
      {console.log(' [RENDER_MAIN] Active tab:', safeSerialize(activeTab))}
      {console.log(' [RENDER_MAIN] Component state:', safeSerialize({ loading, error, hasLateArrivalsData: !!lateArrivalsData }))}
      
      {/* Filters */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex space-x-4">
          <select
            value={filters.dateRange}
            onChange={(e) => onFilterChange({ dateRange: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="week">Last 7 Days</option>
            <option value="month">Last 30 Days</option>
            <option value="quarter">Last 3 Months</option>
            <option value="year">Last Year</option>
          </select>

          <select
            value={filters.department}
            onChange={(e) => onFilterChange({ department: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Departments</option>
            <option value="engineering">Engineering</option>
            <option value="sales">Sales</option>
            <option value="hr">Human Resources</option>
            <option value="finance">Finance</option>
            <option value="marketing">Marketing</option>
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px">
            {[
              { id: 'overview', label: 'Overview', icon: '📊' },
              { id: 'trends', label: 'Trends', icon: '📈' },
              { id: 'late-arrivals', label: 'Late Arrivals', icon: '⏰' },
              { id: 'absence-patterns', label: 'Absence Patterns', icon: '🔍' },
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
          {activeTab === 'overview' && renderOverviewTab()}
          {activeTab === 'trends' && renderTrendsTab()}
          {activeTab === 'late-arrivals' && renderLateArrivalsTab()}
          {activeTab === 'absence-patterns' && renderAbsencePatternsTab()}
        </div>
      </div>
    </div>
  );
};

export default AttendanceAnalytics;
