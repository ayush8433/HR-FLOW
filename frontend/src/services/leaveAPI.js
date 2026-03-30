import axios from 'axios';
import apiConfig from '../config/apiConfig';
import { safeErrorLog, createSafeRequestTransformer } from '../utils/safeErrorUtils';

// Use the same API configuration as other services
const API_BASE_URL = apiConfig.getBaseUrl();

// Create axios instance for leave API
const leaveApi = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  transformRequest: [createSafeRequestTransformer()],
});

// Request interceptor to add auth token
leaveApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    if (apiConfig.isDevelopment) {
      safeErrorLog('LeaveAPI Request Error:', error);
    }
    return Promise.reject(error);
  }
);

// Response interceptor to handle circular references
leaveApi.interceptors.response.use(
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
    // Use safe error logging to prevent circular references
    safeErrorLog('LeaveAPI Error:', error, {
      method: error.config?.method?.toUpperCase(),
      url: error.config?.url,
      status: error.response?.status
    });
    
    // Create a clean error object without circular references
    const cleanError = new Error(error.response?.data?.message || error.message || 'Leave API request failed');
    cleanError.status = error.response?.status;
    cleanError.config = error.config;
    
    return Promise.reject(cleanError);
  }
);

// Enhanced Leave API with two-stage approval workflow and final approval support
export const leaveAPI = {
  // Existing methods
  create: (leaveData) => leaveApi.post('/leave', leaveData),
  getAll: (params) => leaveApi.get('/leave', { params }),
  update: (id, leaveData) => leaveApi.put(`/leave/${id}`, leaveData),
  approve: (id, data) => leaveApi.put(`/leave/${id}/approve`, data),
  reject: (id, data) => leaveApi.put(`/leave/${id}/reject`, data),
  cancel: (id) => leaveApi.put(`/leave/${id}/cancel`),
  getBalance: (id) => leaveApi.get(`/leave/balance/${id || ''}`),
  getStats: (params) => leaveApi.get('/leave/stats', { params }),

  // New two-stage approval workflow methods
  getPendingApprovals: (stage, params) => {
    // Handle both old format (stage, params) and new format (no stage required)
    if (typeof stage === 'object') {
      // If first parameter is an object, treat it as params (no stage)
      return leaveApi.get('/leave/pending-approval', { params: stage });
    } else if (stage && typeof stage === 'string') {
      // Old format with stage parameter
      return leaveApi.get('/leave/pending-approval', { params: { stage, ...params } });
    } else {
      // New simplified format - no stage parameter needed
      return leaveApi.get('/leave/pending-approval', { params: params || {} });
    }
  },
  getApprovalHistory: (id) => 
    leaveApi.get(`/leave/approval-history/${id}`),
  managerApprove: (id, data) => 
    leaveApi.put(`/leave/${id}/manager-approve`, data),
  hrApprove: (id, data) => 
    leaveApi.put(`/leave/${id}/hr-approve`, data),

  // Enhanced approval methods with final approval support
  approveWithFinalAuthority: (id, data) => {
    // Adds finalApproval parameter for HR/Admin final approval
    return leaveApi.put(`/leave/${id}/approve`, {
      ...data,
      finalApproval: true
    });
  },
  
  rejectWithFinalAuthority: (id, data) => {
    // Adds finalRejection parameter for HR/Admin final rejection
    return leaveApi.put(`/leave/${id}/reject`, {
      ...data,
      finalRejection: true
    });
  },

  // Admin specific methods
  adminOverrideApprove: (id, data) => {
    // Admin override with stage specification
    return leaveApi.put(`/leave/${id}/approve`, {
      ...data,
      overrideStage: data.overrideStage || 'hr',
      finalApproval: true
    });
  },

  adminOverrideReject: (id, data) => {
    // Admin override rejection with stage specification
    return leaveApi.put(`/leave/${id}/reject`, {
      ...data,
      overrideStage: data.overrideStage || 'hr',
      finalRejection: true
    });
  }
};

export default leaveAPI;
