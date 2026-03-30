import axios from 'axios';
import apiConfig from '../config/apiConfig';
import apiHealthCheck from '../utils/apiHealthCheck';
import { safeErrorLog, createSafeError } from '../utils/safeErrorUtils';

// Get the properly configured base URL
const API_BASE_URL = apiConfig.getBaseUrl();

// Create axios instance with enhanced configuration
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: apiConfig.timeout,
  headers: apiConfig.defaultHeaders,
});

// Global reference to AuthContext handleAuthError
let handleAuthError = null;

// Set up auth error handler reference
export const setAuthErrorHandler = (handler) => {
  handleAuthError = handler;
};

// Enhanced request interceptor with retry logic
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Add request metadata for debugging (avoid circular references)
    config.metadata = {
      startTime: Date.now(),
      url: `${API_BASE_URL}${config.url}`,
      method: config.method?.toUpperCase()
    };
    
    return config;
  },
  (error) => {
    if (apiConfig.isDevelopment) {
      safeErrorLog('API Request Error:', error);
    }
    return Promise.reject(error);
  }
);

// Enhanced response interceptor with better error handling
api.interceptors.response.use(
  (response) => {
    // Clone response to avoid circular references
    const clonedResponse = {
      data: response.data,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      config: response.config
    };
    return clonedResponse;
  },
  async (error) => {
    const originalRequest = error.config;
    
    // Use safe error logging to prevent circular references
    safeErrorLog('API Error:', error, {
      method: originalRequest?.method?.toUpperCase(),
      url: originalRequest?.url,
      status: error.response?.status
    });
    
    // Handle 401 unauthorized - use AuthContext handler if available
    if (error.response?.status === 401) {
      if (handleAuthError) {
        handleAuthError();
      }
    }
    
    // Handle network errors with retry logic
    if (!error.response && apiConfig.retryAttempts > 0) {
      const retryCount = originalRequest._retryCount || 0;
      
      if (retryCount < apiConfig.retryAttempts) {
        originalRequest._retryCount = retryCount + 1;
        
        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, apiConfig.retryDelay));
        return api(originalRequest);
      }
    }
    
    // Create a clean error object without circular references
    const errorMessage = error.response?.data?.message || error.message || 'Request failed';
    const cleanError = new Error(errorMessage);
    cleanError.status = error.response?.status;
    cleanError.config = error.config;
    cleanError.originalError = error; // Keep reference to original for debugging
    
    console.log('Axios interceptor creating clean error:', {
      message: errorMessage,
      status: cleanError.status,
      originalStatus: error.response?.status
    });
    
    return Promise.reject(cleanError);
  }
);

// Auth API
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (userData) => api.put('/auth/profile', userData),
  changePassword: (passwordData) => api.put('/auth/change-password', passwordData),
  logout: () => api.post('/auth/logout'),
};

// Employee API
export const employeeAPI = {
  getAll: async (params) => {
    try {
      const response = await api.get('/employees', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch employees');
    }
  },
  getById: (id) => api.get(`/employees/${id}`),
  create: (employeeData) => api.post('/employees', employeeData),
  update: (id, employeeData) => api.put(`/employees/${id}`, employeeData),
  delete: (id) => api.delete(`/employees/${id}`),
  getStats: () => api.get('/employees/stats'),
  getDashboard: (id) => api.get(`/employees/${id}/dashboard`),
};

// Attendance API
export const attendanceAPI = {
  clockIn: (data) => api.post('/attendance/clock-in', data),
  clockOut: (data) => api.post('/attendance/clock-out', data),
  validateAttendance: (data) => api.post('/attendance/validate', data),
  getHistory: (params) => api.get('/attendance/history', { params }),
  getToday: () => api.get('/attendance/today'),
  getTodayAttendance: () => api.get('/attendance/today'),
  getCalendar: (params) => api.get('/attendance/calendar', { params }),
  getStats: (params) => api.get('/attendance/stats', { params }),
  getHighRiskAttendances: (params) => api.get('/attendance/high-risk', { params }),
  addBreak: (data) => api.post('/attendance/break', data),
  endBreak: (breakIndex) => api.put(`/attendance/break/${breakIndex}/end`),
  approve: (id, data) => api.put(`/attendance/${id}/approve`, data),
  getEmployeeLateArrivalSummary: (employeeId) => api.get(`/attendance/employee/${employeeId}/late-arrival-summary`),
  getWorkDurationStatus: () => api.get('/attendance/work-duration-status'),
};

// Admin Attendance API
export const adminAttendanceAPI = {
  // Dashboard and overview
  getDashboard: (params) => api.get('/attendance/admin/dashboard', { params }),
  getAllAttendances: (params) => api.get('/attendance/admin', { params }),
  getAttendanceById: (id) => api.get(`/attendance/${id}`),
  
  // Employee specific
  getEmployeeAttendance: (employeeId, params) => api.get(`/attendance/employee/${employeeId}`, { params }),
  getEmployeeAttendanceSummary: (employeeId, params) => api.get(`/attendance/employee/${employeeId}/summary`, { params }),
  
  // Department specific
  getDepartmentAttendance: (departmentId, params) => api.get(`/attendance/department/${departmentId}`, { params }),
  getDepartmentStats: (departmentId, params) => api.get(`/attendance/department/${departmentId}/stats`, { params }),
  
  // Date specific
  getDateRangeAttendance: (params) => api.get('/attendance/date-range', { params }),
  getMonthlyAttendance: (params) => api.get('/attendance/monthly', { params }),
  
  // Analytics and reports
  getAnalytics: (params) => api.get('/attendance/analytics', { params }),
  getTrends: (params) => api.get('/attendance/trends', { params }),
  getLateArrivals: (params) => api.get('/attendance/admin/late-arrivals', { params }),
  getAbsencePatterns: (params) => api.get('/attendance/absence-patterns', { params }),
  
  // Export functionality
  exportToCSV: (params) => api.get('/attendance/admin/export', { params }),
  exportToPDF: (params) => api.get('/attendance/admin/export/pdf', { params }),
  
  // Payroll integration
  getPayrollSummary: (params) => api.get('/attendance/admin/payroll-summary', { params }),
  
  // Bulk actions
  bulkApprove: (data) => api.post('/attendance/bulk-approve', data),
  bulkReject: (data) => api.post('/attendance/bulk-reject', data),
  
  // Real-time updates
  getTodayAttendance: () => api.get('/attendance/admin/today'),
  getLiveAttendance: () => api.get('/attendance/admin/live'),
  
  // Absent management
  overrideAttendanceStatus: (id, data) => api.put(`/attendance/${id}/override-absent`, data),
  getAbsentOverrides: (params) => api.get('/attendance/admin/absent-overrides', { params }),
  
  // Scheduler management (Admin only)
  manualAbsentDetection: () => api.post('/attendance/admin/process-absent'),
  manualAutoClockOut: () => api.post('/attendance/admin/process-auto-clockout'),
  getSchedulerStatus: () => api.get('/attendance/admin/scheduler-status'),
};

// Leave API
export const leaveAPI = {
  create: (leaveData) => api.post('/leave', leaveData),
  getAll: (params) => api.get('/leave', { params }),
  update: (id, leaveData) => api.put(`/leave/${id}`, leaveData),
  approve: (id, data) => api.put(`/leave/${id}/approve`, data),
  reject: (id, data) => api.put(`/leave/${id}/reject`, data),
  cancel: (id) => api.put(`/leave/${id}/cancel`),
  getBalance: (id) => api.get(`/leave/balance/${id || ''}`),
  getStats: (params) => api.get('/leave/stats', { params }),
  
  // New two-stage approval workflow methods
  getPendingApprovals: (stage, params) => 
    api.get('/leave/pending-approval', { params: { stage, ...params } }),
  getApprovalHistory: (id) => 
    api.get(`/leave/approval-history/${id}`),
  managerApprove: (id, data) => 
    api.put(`/leave/${id}/manager-approve`, data),
  hrApprove: (id, data) => 
    api.put(`/leave/${id}/hr-approve`, data),
};

// Payroll API
export const payrollAPI = {
  // Get all payrolls with filters
  getPayrolls: async (params = {}) => {
    try {
      const response = await api.get('/payroll', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payrolls');
    }
  },
  
  // Get payroll by ID
  getPayrollById: async (id) => {
    try {
      const response = await api.get(`/payroll/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payroll');
    }
  },
  
  // Create new payroll
  createPayroll: async (payrollData) => {
    try {
      const response = await api.post('/payroll', payrollData);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to create payroll');
    }
  },
  
  // Update payroll
  updatePayroll: async (id, payrollData) => {
    try {
      const response = await api.put(`/payroll/${id}`, payrollData);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to update payroll');
    }
  },
  
  // Approve payroll
  approvePayroll: async (id) => {
    try {
      const response = await api.put(`/payroll/${id}/approve`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to approve payroll');
    }
  },
  
  // Process payroll payment
  processPayroll: async (id, paymentDetails = {}) => {
    try {
      const response = await api.put(`/payroll/${id}/process`, { paymentDetails });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to process payroll');
    }
  },
  
  // Generate payroll from attendance
  generateFromAttendance: async (data) => {
    try {
      const response = await api.post('/payroll/generate/from-attendance', data);
      return response.data;
    } catch (error) {
      console.log('=== PAYROLL API ERROR HANDLING ===');
      console.log('Error:', error);
      console.log('Error response:', error.response);
      console.log('Error status:', error.response?.status);
      console.log('Error data:', error.response?.data);
      
      // Create a proper error with status
      const errorMessage = error.response?.data?.message || 'Failed to generate payroll from attendance';
      const enhancedError = new Error(errorMessage);
      enhancedError.status = error.response?.status || 500;
      enhancedError.originalError = error;
      
      console.log('Enhanced error:', {
        message: enhancedError.message,
        status: enhancedError.status
      });
      
      throw enhancedError;
    }
  },
  
  // Generate monthly payroll for all employees
  generateMonthlyPayroll: async (year, month) => {
    try {
      const response = await api.post('/payroll/generate/monthly', { year, month });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to generate monthly payroll');
    }
  },
  
  // Recalculate payroll
  recalculatePayroll: async (id) => {
    try {
      const response = await api.put(`/payroll/${id}/recalculate`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to recalculate payroll');
    }
  },
  
  // Get payroll statistics
  getStats: async (params = {}) => {
    try {
      const response = await api.get('/payroll/stats', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payroll statistics');
    }
  },
  
  // Get payroll summary for period
  getPayrollSummary: async (params = {}) => {
    try {
      const response = await api.get('/payroll/summary', { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payroll summary');
    }
  },
  
  // Process bulk payments
  processBulkPayments: async (payrollIds) => {
    try {
      const response = await api.post('/payroll/process-bulk', { payrollIds });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to process bulk payments');
    }
  },
  
  // Generate payslip
  generatePayslip: async (id, format = 'json') => {
    try {
      const response = await api.get(`/payroll/${id}/payslip`, { 
        params: { format },
        responseType: format === 'pdf' ? 'blob' : 'json'
      });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to generate payslip');
    }
  },
  
  // Generate enhanced payslip with attendance details
  generateEnhancedPayslip: async (id, format = 'json') => {
    try {
      const response = await api.get(`/payroll/${id}/payslip/enhanced`, { 
        params: { format },
        responseType: format === 'pdf' ? 'blob' : 'json'
      });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to generate enhanced payslip');
    }
  },

  // Generate end-of-month payroll with Sunday exclusion
  generateEndOfMonthPayroll: async (data) => {
    try {
      const response = await api.post('/payroll/generate/end-of-month', data);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to generate end-of-month payroll');
    }
  },

  // Calculate working days for a period
  calculateWorkingDays: async (startDate, endDate) => {
    try {
      const response = await api.get('/payroll/calculate/working-days', { 
        params: { startDate, endDate } 
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to calculate working days');
    }
  },

  // Get payroll configuration
  getConfiguration: async () => {
    try {
      const response = await api.get('/payroll/configuration');
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to get payroll configuration');
    }
  },

  // Update payroll configuration
  updateConfiguration: async (configData) => {
    try {
      const response = await api.put('/payroll/configuration', configData);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to update payroll configuration');
    }
  },

  // Preview payroll generation before finalizing
  previewPayrollGeneration: async (year, month) => {
    try {
      const response = await api.get('/payroll/preview', { 
        params: { year, month } 
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to preview payroll generation');
    }
  },

  // Get payroll generation status and progress
  getGenerationStatus: async (year, month) => {
    try {
      const response = await api.get('/payroll/status', { 
        params: { year, month } 
      });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to get payroll generation status');
    }
  },
  
  // Export payroll data
  exportPayrollData: async (params = {}) => {
    try {
      const { format = 'csv', ...filters } = params;
      const response = await api.get('/payroll/export', { 
        params: { ...filters, format },
        responseType: 'blob'
      });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to export payroll data');
    }
  },
  
  // Delete payroll
  deletePayroll: async (id) => {
    try {
      const response = await api.delete(`/payroll/${id}`);
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to delete payroll');
    }
  },
  
  // Get employee payroll history
  getEmployeePayrollHistory: async (employeeId, params = {}) => {
    try {
      const response = await api.get(`/payroll/employee/${employeeId}`, { params });
      return response.data;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch employee payroll history');
    }
  }
};

// Performance API
export const performanceAPI = {
  create: (performanceData) => api.post('/performance', performanceData),
  getAll: (params) => api.get('/performance', { params }),
  getById: (id) => api.get(`/performance/${id}`),
  update: (id, performanceData) => api.put(`/performance/${id}`, performanceData),
  approve: (id, data) => api.put(`/performance/${id}/approve`, data),
  getStats: (params) => api.get('/performance/stats', { params }),
};

// Recruitment API
export const recruitmentAPI = {
  // Job Postings
  getJobPostings: (params) => api.get('/recruitment/jobs', { params }),
  getJobPosting: (id) => api.get(`/recruitment/jobs/${id}`),
  createJobPosting: (jobData) => api.post('/recruitment/jobs', jobData),
  updateJobPosting: (id, jobData) => api.put(`/recruitment/jobs/${id}`, jobData),
  deleteJobPosting: (id) => api.delete(`/recruitment/jobs/${id}`),
  
  // Applications
  getApplications: (params) => api.get('/recruitment/applications', { params }),
  getApplication: (id) => api.get(`/recruitment/applications/${id}`),
  updateApplication: (id, applicationData) => api.put(`/recruitment/applications/${id}`, applicationData),
  
  // Interviews
  getInterviews: (params) => api.get('/recruitment/interviews', { params }),
  createInterview: (interviewData) => api.post('/recruitment/interviews', interviewData),
  updateInterview: (id, interviewData) => api.put(`/recruitment/interviews/${id}`, interviewData),
};

// Health Check API
export const healthAPI = {
  // Basic health check
  check: () => api.get('/health'),
  
  // Detailed health check with diagnostics
  detailedCheck: () => api.get('/health/detailed'),
  
  // API connectivity test
  testConnectivity: () => api.get('/health/connectivity'),
};

// Export the main api instance and utilities
export default api;
export { apiConfig, apiHealthCheck };
