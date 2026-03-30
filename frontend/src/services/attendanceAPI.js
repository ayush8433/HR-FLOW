import api from './api';

const attendanceAPI = {
  // Clock in
  clockIn: async (data) => {
    const response = await api.post('/attendance/clock-in', data);
    return response;
  },

  // Clock out
  clockOut: async (data) => {
    const response = await api.post('/attendance/clock-out', data);
    return response;
  },

  // Validate attendance (pre-validation)
  validateAttendance: async (data) => {
    const response = await api.post('/attendance/validate', data);
    return response;
  },

  // Get today's attendance
  getTodayAttendance: async () => {
    const response = await api.get('/attendance/today');
    return response;
  },

  // Get attendance history
  getAttendanceHistory: async (params = {}) => {
    const response = await api.get('/attendance/history', { params });
    return response;
  },

  // Get attendance calendar
  getAttendanceCalendar: async (params = {}) => {
    const response = await api.get('/attendance/calendar', { params });
    return response;
  },

  // Get attendance statistics
  getAttendanceStats: async (params = {}) => {
    const response = await api.get('/attendance/stats', { params });
    return response;
  },

  // Get high-risk attendances (Admin/HR only)
  getHighRiskAttendances: async (params = {}) => {
    const response = await api.get('/attendance/high-risk', { params });
    return response;
  },

  // Add break
  addBreak: async (data) => {
    const response = await api.post('/attendance/break', data);
    return response;
  },

  // End break
  endBreak: async (breakIndex) => {
    const response = await api.put(`/attendance/break/${breakIndex}/end`);
    return response;
  },

  // Approve attendance (HR/Manager/Admin only)
  approveAttendance: async (id, data) => {
    const response = await api.put(`/attendance/${id}/approve`, data);
    return response;
  },

  // Get employee late arrival summary
  getEmployeeLateArrivalSummary: async (employeeId, params = {}) => {
    if (employeeId === 'current') {
      employeeId = localStorage.getItem('userId');
    }
    const response = await api.get(`/attendance/employee/${employeeId}/late-arrival-summary`, { params });
    return response;
  },

  // Get company-wide late arrival analytics (Admin/HR only)
  getLateArrivalAnalytics: async (params = {}) => {
    const response = await api.get('/attendance/admin/late-arrival-analytics', { params });
    return response;
  },

  // Get admin dashboard data
  getAdminDashboard: async (params = {}) => {
    const response = await api.get('/attendance/admin/dashboard', { params });
    return response;
  },

  // Export attendance data (Admin/HR only)
  exportAttendanceData: async (params = {}) => {
    const response = await api.get('/attendance/admin/export', { params });
    return response;
  },

  // Get work duration status for active attendance
  getWorkDurationStatus: async () => {
    const response = await api.get('/attendance/work-duration-status');
    return response;
  },

  // Get payroll summary with attendance details (Admin/HR only)
  getPayrollSummary: async (params = {}) => {
    const response = await api.get('/attendance/admin/payroll-summary', { params });
    return response;
  }
};

export default attendanceAPI;
