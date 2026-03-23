import React, { useState, useEffect } from 'react';
import { MapPin, Wifi, RefreshCw, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { attendanceAPI } from '../../services/api';

const LocationValidator = ({ onValidationComplete, loading, setLoading }) => {
  const [locationStatus, setLocationStatus] = useState('idle'); // idle, fetching, success, error
  const [networkStatus, setNetworkStatus] = useState('idle');
  const [validationResults, setValidationResults] = useState(null);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [networkInfo, setNetworkInfo] = useState(null);

  useEffect(() => {
    if (loading) {
      performValidation();
    }
  }, [loading]);

  const performValidation = async () => {
    try {
      // Get current location
      const position = await getCurrentLocation();
      const locationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: new Date().toISOString()
      };
      
      setCurrentLocation(locationData);
      setLocationStatus('success');

      // Get network information
      const networkData = await getNetworkInfo();
      setNetworkInfo(networkData);
      setNetworkStatus('success');

      // Validate with backend
      const response = await attendanceAPI.validateAttendance({
        location: locationData,
        networkInfo: networkData
      });

      setValidationResults(response.validation);
      onValidationComplete(response.validation);
    } catch (error) {
      console.error('Validation error:', error);
      setLocationStatus('error');
      setNetworkStatus('error');
      onValidationComplete({ success: false, error: error.message });
    } finally {
      setLoading(false);
    }
  };

  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by this browser'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        }
      );
    });
  };

  const getNetworkInfo = async () => {
    const info = {
      wifiSSID: null, // Will be detected if possible
      connectionType: navigator.connection?.effectiveType || 'unknown',
      ipRange: null, // Will be detected by backend
      online: navigator.onLine
    };

    // Try to get WiFi SSID (limited by browser security)
    try {
      // This is a placeholder - actual WiFi SSID detection requires
      // additional permissions or native mobile app
      if (window.wifiSSID) {
        info.wifiSSID = window.wifiSSID;
      }
    } catch (err) {
      console.log('WiFi SSID detection not available');
    }

    return info;
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-600" />;
      case 'fetching':
        return <RefreshCw className="w-5 h-5 text-blue-600 animate-spin" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
    }
  };

  const getValidationIcon = (isValid) => {
    return isValid ? 
      <CheckCircle className="w-4 h-4 text-green-600" /> : 
      <XCircle className="w-4 h-4 text-red-600" />;
  };

  return (
    <div className="mb-6">
      <h3 className="text-lg font-semibold text-gray-700 mb-4">Location Validation</h3>
      
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Location Status */}
          <div className="flex items-start space-x-3">
            <MapPin className={`w-5 h-5 mt-0.5 ${
              locationStatus === 'success' ? 'text-green-600' :
              locationStatus === 'error' ? 'text-red-600' :
              'text-blue-600'
            }`} />
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-700">GPS Location</p>
              {currentLocation && (
                <div className="mt-1 text-xs text-gray-600">
                  <p>Lat: {currentLocation.latitude.toFixed(6)}</p>
                  <p>Lng: {currentLocation.longitude.toFixed(6)}</p>
                  <p>Accuracy: ±{currentLocation.accuracy.toFixed(0)}m</p>
                </div>
              )}
              <p className="text-xs text-gray-500 mt-1">
                {locationStatus === 'success' ? 'Location acquired' :
                 locationStatus === 'error' ? 'Location failed' :
                 'Getting location...'}
              </p>
            </div>
          </div>

          {/* Network Status */}
          <div className="flex items-start space-x-3">
            <Wifi className={`w-5 h-5 mt-0.5 ${
              networkStatus === 'success' ? 'text-green-600' :
              networkStatus === 'error' ? 'text-red-600' :
              'text-blue-600'
            }`} />
            <div className="flex-1">
              <p className="text-sm font-medium text-gray-700">Network</p>
              {networkInfo && (
                <div className="mt-1 text-xs text-gray-600">
                  <p>Connection: {networkInfo.connectionType}</p>
                  <p>Status: {networkInfo.online ? 'Online' : 'Offline'}</p>
                  {networkInfo.wifiSSID && <p>WiFi: {networkInfo.wifiSSID}</p>}
                </div>
              )}
              <p className="text-xs text-gray-500 mt-1">
                {networkStatus === 'success' ? 'Network detected' :
                 networkStatus === 'error' ? 'Network detection failed' :
                 'Detecting network...'}
              </p>
            </div>
          </div>
        </div>

        {/* Validation Results */}
        {validationResults && (
          <div className="mt-4 pt-4 border-t border-blue-200">
            <p className="text-sm font-medium text-gray-700 mb-2">Validation Results:</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="flex items-center space-x-2">
                {getValidationIcon(validationResults.validationResults?.ipValid)}
                <span className="text-xs text-gray-600">IP Address</span>
              </div>
              <div className="flex items-center space-x-2">
                {getValidationIcon(validationResults.validationResults?.locationValid)}
                <span className="text-xs text-gray-600">Location</span>
              </div>
              <div className="flex items-center space-x-2">
                {getValidationIcon(validationResults.validationResults?.networkValid)}
                <span className="text-xs text-gray-600">Network</span>
              </div>
              <div className="flex items-center space-x-2">
                {getValidationIcon(validationResults.validationResults?.timeValid)}
                <span className="text-xs text-gray-600">Time</span>
              </div>
            </div>

            {validationResults.riskAssessment && (
              <div className="mt-3 p-2 bg-yellow-50 rounded border border-yellow-200">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-yellow-800">
                    Risk Score: {validationResults.riskAssessment.riskScore}
                  </p>
                  {validationResults.riskAssessment.requiresReview && (
                    <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                      Review Required
                    </span>
                  )}
                </div>
                {validationResults.riskAssessment.riskFactors.length > 0 && (
                  <p className="text-xs text-yellow-700 mt-1">
                    Factors: {validationResults.riskAssessment.riskFactors.join(', ')}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Manual Refresh Button */}
        {!loading && (
          <div className="mt-4 flex justify-end">
            <button
              onClick={() => {
                setLoading(true);
                performValidation();
              }}
              className="flex items-center space-x-2 px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Refresh</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LocationValidator;
