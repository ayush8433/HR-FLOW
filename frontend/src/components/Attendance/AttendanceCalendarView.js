import React, { useState, useEffect, useCallback } from 'react';
import { adminAttendanceAPI } from '../../services/api';
import AdvancedSearch from '../Shared/AdvancedSearch';

const AttendanceCalendarView = ({ filters: initialFilters, onFilterChange, onEmployeeSelect }) => {
  const [calendarData, setCalendarData] = useState([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [dateAttendance, setDateAttendance] = useState([]);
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

  const fetchCalendarData = useCallback(async () => {
    try {
      setLoading(true);
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      
      console.log('Fetching calendar data for:', { year, month: month + 1 });
      
      const params = {
        year,
        month: month + 1,
        department: initialFilters.department,
        search: searchInput
      };
      
      // Remove empty values
      Object.keys(params).forEach(key => {
        if (!params[key] || params[key] === 'all') {
          delete params[key];
        }
      });
      
      const response = await adminAttendanceAPI.getMonthlyAttendance(params);
      
      // Handle response structure more robustly
      const data = response.data?.calendar || response.calendar || [];
      setCalendarData(data);
      
      console.log('🗓️ [CALENDAR_DEBUG] API Response:', { 
        responseStructure: Object.keys(response),
        calendarDataLength: data.length,
        sampleData: data.slice(0, 2)
      });
      
      // Debug: Show unique dates in the data
      const uniqueDates = [...new Set(data.map(item => item.date))];
      console.log('🗓️ [CALENDAR_DEBUG] Available dates in calendar data:', uniqueDates);
      
      // Check if today's data exists
      const today = new Date();
      const todayStr = today.getFullYear() + '-' + 
                      String(today.getMonth() + 1).padStart(2, '0') + '-' + 
                      String(today.getDate()).padStart(2, '0');
      
      const todayData = data.filter(item => item.date === todayStr);
      console.log('🗓️ [CALENDAR_DEBUG] Today\'s data (' + todayStr + '):', todayData.length, 'records');
      todayData.forEach(record => {
        console.log('  -', record.employee?.name || 'Unknown', '| Status:', record.status, '| Date:', record.date);
      });
      
      setError(null);
    } catch (err) {
      console.error('Calendar fetch error:', err);
      console.error('Error response:', err.response);
      const errorMessage = err.response?.data?.message || err.message || 'Failed to fetch calendar data. Please check your connection and try again.';
      setError(errorMessage);
      setCalendarData([]);
    } finally {
      setLoading(false);
    }
  }, [currentDate, initialFilters.department, searchInput]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  const fetchDateAttendance = async (date) => {
    try {
      const params = {
        startDate: date.toISOString().split('T')[0],
        endDate: date.toISOString().split('T')[0],
        department: initialFilters.department,
        search: searchInput
      };
      
      // Remove empty values
      Object.keys(params).forEach(key => {
        if (!params[key] || params[key] === 'all') {
          delete params[key];
        }
      });
      
      const response = await adminAttendanceAPI.getDateRangeAttendance(params);
      const attendance = response.data?.attendance || response.attendance || [];
      setDateAttendance(attendance);
    } catch (err) {
      console.error('Date attendance fetch error:', err);
      // Show empty state instead of falling back to mock data
      setDateAttendance([]);
    }
  };

  const handleDateClick = (date) => {
    setSelectedDate(date);
    fetchDateAttendance(date);
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }
    return days;
  };

  const isWorkingDay = (date) => {
    if (!date) return false;
    
    // Check if it's a weekday (Monday-Friday)
    const dayOfWeek = date.getDay();
    const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
    
    // For now, we'll consider weekdays as working days
    // TODO: Add holiday checking logic here when holidays are implemented
    
    return isWeekday;
  };

  const getAttendanceDataForDate = (date) => {
    if (!date) return null;
    // Use local date formatting to avoid timezone issues
    const dateStr = date.getFullYear() + '-' + 
                   String(date.getMonth() + 1).padStart(2, '0') + '-' + 
                   String(date.getDate()).padStart(2, '0');
    
    // Debug logging for today's date
    const today = new Date();
    const todayStr = today.getFullYear() + '-' + 
                    String(today.getMonth() + 1).padStart(2, '0') + '-' + 
                    String(today.getDate()).padStart(2, '0');
    
    if (dateStr === todayStr) {
      console.log('🗓️ [CALENDAR_DEBUG] Today check:', {
        today: todayStr,
        calendarDate: dateStr,
        calendarDateObj: date.toISOString().split('T')[0],
        matchingRecords: calendarData.filter(data => data.date === dateStr).length
      });
    }
    
    // Get all records for this date and aggregate them
    const dayRecords = calendarData.filter(data => data.date === dateStr);
    
    // If no records exist for this date, check if it should be a working day
    if (dayRecords.length === 0) {
      if (isWorkingDay(date)) {
        // This is a working day with no attendance records = absent
        console.log('🗓️ [CALENDAR_DEBUG] Working day with no records detected as absent:', dateStr);
        return {
          date: dateStr,
          present: 0,
          absent: 1, // Mark as absent
          late: 0,
          halfDay: 0,
          onLeave: 0,
          totalHours: 0,
          overtimeHours: 0,
          employees: [],
          isAbsentDueToNoRecords: true // Flag to indicate this is calculated absent
        };
      } else {
        // Weekend/holiday with no records = no data (gray)
        return null;
      }
    }
    
    // Aggregate the data for the day
    const aggregated = dayRecords.reduce((acc, record) => {
      if (!acc) {
        return {
          date: record.date,
          present: record.status === 'present' ? 1 : 0,
          absent: record.status === 'absent' ? 1 : 0,
          late: record.status === 'late' ? 1 : 0,
          halfDay: record.status === 'half-day' ? 1 : 0,
          onLeave: 0,
          totalHours: record.totalHours || 0,
          overtimeHours: record.overtimeHours || 0,
          employees: [record.employee]
        };
      }
      
      acc.present += record.status === 'present' ? 1 : 0;
      acc.absent += record.status === 'absent' ? 1 : 0;
      acc.late += record.status === 'late' ? 1 : 0;
      acc.halfDay += record.status === 'half_day' ? 1 : 0;
      acc.totalHours += record.totalHours || 0;
      acc.overtimeHours += record.overtimeHours || 0;
      if (record.employee) {
        acc.employees.push(record.employee);
      }
      
      return acc;
    }, null);
    
    return aggregated;
  };

  const getStatusColor = (stats) => {
    if (!stats) return 'bg-gray-100';
    
    // Special case: working day with no records (calculated absent)
    if (stats.isAbsentDueToNoRecords) {
      return 'bg-red-100';
    }
    
    const total = stats.present + stats.absent + stats.late + stats.halfDay + stats.onLeave;
    if (total === 0) return 'bg-gray-100';
    
    const attendanceRate = (stats.present + stats.halfDay) / total;
    
    if (attendanceRate >= 0.9) return 'bg-green-100';
    if (attendanceRate >= 0.7) return 'bg-yellow-100';
    return 'bg-red-100';
  };

  const getStatusTextColor = (stats) => {
    if (!stats) return 'text-gray-600';
    
    // Special case: working day with no records (calculated absent)
    if (stats.isAbsentDueToNoRecords) {
      return 'text-red-800';
    }
    
    const total = stats.present + stats.absent + stats.late + stats.halfDay + stats.onLeave;
    if (total === 0) return 'text-gray-600';
    
    const attendanceRate = (stats.present + stats.halfDay) / total;
    
    if (attendanceRate >= 0.9) return 'text-green-800';
    if (attendanceRate >= 0.7) return 'text-yellow-800';
    return 'text-red-800';
  };

  const navigateMonth = (direction) => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
  };

  const formatMonth = (date) => {
    const monthYear = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    console.log('🗓️ [CALENDAR_DEBUG] Displaying month/year:', monthYear, 'Date object:', date.toISOString());
    return monthYear;
  };

  const days = getDaysInMonth(currentDate);
  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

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
      {/* Header with Navigation */}
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigateMonth('prev')}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <h2 className="text-xl font-semibold text-gray-900">
            {formatMonth(currentDate)}
          </h2>
          <button
            onClick={() => navigateMonth('next')}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
        
        <div className="flex items-center space-x-4">
          <AdvancedSearch
            onSearch={(term) => setSearchInput(term)}
            onFilterChange={onFilterChange}
            placeholder="Search employee..."
            showFilters={true}
            showHistory={true}
            initialFilters={initialFilters}
            className="flex-1"
            filterOptions={{
              departments: ['all', 'engineering', 'sales', 'hr', 'finance', 'marketing'],
              statuses: ['all'], // Calendar view doesn't need status filter
              dateRanges: ['all'] // Calendar view handles dates differently
            }}
          />
        </div>
      </div>

      {/* Legend */}
      <div className="mb-6 flex items-center space-x-6 text-sm">
        <div className="flex items-center">
          <div className="w-4 h-4 bg-green-100 rounded mr-2"></div>
          <span>Excellent (≥90%)</span>
        </div>
        <div className="flex items-center">
          <div className="w-4 h-4 bg-yellow-100 rounded mr-2"></div>
          <span>Good (70-89%)</span>
        </div>
        <div className="flex items-center">
          <div className="w-4 h-4 bg-red-100 rounded mr-2"></div>
          <span>Poor/Absent (&lt;70% or No Records)</span>
        </div>
        <div className="flex items-center">
          <div className="w-4 h-4 bg-gray-100 rounded mr-2"></div>
          <span>Weekend/Holiday (No Work Expected)</span>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1 mb-6">
        {weekDays.map(day => (
          <div key={day} className="text-center text-sm font-medium text-gray-700 py-2">
            {day}
          </div>
        ))}
        {days.map((date, index) => {
          const attendanceData = getAttendanceDataForDate(date);
          const isSelected = selectedDate && date && 
            date.toDateString() === selectedDate.toDateString();
          const isToday = date && date.toDateString() === new Date().toDateString();
          
          return (
            <div
              key={index}
              onClick={() => date && handleDateClick(date)}
              className={`
                relative p-2 h-24 border rounded-lg cursor-pointer transition-colors
                ${!date ? 'bg-gray-50 cursor-default' : getStatusColor(attendanceData)}
                ${isSelected ? 'ring-2 ring-blue-500' : ''}
                ${isToday ? 'ring-2 ring-orange-500' : ''}
                ${date ? 'hover:opacity-80' : ''}
              `}
            >
              {date && (
                <>
                  <div className="text-sm font-medium mb-1">
                    {date.getDate()}
                  </div>
                  {attendanceData && (
                    <div className={`text-xs ${getStatusTextColor(attendanceData)}`}>
                      {attendanceData.isAbsentDueToNoRecords ? (
                        <div className="text-center">
                          <div>Absent</div>
                          <div className="text-xs opacity-75">No Records</div>
                        </div>
                      ) : (
                        <>
                          <div>P: {attendanceData.present}</div>
                          <div>A: {attendanceData.absent}</div>
                          <div>L: {attendanceData.late}</div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Date Details */}
      {selectedDate && (
        <div className="border-t pt-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Attendance for {selectedDate.toLocaleDateString('en-US', { 
              weekday: 'long', 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric' 
            })}
          </h3>
          
          {dateAttendance.length > 0 ? (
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
                  {dateAttendance.map((attendance) => (
                    <tr key={attendance._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <button
                          onClick={() => onEmployeeSelect(attendance.employee)}
                          className="text-sm font-medium text-blue-600 hover:text-blue-900"
                        >
                          {attendance.employee?.name || 'Unknown Employee'}
                        </button>
                        <div className="text-xs text-gray-500">
                          {attendance.employee?.employeeId || 'N/A'}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {attendance.employee?.department || 'Not Assigned'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {attendance.clockIn ? new Date(attendance.clockIn).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {attendance.clockOut ? new Date(attendance.clockOut).toLocaleTimeString('en-US', {
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : '-'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          attendance.status === 'present' ? 'bg-green-100 text-green-800' :
                          attendance.status === 'absent' ? 'bg-red-100 text-red-800' :
                          attendance.status === 'late' ? 'bg-yellow-100 text-yellow-800' :
                          attendance.status === 'half_day' ? 'bg-blue-100 text-blue-800' :
                          attendance.status === 'on_leave' ? 'bg-purple-100 text-purple-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {typeof attendance?.status === 'string' ? attendance.status.replace('_', ' ').toUpperCase() : 'UNKNOWN'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <button
                          onClick={() => onEmployeeSelect(attendance.employee)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No attendance records found for this date
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AttendanceCalendarView;
