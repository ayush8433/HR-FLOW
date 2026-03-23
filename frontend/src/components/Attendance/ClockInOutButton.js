import React from 'react';
import { Clock, LogIn, LogOut } from 'lucide-react';

const ClockInOutButton = ({ isClockedIn, onClockIn, onClockOut, loading, disabled }) => {
  const currentTime = new Date().toLocaleTimeString([], { 
    hour: '2-digit', 
    minute: '2-digit' 
  });

  const currentDate = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="text-center">
      {/* Current Date and Time Display */}
      <div className="mb-6 p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center justify-center space-x-2 text-gray-600 mb-2">
          <Clock className="w-5 h-5" />
          <span className="text-sm font-medium">{currentDate}</span>
        </div>
        <div className="text-3xl font-bold text-gray-800">
          {currentTime}
        </div>
      </div>

      {/* Clock In/Out Button */}
      <div className="flex justify-center">
        {!isClockedIn ? (
          <button
            onClick={onClockIn}
            disabled={loading || disabled}
            className={`
              relative inline-flex items-center space-x-3 px-8 py-4 
              text-lg font-semibold rounded-xl shadow-lg
              transform transition-all duration-200
              ${loading || disabled
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed scale-95'
                : 'bg-green-600 hover:bg-green-700 text-white hover:scale-105 active:scale-95'
              }
            `}
          >
            {loading ? (
              <>
                <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <LogIn className="w-6 h-6" />
                <span>Clock In</span>
              </>
            )}
          </button>
        ) : (
          <button
            onClick={onClockOut}
            disabled={loading}
            className={`
              relative inline-flex items-center space-x-3 px-8 py-4 
              text-lg font-semibold rounded-xl shadow-lg
              transform transition-all duration-200
              ${loading
                ? 'bg-gray-400 text-gray-200 cursor-not-allowed scale-95'
                : 'bg-red-600 hover:bg-red-700 text-white hover:scale-105 active:scale-95'
              }
            `}
          >
            {loading ? (
              <>
                <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
                <span>Processing...</span>
              </>
            ) : (
              <>
                <LogOut className="w-6 h-6" />
                <span>Clock Out</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Status Message */}
      <div className="mt-4 text-sm text-gray-600">
        {!isClockedIn ? (
          disabled ? (
            <p className="text-yellow-600">
              ⚠️ Complete location validation to clock in
            </p>
          ) : (
            <p>
              Ready to clock in for your shift
            </p>
          )
        ) : (
          <p className="text-green-600 font-medium">
            ✓ Currently clocked in
          </p>
        )}
      </div>

      {/* Additional Information */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
        <h4 className="text-sm font-medium text-blue-900 mb-2">Shift Information</h4>
        <div className="text-xs text-blue-800 space-y-1">
          <div className="flex justify-between">
            <span>Shift Hours:</span>
            <span className="font-medium">7:00 PM - 4:00 AM</span>
          </div>
          <div className="flex justify-between">
            <span>Grace Period:</span>
            <span className="font-medium">10 minutes</span>
          </div>
          <div className="flex justify-between">
            <span>Location Required:</span>
            <span className="font-medium">Yes</span>
          </div>
        </div>
      </div>

      {/* Help Text */}
      <div className="mt-4 text-xs text-gray-500 max-w-md mx-auto">
        <p>
          Make sure you are within the office premises and have location services enabled.
          Attendance is validated using GPS location, network connection, and IP address.
        </p>
      </div>
    </div>
  );
};

export default ClockInOutButton;
