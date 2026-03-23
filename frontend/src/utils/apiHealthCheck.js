/**
 * API Health Check Utility
 * 
 * Provides connectivity validation and startup checks for API configuration
 */

import apiConfig from '../config/apiConfig';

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

      // Try to fetch health endpoint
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
        isHealthy: false,
        error: error.message,
        endpoint: apiConfig.getHealthEndpoint(),
        timestamp: new Date().toISOString(),
        environment: apiConfig.environment,
        baseUrl: apiConfig.getBaseUrl()
      };

      this.lastCheck = result;
      this.checkResults.push(result);

      console.error('❌ API Health Check Failed:', result);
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
    return {
      config: apiConfig.validateConfig(),
      lastHealthCheck: this.lastCheck,
      recentChecks: this.checkResults.slice(-5),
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
      
      const result = {
        success: configValidation.isValid && healthCheck.isHealthy,
        configValidation,
        healthCheck,
        recommendations,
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
      console.error('💥 API startup validation failed:', error);
      console.groupEnd();
      return {
        success: false,
        error: error.message,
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
