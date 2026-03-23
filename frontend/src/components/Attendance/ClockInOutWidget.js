import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import toast from 'react-hot-toast';
import {
  ClockIcon,
  MapPinIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  ShieldCheckIcon
} from '@heroicons/react/24/outline';
import { attendanceAPI } from '../../services/api';
import { safeFormatTime, safeFormatDate } from '../../utils/dateUtils';
import { useAuth } from '../../contexts/AuthContext';

const ClockInOutWidget = () => {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState(null);
  const [networkInfo, setNetworkInfo] = useState(null);
  const [locationOverride, setLocationOverride] = useState(false);

  // Get user info from auth context - moved before hooks to avoid temporal dead zone
  const userId = user?._id || user?.id || 'anonymous';
  const userRole = user?.role || 'employee';
  const userEmail = user?.email || 'anonymous';
  const isAdmin = ['admin', 'hr'].includes(userRole);

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Get user's location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: new Date()
          });
        },
        (error) => {
          console.error('Error getting location:', error);
        }
      );
    }

    // Get network info (simplified)
    const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (connection) {
      setNetworkInfo({
        wifiSSID: connection.effectiveType || 'unknown',
        connectionType: connection.type || 'unknown'
      });
    }
  }, []);

  // Get work duration status for active attendance
  const { data: workDurationData } = useQuery(
    ['workDurationStatus', userId],
    () => attendanceAPI.getWorkDurationStatus(),
    {
      enabled: isAuthenticated && userId !== 'anonymous' && userRole !== 'admin',
      refetchInterval: 30000, // Refresh every 30 seconds
      cacheTime: 15000,
      staleTime: 10000
    }
  );

  // Get today's attendance - always call the hook but handle conditional logic inside
  const { data: todayAttendanceData, isLoading, refetch } = useQuery(
    ['todayAttendance', userId, userEmail, new Date().toISOString().slice(0, 10)],
    () => attendanceAPI.getTodayAttendance(),
    {
      refetchInterval: isAuthenticated && !!userId && userId !== 'anonymous' && userRole !== 'admin' ? 60000 : false,
      cacheTime: 30000,
      staleTime: 15000,
      enabled: true, // Always enabled to keep hook count consistent
      onSuccess: (data) => {
        if (process.env.NODE_ENV === 'development' && isAuthenticated && userId !== 'anonymous' && userRole !== 'admin') {
          console.log('ClockInOutWidget: API Success for user', userId, ':', data);
          console.log('ClockInOutWidget: attendances array:', data?.attendances);
          console.log('ClockInOutWidget: data structure:', JSON.stringify(data, null, 2));
        }
      },
      onError: (error) => {
        if (process.env.NODE_ENV === 'development' && isAuthenticated && userId !== 'anonymous' && userRole !== 'admin') {
          console.log('Query Error for user', userId, ':', error);
        }
      }
    }
  );

  // Extract the current user's attendance record (not just the first one)
  // Only process if user is authenticated and not admin
  const todayAttendance = (isAuthenticated && userId !== 'anonymous' && userRole !== 'admin') 
    ? (() => {
        // Handle different API response structures
        const attendances = todayAttendanceData?.attendances || todayAttendanceData?.data?.attendances || [];
        
        if (process.env.NODE_ENV === 'development' && userId !== 'anonymous') {
          console.log('ClockInOutWidget: Processing attendances:', attendances);
          console.log('ClockInOutWidget: Raw data:', todayAttendanceData);
        }
        
        return attendances.find(att => {
          // Handle both populated and non-populated employee fields
          if (!att.employee) return false;
          
          // Try multiple ways to match the employee ID
          const employeeId = att.employee._id || att.employee.id || att.employee;
          
          // Convert to string for consistent comparison
          const employeeIdStr = employeeId?.toString();
          const userIdStr = userId?.toString();
          
          if (process.env.NODE_ENV === 'development' && userId !== 'anonymous') {
            console.log('ClockInOutWidget: Comparing IDs:', {
              employeeId: employeeIdStr,
              userId: userIdStr,
              match: employeeIdStr === userIdStr
            });
          }
          
          return employeeIdStr === userIdStr;
        });
      })()
    : null;
  
  // Calculate isClockedIn early to avoid temporal dead zone
  const isClockedIn = !!(todayAttendance?.clockIn?.time && !todayAttendance?.clockOut?.time);
  const isLate = todayAttendance?.status === 'late';
  const lateMinutes = todayAttendance?.shiftDetails?.lateMinutes || 0;
  
  // Debug logging in development (limited and throttled)
  const debugLogRef = React.useRef(0);
  if (process.env.NODE_ENV === 'development' && userId !== 'anonymous' && debugLogRef.current % 5 === 0) {
    debugLogRef.current += 1;
    console.log('=== ATTENDANCE DEBUG ===');
    console.log('Current User ID:', userId);
    console.log('User Email:', userEmail);
    console.log('User Role:', userRole);
    console.log('Attendances Array Length:', todayAttendanceData?.attendances?.length || 0);
    console.log('Attendances Array:', todayAttendanceData?.attendances);
    console.log('Filtered Attendance for Current User:', todayAttendance);
    console.log('ClockIn Time:', todayAttendance?.clockIn?.time);
    console.log('ClockOut Time:', todayAttendance?.clockOut?.time);
    console.log('Final isClockedIn:', isClockedIn);
    console.log('Button should show:', isClockedIn ? 'Clock Out' : 'Clock In');
    console.log('========================');
  } else {
    debugLogRef.current += 1;
  }

  // Get current month's late arrival summary - always call the hook
  const { data: historyData } = useQuery(
    ['attendanceHistory', userId, new Date().toISOString().slice(0, 7)],
    () => attendanceAPI.getHistory({ limit: 30 }),
    {
      cacheTime: 300000,
      staleTime: 60000,
      enabled: true // Always enabled to keep hook count consistent
    }
  );

  // Calculate late arrival summary from history - only for authenticated non-admin users
  const lateArrivalSummary = React.useMemo(() => {
    if (!isAuthenticated || userId === 'anonymous' || userRole === 'admin' || !historyData?.attendances) {
      return null;
    }
    
    const currentMonth = new Date();
    const currentMonthAttendances = historyData.attendances.filter(att => {
      const attDate = new Date(att.date);
      return attDate.getMonth() === currentMonth.getMonth() && 
             attDate.getFullYear() === currentMonth.getFullYear();
    });
    
    const lateArrivals = currentMonthAttendances.filter(att => att.status === 'late');
    const totalLateMinutes = lateArrivals.reduce((sum, att) => sum + (att.shiftDetails?.lateMinutes || 0), 0);
    
    return {
      summary: {
        lateArrivals: lateArrivals.length,
        totalLateMinutes: totalLateMinutes,
        remainingLateEntries: Math.max(0, 3 - lateArrivals.length),
        maxAllowedLatePerMonth: 3,
        salaryDeductionApplied: lateArrivals.length >= 3,
        totalDeductionAmount: lateArrivals.length >= 3 ? totalLateMinutes * 0.5 : 0
      }
    };
  }, [historyData, isAuthenticated, userId, userRole]);

  // Clock in mutation
  const clockInMutation = useMutation(attendanceAPI.clockIn, {
    onSuccess: (data) => {
      // Show success message with access level information
      let successMessage = data.message || 'Clocked in successfully!';
      
      if (data.validation?.accessLevel) {
        switch (data.validation.accessLevel) {
          case 'full':
            successMessage += ' ✓ Full validation passed';
            toast.success(successMessage, { duration: 4000 });
            break;
          case 'limited':
            successMessage += ' ⚠️ Limited access - location validation required';
            toast.success(successMessage, { duration: 4000 });
            setTimeout(() => {
              toast('Ensure you are within office geofence for full validation', { 
                icon: 'ℹ️',
                duration: 6000 
              });
            }, 1000);
            break;
          case 'override':
            successMessage += ' 🔓 Admin override applied';
            toast.success(successMessage, { duration: 4000 });
            break;
          default:
            toast.success(successMessage);
            break;
        }
      } else {
        toast.success(successMessage);
      }
      
      // Display late arrival warnings from the new enhanced system
      if (data.warnings && data.warnings.length > 0) {
        data.warnings.forEach((warning, index) => {
          setTimeout(() => {
            switch (warning.severity) {
              case 'error':
                toast.error(warning.message, { duration: 6000 });
                break;
              case 'warning':
                toast.warning(warning.message, { duration: 5000 });
                break;
              case 'info':
                toast(warning.message, { icon: 'ℹ️', duration: 5000 });
                break;
              default:
                toast(warning.message, { duration: 4000 });
                break;
            }
          }, 1000 + (index * 1500)); // Stagger warnings
        });
      }
      
      // Show late arrival policy information from latePolicy
      if (data.latePolicy) {
        const { monthlyLateCount, salaryDeductionActive, maxLateEntries, deductionPercentage } = data.latePolicy;
        
        if (salaryDeductionActive) {
          setTimeout(() => {
            toast.error(`Salary deduction (${deductionPercentage}% for 4 days) is now active for this month`, {
              duration: 7000
            });
          }, 2000);
        } else if (monthlyLateCount > 0) {
          const remaining = maxLateEntries - monthlyLateCount;
          setTimeout(() => {
            toast.warning(`${remaining} late entry${remaining !== 1 ? 's' : ''} remaining before salary deduction`, {
              duration: 5000
            });
          }, 2000);
        }
      }
      
      // Legacy support for old warning format
      if (data.lateArrivalWarning || lateArrivalSummary?.summary?.salaryDeductionApplied) {
        const warning = data.lateArrivalWarning || lateArrivalSummary.summary;
        if (warning.salaryDeductionApplied) {
          setTimeout(() => {
            toast.error(`Salary deduction applied: $${warning.deductionAmount?.toFixed(2) || '0.00'}`, {
              duration: 6000
            });
          }, 1500);
        } else if (warning.remainingLateEntries <= 1) {
          setTimeout(() => {
            toast.warning(`Only ${warning.remainingLateEntries} late entry remaining this month!`, {
              duration: 5000
            });
          }, 1500);
        }
      }
      
      // Show risk assessment warning if high risk
      if (data.validation?.requiresReview) {
        setTimeout(() => {
          toast.warning('⚠️ Your attendance has been flagged for admin review due to location validation', {
            duration: 7000
          });
        }, 2000);
      }
      
      // Invalidate and refetch queries more aggressively
      queryClient.invalidateQueries(['todayAttendance', userId]);
      queryClient.invalidateQueries(['attendanceHistory', userId]);
      
      // Force an immediate refetch to ensure UI updates
      setTimeout(() => {
        refetch();
      }, 100);
    },
    onError: (error) => {
      const errorData = error.response?.data;
      const message = errorData?.message || 'Failed to clock in';
      
      // Show main error message
      toast.error(message, { duration: 4000 });
      
      // Show detailed error messages based on validation failures
      if (errorData?.errors) {
        const errors = errorData.errors;
        
        // Show location errors with delay
        if (errors.location) {
          setTimeout(() => {
            toast.error(`📍 ${errors.location}`, { duration: 5000 });
          }, 1000);
        }
        
        // Show network errors with delay
        if (errors.network) {
          setTimeout(() => {
            toast.error(`📶 ${errors.network}`, { duration: 5000 });
          }, 1500);
        }
        
        // Show IP errors with delay
        if (errors.ip) {
          setTimeout(() => {
            toast.error(`🌐 ${errors.ip}`, { duration: 5000 });
          }, 2000);
        }
        
        // Show time errors with delay
        if (errors.time) {
          setTimeout(() => {
            toast.error(`⏰ ${errors.time}`, { duration: 5000 });
          }, 2500);
        }
        
        // Show guidance if available
        if (errorData?.guidance) {
          setTimeout(() => {
            const guidanceText = errorData.guidance.location || errorData.guidance.time || errorData.guidance.network;
            if (guidanceText) {
              toast(`💡 ${guidanceText}`, { 
                duration: 8000 
              });
            }
          }, 3000);
        }
      }
    }
  });

  // Clock out mutation
  const clockOutMutation = useMutation(attendanceAPI.clockOut, {
    onSuccess: (data) => {
      toast.success(data.message || 'Clocked out successfully!', { duration: 4000 });
      queryClient.invalidateQueries(['todayAttendance', userId]);
      queryClient.invalidateQueries(['attendanceHistory', userId]);
      queryClient.invalidateQueries(['workDurationStatus', userId]);
      
      // Force an immediate refetch to ensure UI updates
      setTimeout(() => {
        refetch();
      }, 100);
      
      // Show work duration information
      if (data.workDuration) {
        const { duration, isMinimumMet, shortfall, warnings } = data.workDuration;
        
        setTimeout(() => {
          if (isMinimumMet) {
            toast.success(`Work duration: ${duration} ✓`, {
              icon: '⏱️',
              duration: 4000
            });
          } else {
            toast.error(`Work duration: ${duration} (Short by ${shortfall.toFixed(1)}h)`, {
              icon: '⚠️',
              duration: 6000
            });
          }
        }, 1000);
      }
      
      // Show work duration warnings
      if (data.warnings && data.warnings.length > 0) {
        data.warnings.forEach((warning, index) => {
          setTimeout(() => {
            switch (warning.severity) {
              case 'error':
                toast.error(warning.message, { duration: 6000 });
                break;
              case 'warning':
                toast.warning(warning.message, { duration: 5000 });
                break;
              case 'info':
                toast(warning.message, { icon: 'ℹ️', duration: 5000 });
                break;
              default:
                toast(warning.message, { duration: 4000 });
                break;
            }
          }, 1500 + (index * 1000));
        });
      }
      
      // Show working hours summary if available
      if (data.summary?.totalHours) {
        setTimeout(() => {
          toast(`Total hours today: ${data.summary.totalHours.toFixed(2)}h`, {
            icon: '📊',
            duration: 5000
          });
        }, 2000);
      }
    },
    onError: (error) => {
      const errorData = error.response?.data;
      const message = errorData?.message || 'Failed to clock out';
      
      toast.error(message, { duration: 4000 });
      
      // Show work duration specific errors
      if (errorData?.workDuration) {
        const { requirements, guidance } = errorData;
        
        setTimeout(() => {
          toast.error(`Minimum work hours: ${requirements.minimumHours}h (You worked ${requirements.actualHours.toFixed(1)}h)`, {
            duration: 6000
          });
        }, 1000);
        
        if (guidance?.suggestedClockOutTime) {
          setTimeout(() => {
            const suggestedTime = new Date(guidance.suggestedClockOutTime).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit'
            });
            toast(`Suggested clock out time: ${suggestedTime}`, {
              icon: '💡',
              duration: 5000
            });
          }, 2000);
        }
      }
      
      // Show additional guidance for common clock out errors
      if (message.includes('No active clock-in')) {
        setTimeout(() => {
          toast('Please clock in first before clocking out', {
            icon: 'ℹ️',
            duration: 5000
          });
        }, 1000);
      }
      
      // Show work duration warnings from error response
      if (errorData?.warnings && errorData.warnings.length > 0) {
        errorData.warnings.forEach((warning, index) => {
          setTimeout(() => {
            toast.warning(warning.message, { duration: 5000 });
          }, 2500 + (index * 1000));
        });
      }
    }
  });

  // Hide clock-in widget for admin, anonymous, or unauthenticated users
  if (userRole === 'admin' || userId === 'anonymous' || !isAuthenticated || authLoading) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4 border border-gray-200 min-w-[280px]">
        <div className="text-center">
          <div className="text-lg font-semibold text-gray-600 mb-2">
            {authLoading ? 'Loading...' : userRole === 'admin' ? 'Admin Access' : 'User Not Logged In'}
          </div>
          <div className="text-sm text-gray-500">
            {authLoading ? 'Please wait...' : userRole === 'admin' ? 'Admin users do not need to clock in/out' : 'Please log in to use clock in/out functionality'}
          </div>
        </div>
      </div>
    );
  }

  const handleClockIn = () => {
    // Validate working hours before attempting clock in
    if (!isWithinWorkingHours()) {
      toast.error('Cannot clock in outside working hours (7:00 PM - 4:00 AM)', {
        duration: 5000
      });
      return;
    }
    
    // Show immediate feedback
    toast.loading('Validating location and clocking in...', { id: 'clockin-loading' });
    
    clockInMutation.mutate({
      location,
      networkInfo,
      locationOverride: isAdmin && locationOverride
    }, {
      onSettled: () => {
        toast.dismiss('clockin-loading');
      }
    });
  };

  const handleClockOut = () => {
    // Show immediate feedback
    toast.loading('Clocking out...', { id: 'clockout-loading' });
    
    clockOutMutation.mutate({
      location,
      networkInfo
    }, {
      onSettled: () => {
        toast.dismiss('clockout-loading');
      }
    });
  };

  // Format current time
  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  // Check if within working hours (7 PM - 4 AM)
  const isWithinWorkingHours = () => {
    const hour = currentTime.getHours();
    return (hour >= 19) || (hour < 4);
  };

  const isLoadingAction = clockInMutation.isLoading || clockOutMutation.isLoading;
  // Only show loading state for authenticated non-admin users
  const shouldShowLoading = isLoading && isAuthenticated && userId !== 'anonymous' && userRole !== 'admin';

  if (shouldShowLoading || (!isAuthenticated || authLoading)) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4 border border-gray-200">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
          <div className="h-8 bg-gray-200 rounded w-1/2"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-4 border border-gray-200 min-w-[280px]">
      {/* Current Time Display */}
      <div className="text-center mb-3">
        <div className="text-2xl font-bold text-gray-900">
          {formatTime(currentTime)}
        </div>
        <div className="text-xs text-gray-500">
          {safeFormatDate(currentTime, {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
          })}
        </div>
        {/* Debug refresh button - always visible in development */}
        {process.env.NODE_ENV === 'development' && (
          <div className="flex gap-2 justify-center mt-2">
            <button 
              onClick={() => refetch()}
              className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Refresh Data
            </button>
            <button 
              onClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
              className="px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600"
            >
              Clear Cache
            </button>
            <button 
              onClick={async () => {
                try {
                  const response = await fetch('/api/attendance/demo/clear', {
                    method: 'DELETE',
                    headers: {
                      'Authorization': `Bearer ${localStorage.getItem('token')}`
                    }
                  });
                  if (response.ok) {
                    toast.success('Demo data cleared successfully!');
                    refetch();
                  } else {
                    toast.error('Failed to clear demo data');
                  }
                } catch (error) {
                  toast.error('Error clearing demo data');
                }
              }}
              className="px-2 py-1 text-xs bg-orange-500 text-white rounded hover:bg-orange-600"
            >
              Clear Demo
            </button>
            <button 
              onClick={async () => {
                try {
                  console.log('Manual API call to /attendance/today');
                  const response = await fetch('/api/attendance/today', {
                    headers: {
                      'Authorization': `Bearer ${localStorage.getItem('token')}`
                    }
                  });
                  const data = await response.json();
                  console.log('Manual API response:', data);
                  toast.success('Manual API call completed - check console');
                } catch (error) {
                  console.error('Manual API call error:', error);
                  toast.error('Manual API call failed');
                }
              }}
              className="px-2 py-1 text-xs bg-purple-500 text-white rounded hover:bg-purple-600"
            >
              Manual API
            </button>
          </div>
        )}
      </div>

      {/* Admin Override Controls */}
      {isAdmin && !isClockedIn && (
        <div className="mb-3 p-2 bg-purple-50 border border-purple-200 rounded">
          <div className="flex items-center justify-between">
            <label className="flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={locationOverride}
                onChange={(e) => setLocationOverride(e.target.checked)}
                className="mr-2 h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
              />
              <span className="text-sm text-purple-800 flex items-center">
                <ShieldCheckIcon className="h-4 w-4 mr-1" />
                Location Override
              </span>
            </label>
          </div>
          {locationOverride && (
            <div className="mt-1 text-xs text-purple-600">
              Bypass location validation for approved remote work
            </div>
          )}
        </div>
      )}

      {/* Validation Status */}
      {todayAttendance?.validation && (
        <div className="mb-3">
          <div className={`flex items-center justify-center space-x-2 px-3 py-2 rounded-full text-xs font-medium ${
            todayAttendance.validation.accessLevel === 'full' 
              ? 'bg-green-100 text-green-800 border border-green-200'
              : todayAttendance.validation.accessLevel === 'limited'
              ? 'bg-amber-100 text-amber-800 border border-amber-200'
              : todayAttendance.validation.accessLevel === 'override'
              ? 'bg-purple-100 text-purple-800 border border-purple-200'
              : 'bg-gray-100 text-gray-800 border border-gray-200'
          }`}>
            {todayAttendance.validation.accessLevel === 'full' && '✓ Full Validation'}
            {todayAttendance.validation.accessLevel === 'limited' && '⚠️ Limited Access'}
            {todayAttendance.validation.accessLevel === 'override' && '🔓 Admin Override'}
            
            {todayAttendance.validation.requiresReview && (
              <span className="ml-1 text-red-600">• Review Required</span>
            )}
          </div>
          
          {todayAttendance.validation.riskScore > 50 && (
            <div className="mt-1 text-center text-xs text-red-600">
              Risk Score: {todayAttendance.validation.riskScore}
            </div>
          )}
        </div>
      )}

      {/* Work Duration Status for Clocked In Users */}
      {isClockedIn && workDurationData && (
        <div className="mb-4">
          <div className={`p-3 rounded-lg border ${
            workDurationData.workDurationValidation?.isMinimumMet
              ? 'bg-green-50 border-green-200'
              : 'bg-amber-50 border-amber-200'
          }`}>
            <div className="text-center">
              <div className="text-sm font-semibold text-gray-800 mb-2">
                Work Duration
              </div>
              <div className="text-lg font-bold text-gray-900">
                {workDurationData.currentWorkDuration?.duration || '0h 0m'}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                Minimum required: {workDurationData.requirements?.minimumWorkHours || 9} hours
              </div>
              
              {/* Progress indicator */}
              <div className="mt-2">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className={`h-2 rounded-full transition-all duration-300 ${
                      workDurationData.workDurationValidation?.isMinimumMet
                        ? 'bg-green-500'
                        : 'bg-amber-500'
                    }`}
                    style={{
                      width: `${Math.min(100, (workDurationData.currentWorkDuration?.durationHours || 0) / (workDurationData.requirements?.minimumWorkHours || 9) * 100)}%`
                    }}
                  ></div>
                </div>
              </div>
              
              {/* Time until minimum */}
              {workDurationData.workDurationValidation?.timeUntilMinimum && 
               workDurationData.workDurationValidation.timeUntilMinimum !== 'Minimum duration met' && (
                <div className="text-xs text-amber-700 mt-2">
                  Time until minimum: {workDurationData.workDurationValidation.timeUntilMinimum}
                </div>
              )}
              
              {/* Expected clock out time */}
              {workDurationData.workDurationValidation?.expectedClockOutTime && (
                <div className="text-xs text-gray-600 mt-1">
                  Suggested clock out: {new Date(workDurationData.workDurationValidation.expectedClockOutTime).toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              )}
            </div>
          </div>
          
          {/* Work Duration Warnings */}
          {workDurationData.workDurationValidation?.warnings && 
           workDurationData.workDurationValidation.warnings.length > 0 && (
            <div className="mt-2 space-y-1">
              {workDurationData.workDurationValidation.warnings.map((warning, index) => (
                <div 
                  key={index}
                  className={`text-xs p-2 rounded border ${
                    warning.severity === 'error' 
                      ? 'bg-red-50 border-red-200 text-red-700'
                      : warning.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'bg-blue-50 border-blue-200 text-blue-700'
                  }`}
                >
                  <div className="flex items-center">
                    {warning.severity === 'error' && <ExclamationTriangleIcon className="h-3 w-3 mr-1 flex-shrink-0" />}
                    {warning.severity === 'warning' && <ExclamationTriangleIcon className="h-3 w-3 mr-1 flex-shrink-0" />}
                    <span className="text-xs">{warning.message}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Late Arrival Counter */}
      {lateArrivalSummary?.summary && (
        <div className="mb-3 p-2 bg-amber-50 border border-amber-200 rounded">
          <div className="flex items-center justify-between">
            <span className="text-sm text-amber-800">
              Late this month: {lateArrivalSummary.summary.lateArrivals}/3
            </span>
            <span className="text-xs text-amber-600">
              ({lateArrivalSummary.summary.remainingLateEntries} remaining)
            </span>
          </div>
          {lateArrivalSummary.summary.salaryDeductionApplied && (
            <div className="mt-1 text-xs text-red-700 font-medium">
              50% salary deduction applied
            </div>
          )}
        </div>
      )}

      {/* Attendance Status with Enhanced Visual Indicators */}
      <div className="mb-4">
        <div className={`flex items-center justify-center space-x-2 px-3 py-2 rounded-full text-sm font-medium ${
          isClockedIn 
            ? 'bg-green-100 text-green-800 border border-green-200' 
            : 'bg-gray-100 text-gray-800 border border-gray-200'
        }`}>
          {isClockedIn ? (
            <>
              <CheckCircleIcon className="h-4 w-4" />
              <span>Clocked In</span>
              <div className="h-2 w-2 bg-green-500 rounded-full animate-pulse"></div>
            </>
          ) : (
            <>
              <XCircleIcon className="h-4 w-4" />
              <span>Not Clocked In</span>
            </>
          )}
        </div>
        
        {/* Enhanced status message for clocked-in users */}
        {isClockedIn && (
          <div className="mt-2 text-center">
            <div className="text-sm font-medium text-green-700">
              You are currently clocked in
            </div>
            <div className="text-xs text-green-600">
              Click "Clock Out" when you're done working
            </div>
          </div>
        )}
        
        {/* Enhanced debug info in development */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-2 p-2 bg-gray-100 border border-gray-300 rounded text-xs">
            <div className="font-semibold text-gray-700 mb-1">Debug Information:</div>
            <div className="space-y-1">
              <div><span className="font-medium">isClockedIn:</span> {String(isClockedIn)}</div>
              <div><span className="font-medium">hasClockIn:</span> {String(!!todayAttendance?.clockIn?.time)}</div>
              <div><span className="font-medium">hasClockOut:</span> {String(!!todayAttendance?.clockOut?.time)}</div>
              <div><span className="font-medium">hasAttendance:</span> {String(!!todayAttendance)}</div>
              <div><span className="font-medium">User ID:</span> {userId}</div>
              <div><span className="font-medium">User Role:</span> {userRole}</div>
              <div><span className="font-medium">Total Attendances:</span> {todayAttendanceData?.attendances?.length || 0}</div>
              {todayAttendance && (
                <>
                  <div><span className="font-medium">Attendance ID:</span> {todayAttendance._id}</div>
                  <div><span className="font-medium">Clock In Time:</span> {todayAttendance.clockIn?.time || 'null'}</div>
                  <div><span className="font-medium">Clock Out Time:</span> {todayAttendance.clockOut?.time || 'null'}</div>
                  <div><span className="font-medium">Status:</span> {todayAttendance.status || 'null'}</div>
                  <div><span className="font-medium">Employee ID:</span> {todayAttendance.employee?._id || todayAttendance.employee || 'null'}</div>
                </>
              )}
              {todayAttendanceData?.attendances && todayAttendanceData.attendances.length > 0 && (
                <div className="mt-2">
                  <div className="font-medium">All Attendances:</div>
                  {todayAttendanceData.attendances.map((att, idx) => (
                    <div key={idx} className="ml-2 text-gray-600">
                      #{idx}: ID={att._id}, Emp={att.employee?._id || att.employee}, In={!!att.clockIn?.time}, Out={!!att.clockOut?.time}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Late Arrival Warning */}
      {isLate && (
        <div className="mt-2 p-2 bg-amber-50 border border-amber-200 rounded">
          <div className="flex items-center justify-center text-amber-600 text-sm font-medium mb-1">
            <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
            <span>Clocked in late</span>
          </div>
          {lateMinutes > 0 && (
            <div className="text-xs text-amber-700 text-center">
              {lateMinutes} minutes late
            </div>
          )}
        </div>
      )}

      {/* Enhanced Late Arrival Policy Information */}
      {todayAttendance?.lateArrivalTracking && (
        <div className={`mt-2 p-2 border rounded ${
          todayAttendance.lateArrivalTracking.salaryDeductionActive 
            ? 'bg-red-50 border-red-200' 
            : 'bg-amber-50 border-amber-200'
        }`}>
          <div className="text-xs font-medium text-center mb-1">
            {todayAttendance.lateArrivalTracking.salaryDeductionActive ? (
              <span className="text-red-700">
                ⚠️ Salary Deduction Active
              </span>
            ) : (
              <span className="text-amber-700">
                Late Arrival Policy
              </span>
            )}
          </div>
          <div className="text-xs text-center space-y-1">
            <div className="text-gray-600">
              Late arrivals this month: {todayAttendance.lateArrivalTracking.monthlyLateCount}/3
            </div>
            {!todayAttendance.lateArrivalTracking.salaryDeductionActive && (
              <div className="text-gray-500">
                {3 - todayAttendance.lateArrivalTracking.monthlyLateCount} remaining before deduction
              </div>
            )}
            {todayAttendance.lateArrivalTracking.salaryDeductionActive && (
              <div className="text-red-600 font-medium">
                50% salary deduction for 4 days
              </div>
            )}
          </div>
        </div>
      )}

      {/* Display warnings from late arrival tracking */}
      {todayAttendance?.lateArrivalTracking?.warnings && 
       todayAttendance.lateArrivalTracking.warnings.length > 0 && (
        <div className="mt-2 space-y-1">
          {todayAttendance.lateArrivalTracking.warnings.map((warning, index) => (
            <div 
              key={index}
              className={`text-xs p-2 rounded border ${
                warning.severity === 'error' 
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : warning.severity === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-blue-50 border-blue-200 text-blue-700'
              }`}
            >
              <div className="flex items-center">
                {warning.severity === 'error' && <ExclamationTriangleIcon className="h-3 w-3 mr-1 flex-shrink-0" />}
                {warning.severity === 'warning' && <ExclamationTriangleIcon className="h-3 w-3 mr-1 flex-shrink-0" />}
                <span className="text-xs">{warning.message}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Working Hours Indicator */}
      <div className="text-center">
        <div className={`text-xs px-2 py-1 rounded-full ${
          isWithinWorkingHours() 
            ? 'bg-green-100 text-green-800' 
            : 'bg-gray-100 text-gray-600'
        }`}>
          {isWithinWorkingHours() ? 'Within Working Hours' : 'Outside Working Hours'}
        </div>
      </div>

      {/* Clock In/Out Button with Enhanced Visual Feedback */}
      <button
        onClick={isClockedIn ? handleClockOut : handleClockIn}
        disabled={isLoadingAction || (!isWithinWorkingHours() && !isClockedIn)}
        className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-all duration-200 transform hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-2 ${
          isClockedIn
            ? 'bg-red-600 hover:bg-red-700 focus:ring-red-500 shadow-red-200 shadow-lg'
            : isWithinWorkingHours()
            ? 'bg-green-600 hover:bg-green-700 focus:ring-green-500 shadow-green-200 shadow'
            : 'bg-gray-400 cursor-not-allowed'
        } ${isLoadingAction ? 'opacity-50 cursor-not-allowed' : ''} focus:outline-none focus:ring-2 focus:ring-offset-2`}
        title={!isWithinWorkingHours() && !isClockedIn ? 'Clock in only available during working hours (7:00 PM - 4:00 AM)' : ''}
      >
        {isLoadingAction ? (
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
            <span>{isClockedIn ? 'Clocked Out...' : 'Clocking In...'}</span>
          </div>
        ) : (
          <>
            {isClockedIn ? (
              <div className="flex items-center justify-center">
                <XCircleIcon className="h-4 w-4 mr-2" />
                <span>Clock Out</span>
                <div className="ml-2 h-2 w-2 bg-white rounded-full animate-pulse"></div>
              </div>
            ) : (
              <div className="flex items-center justify-center">
                <CheckCircleIcon className="h-4 w-4 mr-2" />
                <span>Clock In</span>
              </div>
            )}
          </>
        )}
      </button>
      
      {/* Emergency Clock Out Button - Development Only */}
      {process.env.NODE_ENV === 'development' && !isClockedIn && todayAttendanceData?.attendances?.length > 0 && (
        <button
          onClick={() => {
            // Force clock out by finding any attendance record without clock out
            const anyAttendance = todayAttendanceData.attendances.find(att => 
              att.clockIn?.time && !att.clockOut?.time
            );
            if (anyAttendance) {
              console.log('Emergency clock out for attendance:', anyAttendance._id);
              clockOutMutation.mutate({
                location,
                networkInfo
              });
            } else {
              toast.error('No active attendance found for emergency clock out');
            }
          }}
          className="w-full mt-2 py-2 px-4 rounded-lg font-semibold text-orange-600 bg-orange-100 border border-orange-300 hover:bg-orange-200 transition-colors"
        >
          🚨 Emergency Clock Out (Dev)
        </button>
      )}
      
      {/* Additional visual cue for clocked-in state */}
      {isClockedIn && (
        <div className="mt-2 text-center">
          <div className="text-xs text-red-600 font-medium animate-pulse">
            ⚠️ Remember to clock out before leaving
          </div>
        </div>
      )}

      {/* Location Status */}
      {location && (
        <div className="mt-3 flex items-center text-xs text-gray-500">
          <MapPinIcon className="h-3 w-3 mr-1" />
          <span>
            {location.accuracy ? `±${Math.round(location.accuracy)}m` : 'Location detected'}
          </span>
        </div>
      )}

      {/* Clock In/Out Times */}
      {todayAttendance && (
        <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-600">
          {todayAttendance.clockIn?.time && (
            <div className="flex justify-between">
              <span>Clock In:</span>
              <span>{safeFormatTime(todayAttendance.clockIn.time)}</span>
            </div>
          )}
          {todayAttendance.clockOut?.time && (
            <div className="flex justify-between">
              <span>Clock Out:</span>
              <span>{safeFormatTime(todayAttendance.clockOut.time)}</span>
            </div>
          )}
          {todayAttendance.totalHours && (
            <div className="flex justify-between font-medium">
              <span>Total Hours:</span>
              <span>{todayAttendance.totalHours.toFixed(2)}h</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ClockInOutWidget;
