import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiClock, FiMapPin, FiWifi, FiAlertCircle, FiCheckCircle } from 'react-icons/fi';

const ShiftAwareClockInWidget = () => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isClockedIn, setIsClockedIn] = useState(false);
  const [currentAttendance, setCurrentAttendance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [shiftInfo, setShiftInfo] = useState(null);
  const [validationStatus, setValidationStatus] = useState(null);

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Check current attendance status
  const checkAttendanceStatus = async () => {
    try {
      const response = await fetch('/api/attendance/status', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setIsClockedIn(data.isActive);
        setCurrentAttendance(data.attendance);
        setShiftInfo(data.shift);
      }
    } catch (error) {
      console.error('Error checking attendance status:', error);
    }
  };

  // Get shift eligibility info
  const getShiftEligibility = async () => {
    try {
      const response = await fetch('/api/employees/shift-eligibility', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setValidationStatus(data);
      }
    } catch (error) {
      console.error('Error getting shift eligibility:', error);
    }
  };

  useEffect(() => {
    checkAttendanceStatus();
    getShiftEligibility();
    
    // Refresh status every 30 seconds
    const statusTimer = setInterval(() => {
      checkAttendanceStatus();
      getShiftEligibility();
    }, 30000);
    
    return () => clearInterval(statusTimer);
  }, []);

  // Handle clock in
  const handleClockIn = async () => {
    if (loading) return;
    
    setLoading(true);
    try {
      // Get location
      let location = null;
      if (navigator.geolocation) {
        location = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              resolve({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
                accuracy: position.coords.accuracy
              });
            },
            (error) => {
              console.warn('Location access denied:', error);
              resolve(null);
            },
            { timeout: 10000 }
          );
        });
      }

      // Get network info
      const networkInfo = {
        wifiSSID: 'Unknown', // This would be detected by the frontend
        connectionType: navigator.connection?.effectiveType || 'unknown'
      };

      const response = await fetch('/api/attendance/clock-in', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          location,
          networkInfo,
          notes: ''
        })
      });

      const data = await response.json();

      if (response.ok) {
        setIsClockedIn(true);
        setCurrentAttendance(data.data);
        setShiftInfo(data.shift);
        
        // Show appropriate success message
        if (data.shift.earlyClockIn) {
          toast.success(`Clocked in ${data.shift.earlyClockInMinutes} minutes early for ${data.shift.name}! 🎯`);
        } else {
          toast.success(`Clocked in successfully for ${data.shift.name}! ✅`);
        }
        
        checkAttendanceStatus();
      } else {
        toast.error(data.message || 'Failed to clock in');
      }
    } catch (error) {
      toast.error('Error clocking in: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle clock out
  const handleClockOut = async () => {
    if (loading) return;
    
    setLoading(true);
    try {
      const response = await fetch('/api/attendance/clock-out', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          location: currentAttendance?.clockIn?.location,
          notes: ''
        })
      });

      const data = await response.json();

      if (response.ok) {
        setIsClockedIn(false);
        setCurrentAttendance(null);
        toast.success(`Clocked out successfully! Total hours: ${data.summary?.totalHours || 'N/A'} ⏱️`);
        checkAttendanceStatus();
      } else {
        toast.error(data.message || 'Failed to clock out');
      }
    } catch (error) {
      toast.error('Error clocking out: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Get shift status message
  const getShiftStatusMessage = () => {
    if (!validationStatus) return 'Checking shift eligibility...';
    
    if (!validationStatus.eligible) {
      return validationStatus.message || 'Not eligible for clock-in at this time';
    }
    
    if (validationStatus.earlyClockIn) {
      return `Early clock-in: ${validationStatus.earlyClockInMinutes} minutes before ${validationStatus.name}`;
    }
    
    return `Eligible for ${validationStatus.name}`;
  };

  // Get validation icon
  const getValidationIcon = () => {
    if (!validationStatus) return <FiClock className="w-5 h-5 text-gray-400 animate-spin" />;
    
    if (!validationStatus.eligible) return <FiAlertCircle className="w-5 h-5 text-red-500" />;
    
    if (validationStatus.earlyClockIn) return <FiClock className="w-5 h-5 text-orange-500" />;
    
    return <FiCheckCircle className="w-5 h-5 text-green-500" />;
  };

  // Get validation color
  const getValidationColor = () => {
    if (!validationStatus) return 'text-gray-600 bg-gray-100';
    
    if (!validationStatus.eligible) return 'text-red-700 bg-red-100';
    
    if (validationStatus.earlyClockIn) return 'text-orange-700 bg-orange-100';
    
    return 'text-green-700 bg-green-100';
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit', 
      second: '2-digit',
      hour12: true 
    });
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 max-w-md mx-auto">
      {/* Current Time Display */}
      <div className="text-center mb-6">
        <div className="text-4xl font-bold text-gray-900 mb-2">
          {formatTime(currentTime)}
        </div>
        <div className="text-sm text-gray-600">
          {formatDate(currentTime)}
        </div>
      </div>

      {/* Shift Status */}
      {validationStatus && (
        <div className={`mb-6 p-4 rounded-lg border ${getValidationColor().split(' ')[1]} border-opacity-50`}>
          <div className="flex items-center space-x-3">
            {getValidationIcon()}
            <div className="flex-1">
              <div className={`font-medium ${getValidationColor().split(' ')[0]}`}>
                {validationStatus.name || 'Shift Detection'}
              </div>
              <div className="text-sm opacity-75">
                {getShiftStatusMessage()}
              </div>
              {validationStatus.eligible && (
                <div className="text-xs opacity-75 mt-1">
                  Hours: {validationStatus.start} - {validationStatus.end}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Current Attendance Status */}
      {isClockedIn && currentAttendance && (
        <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-blue-800">Currently Clocked In</span>
            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
              shiftInfo?.type === 'day' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
            }`}>
              {shiftInfo?.name || 'Unknown Shift'}
            </span>
          </div>
          <div className="text-sm text-blue-700">
            Clock-in time: {new Date(currentAttendance.clockIn.time).toLocaleTimeString()}
          </div>
          {currentAttendance.earlyClockIn && (
            <div className="text-xs text-blue-600 mt-1">
              Early clock-in: {currentAttendance.earlyClockInMinutes} minutes
            </div>
          )}
        </div>
      )}

      {/* Clock In/Out Button */}
      <button
        onClick={isClockedIn ? handleClockOut : handleClockIn}
        disabled={loading || (validationStatus && !validationStatus.eligible && !isClockedIn)}
        className={`w-full py-4 px-6 rounded-lg font-semibold text-white transition-all duration-200 ${
          loading 
            ? 'bg-gray-400 cursor-not-allowed' 
            : isClockedIn 
              ? 'bg-red-600 hover:bg-red-700 active:bg-red-800' 
              : validationStatus?.eligible 
                ? 'bg-green-600 hover:bg-green-700 active:bg-green-800'
                : 'bg-gray-400 cursor-not-allowed'
        }`}
      >
        {loading ? (
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white mr-2"></div>
            Processing...
          </div>
        ) : isClockedIn ? (
          <div className="flex items-center justify-center">
            <FiClock className="w-5 h-5 mr-2" />
            Clock Out
          </div>
        ) : (
          <div className="flex items-center justify-center">
            <FiClock className="w-5 h-5 mr-2" />
            Clock In
          </div>
        )}
      </button>

      {/* Validation Messages */}
      {validationStatus && !validationStatus.eligible && !isClockedIn && (
        <div className="mt-4 p-3 bg-red-50 rounded-lg border border-red-200">
          <div className="flex items-start space-x-2">
            <FiAlertCircle className="w-4 h-4 text-red-500 mt-0.5" />
            <div className="text-sm text-red-700">
              {validationStatus.message}
            </div>
          </div>
        </div>
      )}

      {/* Early Clock-in Info */}
      {validationStatus?.earlyClockIn && !isClockedIn && (
        <div className="mt-4 p-3 bg-orange-50 rounded-lg border border-orange-200">
          <div className="flex items-start space-x-2">
            <FiClock className="w-4 h-4 text-orange-500 mt-0.5" />
            <div className="text-sm text-orange-700">
              You're clocking in {validationStatus.earlyClockInMinutes} minutes early. 
              This will be recorded but won't affect your attendance status.
            </div>
          </div>
        </div>
      )}

      {/* Location & Network Status */}
      <div className="mt-6 pt-4 border-t border-gray-200">
        <div className="flex justify-between text-xs text-gray-500">
          <div className="flex items-center space-x-1">
            <FiMapPin className="w-3 h-3" />
            <span>Location: {currentAttendance?.clockIn?.location ? 'Detected' : 'Not detected'}</span>
          </div>
          <div className="flex items-center space-x-1">
            <FiWifi className="w-3 h-3" />
            <span>Network: Connected</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ShiftAwareClockInWidget;
