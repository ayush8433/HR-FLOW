import React, { useState, useEffect } from 'react';
import { MapPin, Wifi, Clock, AlertTriangle, Shield, CheckCircle, XCircle } from 'lucide-react';
import LocationValidator from './LocationValidator';
import AuthenticationStatus from './AuthenticationStatus';
import ClockInOutButton from './ClockInOutButton';
import { attendanceAPI } from '../../services/api';

const AttendanceDashboard = () => {
  const [todayAttendance, setTodayAttendance] = useState(null);
  const [validationStatus, setValidationStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [locationPermission, setLocationPermission] = useState('prompt');

  useEffect(() => {
    fetchTodayAttendance();
    checkLocationPermission();
  }, []);

  const fetchTodayAttendance = async () => {
    try {
      const response = await attendanceAPI.getTodayAttendance();
      setTodayAttendance(response.attendances[0] || null);
    } catch (err) {
      console.error('Error fetching today\'s attendance:', err);
      setError('Failed to fetch attendance data');
    }
  };

  const checkLocationPermission = async () => {
    if ('geolocation' in navigator) {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      setLocationPermission(permission.state);
      
      permission.addEventListener('change', () => {
        setLocationPermission(permission.state);
      });
    }
  };

  const requestLocationPermission = async () => {
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        });
      });
      
      setLocationPermission('granted');
      await validateAttendance(position);
    } catch (err) {
      console.error('Location permission denied:', err);
      setLocationPermission('denied');
      setError('Location permission is required for attendance validation');
    }
  };

  const validateAttendance = async (position) => {
    setLoading(true);
    setError(null);
    
    try {
      const locationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy
      };

      // Get WiFi network info if available
      const networkInfo = await getNetworkInfo();

      const response = await attendanceAPI.validateAttendance({
        location: locationData,
        networkInfo
      });

      setValidationStatus(response.validation);
    } catch (err) {
      console.error('Validation error:', err);
      setError(err.response?.data?.message || 'Validation failed');
    } finally {
      setLoading(false);
    }
  };

  const getNetworkInfo = async () => {
    // Note: WiFi SSID detection requires HTTPS and user interaction
    // This is a simplified version - in production, you might need
    // additional permissions or use a different approach
    return {
      wifiSSID: null, // Will be filled by client-side detection
      connectionType: navigator.connection?.effectiveType || 'unknown',
      ipRange: null // Will be detected by backend
    };
  };

  const handleClockIn = async () => {
    if (!validationStatus || validationStatus.success === false) {
      setError('Please validate your location first');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        });
      });

      const locationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: new Date().toISOString()
      };

      const networkInfo = await getNetworkInfo();

      const response = await attendanceAPI.clockIn({
        location: locationData,
        networkInfo
      });

      setTodayAttendance(response.attendance);
      setValidationStatus(null);
    } catch (err) {
      console.error('Clock in error:', err);
      setError(err.response?.data?.message || 'Clock in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleClockOut = async () => {
    setLoading(true);
    setError(null);

    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        });
      });

      const locationData = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: new Date().toISOString()
      };

      const networkInfo = await getNetworkInfo();

      const response = await attendanceAPI.clockOut({
        location: locationData,
        networkInfo
      });

      setTodayAttendance(response.attendance);
      setValidationStatus(null);
    } catch (err) {
      console.error('Clock out error:', err);
      setError(err.response?.data?.message || 'Clock out failed');
    } finally {
      setLoading(false);
    }
  };

  const isClockedIn = todayAttendance && todayAttendance.clockIn.time && !todayAttendance.clockOut.time;

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="bg-white rounded-lg shadow-lg p-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-6">Attendance Dashboard</h2>
        
        {/* Location Permission Status */}
        {locationPermission !== 'granted' && (
          <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center space-x-3">
              <MapPin className="w-5 h-5 text-yellow-600" />
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  Location Permission Required
                </p>
                <p className="text-sm text-yellow-600">
                  Please enable location services to mark attendance
                </p>
              </div>
              <button
                onClick={requestLocationPermission}
                className="ml-auto px-4 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 transition-colors"
              >
                Enable Location
              </button>
            </div>
          </div>
        )}

        {/* Error Display */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-center space-x-3">
              <XCircle className="w-5 h-5 text-red-600" />
              <p className="text-sm text-red-800">{error}</p>
            </div>
          </div>
        )}

        {/* Today's Status */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-700 mb-3">Today's Status</h3>
          {todayAttendance ? (
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="flex items-center space-x-3">
                  <Clock className="w-5 h-5 text-blue-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-600">Clock In</p>
                    <p className="text-sm text-gray-800">
                      {new Date(todayAttendance.clockIn.time).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
                
                {todayAttendance.clockOut.time && (
                  <div className="flex items-center space-x-3">
                    <Clock className="w-5 h-5 text-green-600" />
                    <div>
                      <p className="text-sm font-medium text-gray-600">Clock Out</p>
                      <p className="text-sm text-gray-800">
                        {new Date(todayAttendance.clockOut.time).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                )}
                
                <div className="flex items-center space-x-3">
                  <Shield className="w-5 h-5 text-purple-600" />
                  <div>
                    <p className="text-sm font-medium text-gray-600">Status</p>
                    <p className="text-sm font-medium capitalize">
                      <span className={`inline-flex px-2 py-1 text-xs rounded-full ${
                        todayAttendance.status === 'present' ? 'bg-green-100 text-green-800' :
                        todayAttendance.status === 'late' ? 'bg-yellow-100 text-yellow-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {todayAttendance.status}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
              
              {todayAttendance.totalHours && (
                <div className="mt-4 pt-4 border-t border-gray-200">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Total Hours:</span>
                    <span className="font-medium">{todayAttendance.totalHours.toFixed(2)}</span>
                  </div>
                  {todayAttendance.overtimeHours > 0 && (
                    <div className="flex justify-between text-sm mt-1">
                      <span className="text-gray-600">Overtime:</span>
                      <span className="font-medium text-orange-600">{todayAttendance.overtimeHours.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="bg-gray-50 rounded-lg p-4 text-center text-gray-500">
              No attendance record for today
            </div>
          )}
        </div>

        {/* Location Validation */}
        {locationPermission === 'granted' && !isClockedIn && (
          <LocationValidator
            onValidationComplete={setValidationStatus}
            loading={loading}
            setLoading={setLoading}
          />
        )}

        {/* Authentication Status */}
        {validationStatus && (
          <AuthenticationStatus validationStatus={validationStatus} />
        )}

        {/* Clock In/Out Button */}
        <ClockInOutButton
          isClockedIn={isClockedIn}
          onClockIn={handleClockIn}
          onClockOut={handleClockOut}
          loading={loading}
          disabled={!validationStatus || validationStatus.success === false}
        />
      </div>
    </div>
  );
};

export default AttendanceDashboard;
