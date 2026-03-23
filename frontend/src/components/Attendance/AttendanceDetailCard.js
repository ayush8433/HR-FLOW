import React from 'react';
import {
  ClockIcon,
  MapPinIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
  UserIcon,
  BuildingOfficeIcon,
  CalendarIcon
} from '@heroicons/react/24/outline';

const AttendanceDetailCard = ({ attendance }) => {
  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const calculateWorkingHours = (clockIn, clockOut) => {
    if (!clockIn || !clockOut) return 'N/A';
    
    const start = new Date(clockIn);
    const end = new Date(clockOut);
    const diffMs = end - start;
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${diffHours}h ${diffMinutes}m`;
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      present: {
        color: 'bg-green-100 text-green-800',
        icon: CheckCircleIcon,
        text: 'Present'
      },
      late: {
        color: 'bg-yellow-100 text-yellow-800',
        icon: ExclamationTriangleIcon,
        text: 'Late'
      },
      absent: {
        color: 'bg-red-100 text-red-800',
        icon: XCircleIcon,
        text: 'Absent'
      },
      onLeave: {
        color: 'bg-blue-100 text-blue-800',
        icon: CalendarIcon,
        text: 'On Leave'
      }
    };

    const config = statusConfig[status] || statusConfig.present;
    const Icon = config.icon;

    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${config.color}`}>
        <Icon className="h-3 w-3 mr-1" />
        {config.text}
      </span>
    );
  };

  const getLocationStatus = (location) => {
    if (!location) return { status: 'unknown', text: 'No location data', color: 'text-gray-500' };
    
    if (location.verified) {
      return { status: 'verified', text: 'Location verified', color: 'text-green-600' };
    } else {
      return { status: 'unverified', text: 'Location not verified', color: 'text-yellow-600' };
    }
  };

  const employee = attendance.employee;
  const locationStatus = getLocationStatus(attendance.location);
  const workingHours = calculateWorkingHours(attendance.clockIn?.time, attendance.clockOut?.time);

  return (
    <div className="p-6 hover:bg-gray-50 transition-colors">
      <div className="flex items-start justify-between">
        {/* Employee Information */}
        <div className="flex items-start space-x-4">
          {/* Employee Avatar */}
          <div className="flex-shrink-0">
            {employee?.profile?.photo ? (
              <img
                className="h-12 w-12 rounded-full"
                src={employee.profile.photo}
                alt={`${employee.profile.firstName} ${employee.profile.lastName}`}
              />
            ) : (
              <div className="h-12 w-12 rounded-full bg-gray-300 flex items-center justify-center">
                <UserIcon className="h-6 w-6 text-gray-600" />
              </div>
            )}
          </div>

          {/* Employee Details */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-3">
              <h4 className="text-lg font-medium text-gray-900 truncate">
                {employee?.profile?.firstName} {employee?.profile?.lastName}
              </h4>
              {getStatusBadge(attendance.status)}
            </div>

            <div className="mt-1 flex items-center space-x-4 text-sm text-gray-500">
              <span>ID: {employee?.employment?.employeeId || 'N/A'}</span>
              <span className="flex items-center">
                <BuildingOfficeIcon className="h-4 w-4 mr-1" />
                {employee?.employment?.department || 'N/A'}
              </span>
              <span>{employee?.employment?.position || 'N/A'}</span>
            </div>

            {/* Attendance Details */}
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 text-sm">
              {/* Clock In */}
              <div className="flex items-center space-x-2">
                <ClockIcon className="h-4 w-4 text-gray-400" />
                <div>
                  <div className="font-medium text-gray-700">Clock In</div>
                  <div className="text-gray-900">{formatTime(attendance.clockIn?.time)}</div>
                </div>
              </div>

              {/* Clock Out */}
              <div className="flex items-center space-x-2">
                <ClockIcon className="h-4 w-4 text-gray-400" />
                <div>
                  <div className="font-medium text-gray-700">Clock Out</div>
                  <div className="text-gray-900">{formatTime(attendance.clockOut?.time)}</div>
                </div>
              </div>

              {/* Working Hours */}
              <div className="flex items-center space-x-2">
                <ClockIcon className="h-4 w-4 text-gray-400" />
                <div>
                  <div className="font-medium text-gray-700">Total Hours</div>
                  <div className="text-gray-900">{workingHours}</div>
                </div>
              </div>

              {/* Location */}
              <div className="flex items-center space-x-2">
                <MapPinIcon className="h-4 w-4 text-gray-400" />
                <div>
                  <div className="font-medium text-gray-700">Location</div>
                  <div className={locationStatus.color}>{locationStatus.text}</div>
                </div>
              </div>

              {/* Date */}
              <div className="flex items-center space-x-2">
                <CalendarIcon className="h-4 w-4 text-gray-400" />
                <div>
                  <div className="font-medium text-gray-700">Date</div>
                  <div className="text-gray-900">{formatDate(attendance.date)}</div>
                </div>
              </div>
            </div>

            {/* Late Arrival Details */}
            {attendance.status === 'late' && attendance.shiftDetails && (
              <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <div className="flex items-center text-yellow-800 text-sm">
                  <ExclamationTriangleIcon className="h-4 w-4 mr-2" />
                  <span className="font-medium">Late Arrival Details</span>
                </div>
                <div className="mt-1 text-yellow-700 text-sm">
                  Late by {attendance.shiftDetails.lateMinutes || 0} minutes
                  {attendance.shiftDetails.gracePeriodUsed && ` (Grace period: ${attendance.shiftDetails.gracePeriodUsed} minutes used)`}
                </div>
                {attendance.shiftDetails.salaryDeductionApplied && (
                  <div className="mt-1 text-yellow-700 text-sm font-medium">
                    Salary deduction applied: ${attendance.shiftDetails.deductionAmount || '0.00'}
                  </div>
                )}
              </div>
            )}

            {/* Location Details */}
            {attendance.location && (
              <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-md">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Address:</span>
                    <span className="ml-2 text-gray-900">
                      {attendance.location.address || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Coordinates:</span>
                    <span className="ml-2 text-gray-900">
                      {attendance.location.latitude?.toFixed(6) || 'N/A'}, {attendance.location.longitude?.toFixed(6) || 'N/A'}
                    </span>
                  </div>
                  {attendance.location.timestamp && (
                    <div>
                      <span className="font-medium text-gray-700">Location Time:</span>
                      <span className="ml-2 text-gray-900">
                        {formatTime(attendance.location.timestamp)}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="font-medium text-gray-700">Accuracy:</span>
                    <span className="ml-2 text-gray-900">
                      {attendance.location.accuracy ? `${attendance.location.accuracy}m` : 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Notes */}
            {attendance.notes && (
              <div className="mt-3">
                <span className="font-medium text-gray-700 text-sm">Notes:</span>
                <p className="mt-1 text-sm text-gray-900">{attendance.notes}</p>
              </div>
            )}
          </div>
        </div>

        {/* Status Indicator */}
        <div className="flex flex-col items-end space-y-2">
          <div className="text-right">
            <div className="text-sm text-gray-500">Status</div>
            <div className="mt-1">
              {getStatusBadge(attendance.status)}
            </div>
          </div>
          
          {attendance.totalHours && (
            <div className="text-right">
              <div className="text-sm text-gray-500">Hours Today</div>
              <div className="text-lg font-semibold text-gray-900">
                {attendance.totalHours.toFixed(2)}h
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AttendanceDetailCard;
