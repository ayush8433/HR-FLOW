import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiClock, FiCalendar, FiInfo, FiEdit2 } from 'react-icons/fi';

const ShiftProfile = ({ employeeId, isOwnProfile = false }) => {
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editMode, setEditMode] = useState(false);
  const [shiftAssignment, setShiftAssignment] = useState('flexible');
  const [shiftHistory, setShiftHistory] = useState([]);

  // Fetch employee data
  const fetchEmployeeData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/employees/${employeeId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch employee data');
      
      const data = await response.json();
      setEmployee(data.employee || data);
      setShiftAssignment(data.employee?.employment?.shiftAssignment || 'flexible');
    } catch (error) {
      toast.error('Error fetching employee data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Update shift assignment
  const updateShiftAssignment = async () => {
    try {
      const response = await fetch(`/api/employees/${employeeId}/shift-assignment`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ 
          shiftAssignment,
          reason: isOwnProfile ? 'Self-update' : 'Manager update'
        })
      });
      
      if (!response.ok) throw new Error('Failed to update shift assignment');
      
      toast.success('Shift assignment updated successfully');
      setEditMode(false);
      fetchEmployeeData(); // Refresh data
    } catch (error) {
      toast.error('Error updating shift assignment: ' + error.message);
    }
  };

  // Fetch shift history
  const fetchShiftHistory = async () => {
    try {
      const response = await fetch(`/api/employees/${employeeId}/shift-history`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setShiftHistory(data.history || []);
      }
    } catch (error) {
      console.error('Error fetching shift history:', error);
    }
  };

  useEffect(() => {
    fetchEmployeeData();
    if (!isOwnProfile) {
      fetchShiftHistory();
    }
  }, [employeeId]);

  const getShiftBadgeColor = (shiftAssignment) => {
    switch (shiftAssignment) {
      case 'day': return 'bg-blue-100 text-blue-800';
      case 'night': return 'bg-purple-100 text-purple-800';
      case 'flexible': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getShiftIcon = (shiftAssignment) => {
    switch (shiftAssignment) {
      case 'day': return '☀️';
      case 'night': return '🌙';
      case 'flexible': return '🔄';
      default: return '❓';
    }
  };

  const getShiftTimeRange = (shiftAssignment) => {
    switch (shiftAssignment) {
      case 'day': return '9:30 AM - 6:30 PM';
      case 'night': return '7:00 PM - 4:00 AM';
      case 'flexible': return 'Both shifts available';
      default: return 'Not specified';
    }
  };

  const getEarlyClockInInfo = (shiftAssignment) => {
    switch (shiftAssignment) {
      case 'day': return 'Can clock in from 8:30 AM (1 hour early)';
      case 'night': return 'Can clock in from 6:00 PM (1 hour early)';
      case 'flexible': return 'Can clock in 1 hour early for either shift';
      default: return 'No early clock-in allowed';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-500">Employee data not found</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Shift Assignment */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-lg font-semibold text-gray-900">Shift Assignment</h3>
          {isOwnProfile && (
            <button
              onClick={() => setEditMode(!editMode)}
              className="text-blue-600 hover:text-blue-800 p-2 rounded-lg hover:bg-blue-50"
            >
              <FiEdit2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {editMode ? (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Shift Assignment
              </label>
              <select
                value={shiftAssignment}
                onChange={(e) => setShiftAssignment(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="day">Day Shift</option>
                <option value="night">Night Shift</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={updateShiftAssignment}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
              >
                Save Changes
              </button>
              <button
                onClick={() => {
                  setEditMode(false);
                  setShiftAssignment(employee.employment?.shiftAssignment || 'flexible');
                }}
                className="px-4 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center space-x-4">
              <span className="text-3xl">{getShiftIcon(employee.employment?.shiftAssignment)}</span>
              <div>
                <span className={`px-3 py-1 inline-flex text-sm leading-5 font-semibold rounded-full ${getShiftBadgeColor(employee.employment?.shiftAssignment)}`}>
                  {employee.employment?.shiftAssignment?.toUpperCase() || 'NOT ASSIGNED'}
                </span>
                <p className="text-sm text-gray-600 mt-1">{getShiftTimeRange(employee.employment?.shiftAssignment)}</p>
              </div>
            </div>
            
            <div className="border-t pt-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Shift Details</h4>
              <div className="space-y-2">
                <div className="flex items-center text-sm">
                  <FiClock className="w-4 h-4 mr-2 text-gray-400" />
                  <span className="text-gray-600">Working Hours:</span>
                  <span className="ml-2 font-medium">{getShiftTimeRange(employee.employment?.shiftAssignment)}</span>
                </div>
                <div className="flex items-center text-sm">
                  <FiCalendar className="w-4 h-4 mr-2 text-gray-400" />
                  <span className="text-gray-600">Early Clock-in:</span>
                  <span className="ml-2 font-medium">{getEarlyClockInInfo(employee.employment?.shiftAssignment)}</span>
                </div>
                <div className="flex items-center text-sm">
                  <FiInfo className="w-4 h-4 mr-2 text-gray-400" />
                  <span className="text-gray-600">Eligibility:</span>
                  <span className="ml-2 font-medium">
                    {employee.employment?.shiftEligibility?.join(', ') || 'None'}
                  </span>
                </div>
              </div>
            </div>

            {/* IT Department Special Notice */}
            {employee.employment?.department === 'IT' && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <FiInfo className="h-5 w-5 text-blue-400" />
                  </div>
                  <div className="ml-3">
                    <h3 className="text-sm font-medium text-blue-800">IT Department Notice</h3>
                    <div className="mt-2 text-sm text-blue-700">
                      <p>IT department employees are assigned to day shift by default. Even with flexible assignment, you can only work day shift hours (8:30 AM - 6:30 PM).</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Shift Guidelines */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Shift Guidelines</h3>
        <div className="space-y-4">
          <div className="border-l-4 border-blue-500 pl-4">
            <h4 className="text-sm font-medium text-gray-900">Day Shift</h4>
            <p className="text-sm text-gray-600 mt-1">
              9:30 AM - 6:30 PM with 15-minute grace period. Can clock in from 8:30 AM.
            </p>
          </div>
          <div className="border-l-4 border-purple-500 pl-4">
            <h4 className="text-sm font-medium text-gray-900">Night Shift</h4>
            <p className="text-sm text-gray-600 mt-1">
              7:00 PM - 4:00 AM with 15-minute grace period. Can clock in from 6:00 PM.
            </p>
          </div>
          <div className="border-l-4 border-green-500 pl-4">
            <h4 className="text-sm font-medium text-gray-900">Flexible</h4>
            <p className="text-sm text-gray-600 mt-1">
              Can work either shift based on clock-in time. IT department employees are restricted to day shift only.
            </p>
          </div>
        </div>
      </div>

      {/* Shift History (for managers/admins) */}
      {!isOwnProfile && shiftHistory.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Shift Assignment History</h3>
          <div className="space-y-3">
            {shiftHistory.map((history, index) => (
              <div key={index} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                <div className="flex items-center space-x-3">
                  <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getShiftBadgeColor(history.oldShift)}`}>
                    {history.oldShift?.toUpperCase()}
                  </span>
                  <span className="text-gray-400">→</span>
                  <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getShiftBadgeColor(history.newShift)}`}>
                    {history.newShift?.toUpperCase()}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-600">{new Date(history.date).toLocaleDateString()}</div>
                  <div className="text-xs text-gray-500">{history.reason}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ShiftProfile;
