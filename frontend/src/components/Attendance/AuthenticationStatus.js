import React from 'react';
import { Shield, CheckCircle, XCircle, AlertTriangle, Info } from 'lucide-react';

const AuthenticationStatus = ({ validationStatus }) => {
  if (!validationStatus) {
    return null;
  }

  const getValidationMethodColor = (method) => {
    switch (method) {
      case 'gps':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'wifi':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'ip':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'fallback':
        return 'bg-orange-100 text-orange-800 border-orange-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getRiskLevelColor = (score) => {
    if (score <= 20) return 'bg-green-100 text-green-800 border-green-200';
    if (score <= 40) return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    if (score <= 60) return 'bg-orange-100 text-orange-800 border-orange-200';
    return 'bg-red-100 text-red-800 border-red-200';
  };

  const getRiskLevelText = (score) => {
    if (score <= 20) return 'Low Risk';
    if (score <= 40) return 'Medium Risk';
    if (score <= 60) return 'High Risk';
    return 'Very High Risk';
  };

  const ValidationItem = ({ label, isValid, icon }) => (
    <div className="flex items-center justify-between p-2 bg-gray-50 rounded">
      <div className="flex items-center space-x-2">
        {icon}
        <span className="text-sm text-gray-700">{label}</span>
      </div>
      {isValid ? (
        <CheckCircle className="w-4 h-4 text-green-600" />
      ) : (
        <XCircle className="w-4 h-4 text-red-600" />
      )}
    </div>
  );

  return (
    <div className="mb-6">
      <h3 className="text-lg font-semibold text-gray-700 mb-4">Authentication Status</h3>
      
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        {/* Overall Status */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <Shield className={`w-6 h-6 ${
              validationStatus.success ? 'text-green-600' : 'text-red-600'
            }`} />
            <div>
              <p className="text-sm font-medium text-gray-700">
                Authentication {validationStatus.success ? 'Successful' : 'Failed'}
              </p>
              <p className="text-xs text-gray-500">
                Method: <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${getValidationMethodColor(validationStatus.validationMethod)}`}>
                  {validationStatus.validationMethod?.toUpperCase()}
                </span>
              </p>
            </div>
          </div>
          
          {validationStatus.riskAssessment && (
            <div className={`px-3 py-1 rounded-full text-sm font-medium border ${getRiskLevelColor(validationStatus.riskAssessment.riskScore)}`}>
              {getRiskLevelText(validationStatus.riskAssessment.riskScore)}
            </div>
          )}
        </div>

        {/* Validation Results */}
        {validationStatus.validationResults && (
          <div className="space-y-2 mb-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Validation Checks:</h4>
            
            <ValidationItem
              label="IP Address"
              isValid={validationStatus.validationResults.ipValid}
              icon={<Info className="w-4 h-4 text-blue-600" />}
            />
            
            <ValidationItem
              label="GPS Location"
              isValid={validationStatus.validationResults.locationValid}
              icon={<Info className="w-4 h-4 text-green-600" />}
            />
            
            <ValidationItem
              label="Network Connection"
              isValid={validationStatus.validationResults.networkValid}
              icon={<Info className="w-4 h-4 text-purple-600" />}
            />
            
            <ValidationItem
              label="Working Hours"
              isValid={validationStatus.validationResults.timeValid}
              icon={<Info className="w-4 h-4 text-orange-600" />}
            />

            {validationStatus.validationResults.withinGracePeriod && (
              <div className="flex items-center space-x-2 p-2 bg-yellow-50 rounded border border-yellow-200">
                <AlertTriangle className="w-4 h-4 text-yellow-600" />
                <span className="text-sm text-yellow-800">
                  Clocked in within grace period
                </span>
              </div>
            )}
          </div>
        )}

        {/* Risk Assessment Details */}
        {validationStatus.riskAssessment && (
          <div className="border-t border-gray-200 pt-4">
            <h4 className="text-sm font-medium text-gray-700 mb-2">Risk Assessment:</h4>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500">Risk Score</p>
                <p className="text-lg font-semibold text-gray-800">
                  {validationStatus.riskAssessment.riskScore}/100
                </p>
              </div>
              
              <div>
                <p className="text-xs text-gray-500">Review Required</p>
                <p className="text-sm font-medium">
                  {validationStatus.riskAssessment.requiresReview ? (
                    <span className="text-red-600">Yes</span>
                  ) : (
                    <span className="text-green-600">No</span>
                  )}
                </p>
              </div>
            </div>

            {validationStatus.riskAssessment.riskFactors && validationStatus.riskAssessment.riskFactors.length > 0 && (
              <div className="mt-3">
                <p className="text-xs text-gray-500 mb-1">Risk Factors:</p>
                <div className="flex flex-wrap gap-1">
                  {validationStatus.riskAssessment.riskFactors.map((factor, index) => (
                    <span
                      key={index}
                      className="inline-flex px-2 py-1 text-xs rounded bg-red-100 text-red-800"
                    >
                      {factor.replace('_', ' ')}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Error Messages */}
        {validationStatus.errors && Object.keys(validationStatus.errors).length > 0 && (
          <div className="mt-4 p-3 bg-red-50 rounded border border-red-200">
            <h4 className="text-sm font-medium text-red-800 mb-2">Validation Issues:</h4>
            <ul className="space-y-1">
              {Object.entries(validationStatus.errors).map(([key, message]) => (
                message && (
                  <li key={key} className="text-xs text-red-700 flex items-start space-x-2">
                    <XCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                    <span>{message}</span>
                  </li>
                )
              ))}
            </ul>
          </div>
        )}

        {/* Success Message */}
        {validationStatus.success && (
          <div className="mt-4 p-3 bg-green-50 rounded border border-green-200">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-4 h-4 text-green-600" />
              <p className="text-sm text-green-800">
                You can now clock in. All validations passed successfully.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthenticationStatus;
