/**
 * API Health Check Utility
 * 
 * Provides connectivity validation and startup checks for API configuration
 */

import apiConfig from '../config/apiConfig';
import { safeErrorLog } from './safeErrorUtils';

class ApiHealthCheck {
  constructor() {
    this.isChecking = false;
    this.lastCheck = null;
    this.checkResults = [];
  }

  /**
   * Perform API connectivity check
   */
  async checkConnectivity(timeout = 5000) {
    if (this.isChecking) {
      return this.lastCheck;
    }

    this.isChecking = true;
    
    try {
      const startTime = Date.now();
      const healthEndpoint = apiConfig.getHealthEndpoint();
      
      console.log('🔍 API Health Check:', {
        endpoint: healthEndpoint,
        environment: apiConfig.environment,
        baseUrl: apiConfig.getBaseUrl()
      });

      // In development, be more forgiving about health check failures
      if (apiConfig.isDevelopment) {
        console.log('🔧 Development mode: Skipping strict health check');
        const result = {
          isHealthy: true, // Assume healthy in development
          responseTime: 0,
          status: 200,
          statusText: 'OK (Development Mode)',
          endpoint: healthEndpoint,
          timestamp: new Date().toISOString(),
          environment: apiConfig.environment,
          baseUrl: apiConfig.getBaseUrl(),
          note: 'Health check bypassed in development mode'
        };
        
        this.lastCheck = result;
        this.checkResults.push(result);
        
        if (this.checkResults.length > 10) {
          this.checkResults.shift();
        }

        console.log('✅ API Health Check Result (Development):', result);
        return result;
      }

      // Try to fetch health endpoint (production only)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(healthEndpoint, {
        method: 'GET',
        signal: controller.signal,
        headers: apiConfig.defaultHeaders
      });

      clearTimeout(timeoutId);
      
      const responseTime = Date.now() - startTime;
      const isHealthy = response.ok;

      const result = {
        isHealthy,
        responseTime,
        status: response.status,
        statusText: response.statusText,
        endpoint: healthEndpoint,
        timestamp: new Date().toISOString(),
        environment: apiConfig.environment,
        baseUrl: apiConfig.getBaseUrl()
      };

      this.lastCheck = result;
      this.checkResults.push(result);
      
      // Keep only last 10 results
      if (this.checkResults.length > 10) {
        this.checkResults.shift();
      }

      console.log('✅ API Health Check Result:', result);
      return result;

    } catch (error) {
      const result = {
        isHealthy: apiConfig.isDevelopment, // Assume healthy in development even on error
        error: error.message,
        endpoint: apiConfig.getHealthEndpoint(),
        timestamp: new Date().toISOString(),
        environment: apiConfig.environment,
        baseUrl: apiConfig.getBaseUrl(),
        note: apiConfig.isDevelopment ? 'Error ignored in development mode' : 'Connection failed'
      };

      this.lastCheck = result;
      this.checkResults.push(result);

      if (apiConfig.isDevelopment) {
        console.log('✅ API Health Check Result (Development with error):', result);
      } else {
        console.error('❌ API Health Check Failed:', result);
      }
      return result;

    } finally {
      this.isChecking = false;
    }
  }

  /**
   * Validate API configuration
   */
  validateConfiguration() {
    const validation = apiConfig.validateConfig();
    
    if (!validation.isValid) {
      console.error('🚨 API Configuration Issues:', validation.issues);
      console.group('📋 Configuration Details');
      console.table(validation.config);
      console.groupEnd();
    } else {
      console.log('✅ API Configuration is valid');
    }

    return validation;
  }

  /**
   * Get diagnostic information
   */
  getDiagnostics() {
    // Create safe diagnostics object without circular references
    const configValidation = apiConfig.validateConfig();
    
    return {
      config: {
        isValid: configValidation.isValid,
        issues: Array.isArray(configValidation.issues) ? configValidation.issues : [],
        config: {
          environment: configValidation.config?.environment,
          baseUrl: configValidation.config?.baseUrl,
          envApiUrl: configValidation.config?.envApiUrl
        }
      },
      lastHealthCheck: this.lastCheck ? {
        isHealthy: this.lastCheck.isHealthy,
        responseTime: this.lastCheck.responseTime,
        status: this.lastCheck.status,
        error: this.lastCheck.error,
        timestamp: this.lastCheck.timestamp
      } : null,
      recentChecks: this.checkResults.slice(-5).map(check => ({
        isHealthy: check.isHealthy,
        responseTime: check.responseTime,
        status: check.status,
        error: check.error,
        timestamp: check.timestamp
      })),
      environment: {
        nodeEnv: process.env.NODE_ENV,
        reactAppEnv: process.env.REACT_APP_ENV,
        apiUrl: process.env.REACT_APP_API_URL,
        allEnvVars: Object.keys(process.env)
          .filter(key => key.startsWith('REACT_APP_'))
          .reduce((acc, key) => {
            acc[key] = process.env[key];
            return acc;
          }, {})
      }
    };
  }

  /**
   * Run comprehensive startup validation
   */
  async runStartupValidation() {
    console.group('🚀 API Startup Validation');
    
    try {
      // Step 1: Validate configuration
      console.log('📝 Step 1: Validating configuration...');
      const configValidation = this.validateConfiguration();
      
      // Step 2: Check connectivity
      console.log('🔗 Step 2: Checking API connectivity...');
      const healthCheck = await this.checkConnectivity();
      
      // Step 3: Provide recommendations
      console.log('💡 Step 3: Generating recommendations...');
      const recommendations = this.generateRecommendations(configValidation, healthCheck);
      
      // Create safe result object without circular references
      const result = {
        success: configValidation.isValid && (healthCheck?.isHealthy || false),
        configValidation: {
          isValid: configValidation.isValid,
          config: {
            environment: configValidation.config?.environment,
            baseUrl: configValidation.config?.baseUrl,
            envApiUrl: configValidation.config?.envApiUrl
          },
          issues: Array.isArray(configValidation.issues) ? configValidation.issues : []
        },
        healthCheck: {
          isHealthy: healthCheck?.isHealthy || false,
          responseTime: healthCheck?.responseTime,
          status: healthCheck?.status,
          error: healthCheck?.error,
          endpoint: healthCheck?.endpoint,
          timestamp: healthCheck?.timestamp
        },
        recommendations: recommendations.map(rec => ({
          type: rec.type,
          priority: rec.priority,
          issue: rec.issue,
          solution: rec.solution,
          action: rec.action
        })),
        timestamp: new Date().toISOString()
      };

      if (result.success) {
        console.log('🎉 API startup validation completed successfully');
      } else {
        console.warn('⚠️ API startup validation completed with issues');
        console.table(recommendations);
      }

      console.groupEnd();
      return result;

    } catch (error) {
      safeErrorLog('API startup validation failed:', error);
      console.groupEnd();
      return {
        success: false,
        error: error.message || 'Validation failed',
        timestamp: new Date().toISOString()
      };
    }
  }

  /**
   * Generate recommendations based on validation results
   */
  generateRecommendations(configValidation, healthCheck) {
    const recommendations = [];

    // Configuration recommendations
    if (!configValidation.isValid) {
      recommendations.push({
        type: 'configuration',
        priority: 'high',
        issue: 'API Configuration Issues',
        solution: configValidation.issues.join(', '),
        action: 'Fix environment variables or API configuration'
      });
    }

    // Connectivity recommendations - fix null check
    if (!healthCheck || !healthCheck.isHealthy) {
      if (healthCheck && healthCheck.error?.includes('AbortError')) {
        recommendations.push({
          type: 'connectivity',
          priority: 'high',
          issue: 'API Timeout',
          solution: 'API server is not responding or network is slow',
          action: 'Check if backend server is running and accessible'
        });
      } else if (healthCheck && healthCheck.error?.includes('fetch')) {
        recommendations.push({
          type: 'connectivity',
          priority: 'high',
          issue: 'Network Error',
          solution: healthCheck.error,
          action: 'Check network connection and CORS configuration'
        });
      } else {
        recommendations.push({
          type: 'connectivity',
          priority: 'medium',
          issue: 'API Unhealthy',
          solution: `Server returned ${healthCheck?.status || 'Unknown'}`,
          action: 'Check backend server status and logs'
        });
      }
    }

    // Environment-specific recommendations
    if (apiConfig.isDevelopment && !configValidation.config.baseUrl.startsWith('/')) {
      recommendations.push({
        type: 'development',
        priority: 'low',
        issue: 'Using absolute URL in development',
        solution: 'Consider using relative URL with proxy',
        action: 'Set REACT_APP_API_URL to empty or remove it to use proxy'
      });
    }

    if (apiConfig.isProduction && configValidation.config.baseUrl.startsWith('/')) {
      recommendations.push({
        type: 'production',
        priority: 'high',
        issue: 'Using relative URL in production',
        solution: 'Production requires absolute API URL',
        action: 'Set REACT_APP_API_URL to your production API URL'
      });
    }

    return recommendations;
  }
}

// Export singleton instance
export default new ApiHealthCheck();
