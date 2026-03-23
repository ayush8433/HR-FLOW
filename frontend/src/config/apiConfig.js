/**
 * Unified API Configuration
 * 
 * This configuration resolves the API URL based on environment and provides
 * proper fallback mechanisms with clear error handling.
 */

// Environment detection
const getEnvironment = () => {
  return process.env.NODE_ENV || process.env.REACT_APP_ENV || 'development';
};

// API URL resolution with proper fallbacks
const getApiBaseUrl = () => {
  const env = getEnvironment();
  
  // Priority 1: Explicit environment variable (most reliable)
  const envApiUrl = process.env.REACT_APP_API_URL;
  if (envApiUrl && envApiUrl.trim() !== '') {
    // Remove trailing slash for consistency
    return envApiUrl.replace(/\/$/, '');
  }
  
  // Priority 2: Environment-specific defaults
  if (env === 'production') {
    // Production should always use absolute URLs
    return process.env.REACT_APP_API_URL || 'https://api.yourdomain.com';
  }
  
  // Priority 3: Development proxy (relative URLs)
  if (env === 'development') {
    // Use relative URL to leverage proxy in development
    return '/api';
  }
  
  // Fallback
  return '/api';
};

// Configuration object
const apiConfig = {
  // Base URL resolution
  getBaseUrl: () => getApiBaseUrl(),
  
  // Environment info
  environment: getEnvironment(),
  isDevelopment: getEnvironment() === 'development',
  isProduction: getEnvironment() === 'production',
  
  // API settings
  timeout: 30000,
  retryAttempts: 3,
  retryDelay: 1000,
  
  // Headers
  defaultHeaders: {
    'Content-Type': 'application/json',
  },
  
  // Validation
  validateConfig: () => {
    const baseUrl = getApiBaseUrl();
    const issues = [];
    
    // Check for common configuration issues
    if (!baseUrl) {
      issues.push('API base URL is not configured');
    }
    
    if (baseUrl === '/api' && getEnvironment() === 'production') {
      issues.push('Using relative URL in production - this will not work');
    }
    
    if (baseUrl.startsWith('http') && getEnvironment() === 'development') {
      console.warn('Using absolute URL in development - proxy will be bypassed');
    }
    
    return {
      isValid: issues.length === 0,
      issues,
      config: {
        environment: getEnvironment(),
        baseUrl,
        envApiUrl: process.env.REACT_APP_API_URL,
        nodeEnv: process.env.NODE_ENV,
      }
    };
  },
  
  // Health check endpoint
  getHealthEndpoint: () => {
    const baseUrl = getApiBaseUrl();
    return `${baseUrl}/health`;
  }
};

// Export configuration
export default apiConfig;

// Also export individual helpers for convenience
export { getApiBaseUrl, getEnvironment };
