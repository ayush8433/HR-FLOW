import api from './api';

const payrollAPI = {
  // Get all payrolls with filters
  getPayrolls: async (params = {}) => {
    try {
      const response = await api.get('/payroll', { params });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payrolls');
    }
  },

  // Get payroll by ID
  getPayrollById: async (id) => {
    try {
      const response = await api.get(`/payroll/${id}`);
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payroll');
    }
  },

  // Create new payroll
  createPayroll: async (payrollData) => {
    try {
      const response = await api.post('/payroll', payrollData);
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to create payroll');
    }
  },

  // Update payroll
  updatePayroll: async (id, payrollData) => {
    try {
      const response = await api.put(`/payroll/${id}`, payrollData);
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to update payroll');
    }
  },

  // Approve payroll
  approvePayroll: async (id) => {
    try {
      const response = await api.put(`/payroll/${id}/approve`);
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to approve payroll');
    }
  },

  // Process payroll payment
  processPayroll: async (id, paymentDetails = {}) => {
    try {
      const response = await api.put(`/payroll/${id}/process`, { paymentDetails });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to process payroll');
    }
  },

  // Generate payroll from attendance
  generateFromAttendance: async (data) => {
    try {
      const response = await api.post('/payroll/generate/from-attendance', data);
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to generate payroll from attendance');
    }
  },

  // Generate monthly payroll for all employees
  generateMonthlyPayroll: async (year, month) => {
    try {
      const response = await api.post('/payroll/generate/monthly', { year, month });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to generate monthly payroll');
    }
  },

  // Recalculate payroll
  recalculatePayroll: async (id) => {
    try {
      const response = await api.put(`/payroll/${id}/recalculate`);
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to recalculate payroll');
    }
  },

  // Get payroll statistics
  getStats: async (params = {}) => {
    try {
      const response = await api.get('/payroll/stats', { params });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payroll statistics');
    }
  },

  // Get payroll summary for period
  getPayrollSummary: async (params = {}) => {
    try {
      const response = await api.get('/payroll/summary', { params });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch payroll summary');
    }
  },

  // Process bulk payments
  processBulkPayments: async (payrollIds) => {
    try {
      const response = await api.post('/payroll/process-bulk', { payrollIds });
      return response;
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
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to delete payroll');
    }
  },

  // Get employee payroll history
  getEmployeePayrollHistory: async (employeeId, params = {}) => {
    try {
      const response = await api.get(`/payroll/employee/${employeeId}`, { params });
      return response;
    } catch (error) {
      throw new Error(error.response?.data?.message || 'Failed to fetch employee payroll history');
    }
  }
};

export default payrollAPI;
