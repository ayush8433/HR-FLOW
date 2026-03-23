import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Calendar, Download, Filter } from 'lucide-react';
import { attendanceAPI } from '../../services/api';

const MonthlyCalendar = () => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [calendarData, setCalendarData] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [employees, setEmployees] = useState([]);
  const [viewMode, setViewMode] = useState('month'); // month, week

  useEffect(() => {
    fetchCalendarData();
  }, [currentDate, selectedEmployee]);

  const fetchCalendarData = async () => {
    setLoading(true);
    try {
      const params = {
        year: currentDate.getFullYear(),
        month: currentDate.getMonth() + 1,
      };
      
      if (selectedEmployee) {
        params.employeeId = selectedEmployee;
      }

      const response = await attendanceAPI.getCalendar(params);
      setCalendarData(response.calendar || []);
      setSummary(response.summary);
    } catch (error) {
      console.error('Error fetching calendar data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    
    // Add empty cells for days before month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }
    
    // Add all days of the month
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    
    return days;
  };

  const getAttendanceForDate = (day) => {
    const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return calendarData.find(item => item.date === dateStr);
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'present':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'absent':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'late':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'half-day':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      case 'holiday':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'leave':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'present':
        return '✓';
      case 'absent':
        return '✗';
      case 'late':
        return '⏰';
      case 'half-day':
        return '◐';
      case 'holiday':
        return '🏖️';
      case 'leave':
        return '📋';
      default:
        return '';
    }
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

  const exportCalendar = async (format = 'json') => {
    try {
      const params = {
        year: currentDate.getFullYear(),
        month: currentDate.getMonth() + 1,
        format,
        employeeId: selectedEmployee || undefined
      };

      if (format === 'excel') {
        const response = await attendanceAPI.exportCalendar(params);
        // Create download link
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `attendance-${currentDate.getFullYear()}-${currentDate.getMonth() + 1}.xlsx`);
        document.body.appendChild(link);
        link.click();
        link.remove();
      } else {
        const data = {
          calendar: calendarData,
          summary,
          period: {
            year: currentDate.getFullYear(),
            month: currentDate.getMonth() + 1
          }
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `attendance-${currentDate.getFullYear()}-${currentDate.getMonth() + 1}.json`);
        document.body.appendChild(link);
        link.click();
        link.remove();
      }
    } catch (error) {
      console.error('Error exporting calendar:', error);
    }
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const days = getDaysInMonth(currentDate);

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="bg-white rounded-lg shadow-lg">
        {/* Header */}
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold text-gray-800">Attendance Calendar</h2>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => exportCalendar('json')}
                className="flex items-center space-x-2 px-3 py-2 text-sm bg-gray-600 text-white rounded hover:bg-gray-700"
              >
                <Download className="w-4 h-4" />
                <span>Export JSON</span>
              </button>
              <button
                onClick={() => exportCalendar('excel')}
                className="flex items-center space-x-2 px-3 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700"
              >
                <Download className="w-4 h-4" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => navigateMonth('prev')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <h3 className="text-xl font-semibold text-gray-700">
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h3>
              <button
                onClick={() => navigateMonth('next')}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Employee Filter */}
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={selectedEmployee}
                onChange={(e) => setSelectedEmployee(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Employees</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        {summary && (
          <div className="p-6 border-b border-gray-200">
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-gray-800">{summary.totalDays}</div>
                <div className="text-sm text-gray-600">Total Days</div>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <div className="text-2xl font-bold text-green-800">{summary.presentDays}</div>
                <div className="text-sm text-green-600">Present</div>
              </div>
              <div className="text-center p-3 bg-red-50 rounded-lg">
                <div className="text-2xl font-bold text-red-800">{summary.absentDays}</div>
                <div className="text-sm text-red-600">Absent</div>
              </div>
              <div className="text-center p-3 bg-yellow-50 rounded-lg">
                <div className="text-2xl font-bold text-yellow-800">{summary.lateDays}</div>
                <div className="text-sm text-yellow-600">Late</div>
              </div>
              <div className="text-center p-3 bg-orange-50 rounded-lg">
                <div className="text-2xl font-bold text-orange-800">{summary.halfDays}</div>
                <div className="text-sm text-orange-600">Half Day</div>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-800">{summary.totalHours.toFixed(1)}</div>
                <div className="text-sm text-blue-600">Total Hours</div>
              </div>
            </div>
          </div>
        )}

        {/* Calendar Grid */}
        <div className="p-6">
          {loading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {/* Week day headers */}
              {weekDays.map(day => (
                <div key={day} className="text-center text-sm font-semibold text-gray-700 p-2">
                  {day}
                </div>
              ))}
              
              {/* Calendar days */}
              {days.map((day, index) => {
                const attendance = day ? getAttendanceForDate(day) : null;
                const isToday = day === new Date().getDate() && 
                               currentDate.getMonth() === new Date().getMonth() &&
                               currentDate.getFullYear() === new Date().getFullYear();
                
                return (
                  <div
                    key={index}
                    className={`
                      min-h-[80px] p-2 border rounded-lg
                      ${day ? 'hover:bg-gray-50 cursor-pointer' : ''}
                      ${isToday ? 'bg-blue-50 border-blue-300' : 'border-gray-200'}
                      ${attendance ? getStatusColor(attendance.status) : ''}
                    `}
                  >
                    {day && (
                      <>
                        <div className="text-sm font-medium mb-1">
                          {day}
                          {isToday && <span className="ml-1 text-blue-600">•</span>}
                        </div>
                        {attendance && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs">
                                {getStatusIcon(attendance.status)}
                              </span>
                              <span className="text-xs font-medium capitalize">
                                {attendance.status}
                              </span>
                            </div>
                            {attendance.totalHours && (
                              <div className="text-xs">
                                {attendance.totalHours.toFixed(1)}h
                              </div>
                            )}
                            {attendance.isLate && (
                              <div className="text-xs text-red-600">
                                +{attendance.lateMinutes}m
                              </div>
                            )}
                            {attendance.riskScore > 50 && (
                              <div className="text-xs text-orange-600">
                                ⚠️ Risk: {attendance.riskScore}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Legend */}
        <div className="p-6 border-t border-gray-200">
          <h4 className="text-sm font-semibold text-gray-700 mb-3">Legend</h4>
          <div className="flex flex-wrap gap-4 text-xs">
            <div className="flex items-center space-x-2">
              <span className="w-4 h-4 bg-green-100 border border-green-200 rounded"></span>
              <span>Present</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-4 h-4 bg-red-100 border border-red-200 rounded"></span>
              <span>Absent</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-4 h-4 bg-yellow-100 border border-yellow-200 rounded"></span>
              <span>Late</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-4 h-4 bg-orange-100 border border-orange-200 rounded"></span>
              <span>Half Day</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-4 h-4 bg-blue-100 border border-blue-200 rounded"></span>
              <span>Holiday</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-4 h-4 bg-purple-100 border border-purple-200 rounded"></span>
              <span>Leave</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MonthlyCalendar;
