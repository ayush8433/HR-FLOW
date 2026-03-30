import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { apiHealthCheck } from '../services/api';
import { safeErrorLog } from '../utils/safeErrorUtils';

/**
 * API Startup Validator Component
 * 
 * This component runs API configuration validation and connectivity checks
 * when the application starts. It provides user feedback for any issues.
 */
const ApiStartupValidator = ({ children }) => {
  const [validationStatus, setValidationStatus] = useState('pending');
  const [validationResults, setValidationResults] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    runValidation();
  }, []);

  const runValidation = async () => {
    try {
      setValidationStatus('running');
      
      // Run comprehensive startup validation
      const results = await apiHealthCheck.runStartupValidation();
      
      // Clone results to avoid circular references
      const safeResults = {
        success: results.success || false,
        configValidation: results.configValidation ? {
          isValid: results.configValidation.isValid,
          config: {
            environment: results.configValidation.config?.environment,
            baseUrl: results.configValidation.config?.baseUrl,
            envApiUrl: results.configValidation.config?.envApiUrl
          },
          issues: Array.isArray(results.configValidation.issues) ? results.configValidation.issues : []
        } : null,
        healthCheck: results.healthCheck ? {
          isHealthy: results.healthCheck.isHealthy,
          responseTime: results.healthCheck.responseTime,
          status: results.healthCheck.status,
          error: results.healthCheck.error
        } : null,
        recommendations: Array.isArray(results.recommendations) ? results.recommendations.map(rec => ({
          type: rec.type,
          priority: rec.priority,
          issue: rec.issue,
          solution: rec.solution,
          action: rec.action
        })) : [],
        timestamp: results.timestamp
      };
      
      setValidationResults(safeResults);
      
      if (safeResults.success) {
        setValidationStatus('success');
        // Show success toast only in development
        if (process.env.NODE_ENV === 'development') {
          toast.success('API configuration validated successfully');
        }
      } else {
        setValidationStatus('warning');
        handleValidationIssues(safeResults);
      }
    } catch (error) {
      setValidationStatus('error');
      safeErrorLog('API validation failed:', error);
      toast.error('API validation failed. Check console for details.');
    }
  };

  const handleValidationIssues = (results) => {
    const { recommendations } = results;
    
    // Add null check for recommendations
    if (!recommendations || !Array.isArray(recommendations)) {
      console.warn('No recommendations available in validation results');
      return;
    }
    
    // Show appropriate toast messages based on issues
    const highPriorityIssues = recommendations.filter(r => r.priority === 'high');
    const mediumPriorityIssues = recommendations.filter(r => r.priority === 'medium');
    
    if (highPriorityIssues.length > 0) {
      toast.error(`Critical API configuration issues detected (${highPriorityIssues.length})`, {
        duration: 10000,
      });
    } else if (mediumPriorityIssues.length > 0) {
      toast.error(`API configuration issues detected (${mediumPriorityIssues.length})`, {
        duration: 8000,
      });
    }
  };

  const getStatusColor = () => {
    switch (validationStatus) {
      case 'success': return 'text-green-600';
      case 'warning': return 'text-yellow-600';
      case 'error': return 'text-red-600';
      case 'running': return 'text-blue-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusIcon = () => {
    switch (validationStatus) {
      case 'success': return '✅';
      case 'warning': return '⚠️';
      case 'error': return '❌';
      case 'running': return '🔄';
      default: return '⏳';
    }
  };

  // Only show in development or when there are issues
  const shouldShowValidator = () => {
    return process.env.NODE_ENV === 'development' || 
           validationStatus === 'warning' || 
           validationStatus === 'error';
  };

  if (!shouldShowValidator()) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen">
      {/* Validation Status Bar */}
      <div className={`fixed top-0 left-0 right-0 z-50 bg-white border-b shadow-sm ${getStatusColor()}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-2">
            <div className="flex items-center space-x-2">
              <span className="text-lg">{getStatusIcon()}</span>
              <span className="text-sm font-medium">
                API Status: {validationStatus.charAt(0).toUpperCase() + validationStatus.slice(1)}
              </span>
              {validationResults && (
                <span className="text-xs text-gray-500">
                  Environment: {validationResults.configValidation?.config?.environment || 'Unknown'}
                </span>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              {validationStatus === 'running' && (
                <span className="text-xs">Validating API configuration...</span>
              )}
              
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="text-xs px-2 py-1 border rounded hover:bg-gray-50"
              >
                {showDetails ? 'Hide' : 'Show'} Details
              </button>
              
              <button
                onClick={runValidation}
                className="text-xs px-2 py-1 border rounded hover:bg-gray-50"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Validation Details */}
      {showDetails && validationResults && (
        <div className="fixed top-12 left-0 right-0 z-40 bg-white border-b shadow-lg max-h-96 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
            <h3 className="text-lg font-semibold mb-4">API Validation Details</h3>
            
            {/* Configuration Validation */}
            <div className="mb-6">
              <h4 className="text-md font-medium mb-2">Configuration Validation</h4>
              <div className="bg-gray-50 rounded p-3">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Valid:</span>
                    <span className={`ml-2 ${validationResults.configValidation?.isValid ? 'text-green-600' : 'text-red-600'}`}>
                      {validationResults.configValidation?.isValid ? 'Yes' : 'No'}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium">Environment:</span>
                    <span className="ml-2">{validationResults.configValidation?.config?.environment}</span>
                  </div>
                  <div>
                    <span className="font-medium">Base URL:</span>
                    <span className="ml-2 font-mono text-xs">{validationResults.configValidation?.config?.baseUrl}</span>
                  </div>
                  <div>
                    <span className="font-medium">API URL Env Var:</span>
                    <span className="ml-2 font-mono text-xs">{validationResults.configValidation?.config?.envApiUrl || 'Not set'}</span>
                  </div>
                </div>
                
                {validationResults.configValidation?.issues?.length > 0 && (
                  <div className="mt-3">
                    <h5 className="font-medium text-red-600 mb-1">Issues:</h5>
                    <ul className="list-disc list-inside text-sm text-red-600">
                      {validationResults.configValidation.issues.map((issue, index) => (
                        <li key={index}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Health Check Results */}
            <div className="mb-6">
              <h4 className="text-md font-medium mb-2">API Connectivity</h4>
              <div className="bg-gray-50 rounded p-3">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Healthy:</span>
                    <span className={`ml-2 ${validationResults.healthCheck?.isHealthy ? 'text-green-600' : 'text-red-600'}`}>
                      {validationResults.healthCheck?.isHealthy ? 'Yes' : 'No'}
                    </span>
                  </div>
                  {validationResults.healthCheck?.responseTime && (
                    <div>
                      <span className="font-medium">Response Time:</span>
                      <span className="ml-2">{validationResults.healthCheck.responseTime}ms</span>
                    </div>
                  )}
                  {validationResults.healthCheck?.status && (
                    <div>
                      <span className="font-medium">Status:</span>
                      <span className="ml-2">{validationResults.healthCheck.status}</span>
                    </div>
                  )}
                  {validationResults.healthCheck?.error && (
                    <div className="col-span-2">
                      <span className="font-medium text-red-600">Error:</span>
                      <span className="ml-2 text-red-600">{validationResults.healthCheck.error}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Recommendations */}
            {validationResults.recommendations?.length > 0 && (
              <div>
                <h4 className="text-md font-medium mb-2">Recommendations</h4>
                <div className="space-y-2">
                  {validationResults.recommendations.map((rec, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded border-l-4 ${
                        rec.priority === 'high' ? 'border-red-500 bg-red-50' :
                        rec.priority === 'medium' ? 'border-yellow-500 bg-yellow-50' :
                        'border-blue-500 bg-blue-50'
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="font-medium text-sm">{rec.issue}</div>
                          <div className="text-xs text-gray-600 mt-1">{rec.solution}</div>
                          <div className="text-xs font-medium mt-2">Action: {rec.action}</div>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded ${
                          rec.priority === 'high' ? 'bg-red-200 text-red-800' :
                          rec.priority === 'medium' ? 'bg-yellow-200 text-yellow-800' :
                          'bg-blue-200 text-blue-800'
                        }`}>
                          {rec.priority}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content with Top Padding */}
      <div className={showDetails ? 'pt-96' : 'pt-12'}>
        {children}
      </div>
    </div>
  );
};

export default ApiStartupValidator;
