import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const DashboardDebug = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading } = useAuth();

  console.log('DashboardDebug: Rendering', { 
    user, 
    isAuthenticated, 
    isLoading,
    userId: user?._id,
    userName: user?.profile?.firstName 
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading authentication...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-red-600 mb-4">Not Authenticated</h2>
          <p className="text-gray-600 mb-4">Please log in to view the dashboard.</p>
          <button
            onClick={() => navigate('/login')}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard (Debug Mode)</h1>
        <p className="mt-2 text-gray-600">Welcome back, {user?.profile?.firstName}!</p>
      </div>

      {/* Debug Information */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Debug Information</h2>
        <div className="space-y-2">
          <p><strong>User ID:</strong> {user?._id || 'N/A'}</p>
          <p><strong>Name:</strong> {user?.profile?.firstName} {user?.profile?.lastName}</p>
          <p><strong>Email:</strong> {user?.email}</p>
          <p><strong>Role:</strong> {user?.role}</p>
          <p><strong>Authenticated:</strong> {isAuthenticated ? 'Yes' : 'No'}</p>
          <p><strong>Loading:</strong> {isLoading ? 'Yes' : 'No'}</p>
        </div>
      </div>

      {/* Test Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Total Employees</h3>
          <p className="text-3xl font-bold text-blue-600">24</p>
          <p className="text-sm text-gray-500">+2 from last month</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Present Today</h3>
          <p className="text-3xl font-bold text-green-600">18</p>
          <p className="text-sm text-gray-500">75% attendance</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Leave Requests</h3>
          <p className="text-3xl font-bold text-yellow-600">3</p>
          <p className="text-sm text-gray-500">Pending approval</p>
        </div>
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Payroll Processed</h3>
          <p className="text-3xl font-bold text-purple-600">12</p>
          <p className="text-sm text-gray-500">This month</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <button 
            onClick={() => navigate('/attendance')}
            className="p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
          >
            <h3 className="font-medium text-blue-700">Attendance</h3>
            <p className="text-sm text-blue-600">View attendance</p>
          </button>
          <button 
            onClick={() => navigate('/employees')}
            className="p-4 bg-green-50 rounded-lg hover:bg-green-100 transition-colors"
          >
            <h3 className="font-medium text-green-700">Employees</h3>
            <p className="text-sm text-green-600">Manage staff</p>
          </button>
          <button 
            onClick={() => navigate('/leave')}
            className="p-4 bg-yellow-50 rounded-lg hover:bg-yellow-100 transition-colors"
          >
            <h3 className="font-medium text-yellow-700">Leave</h3>
            <p className="text-sm text-yellow-600">Leave requests</p>
          </button>
          <button 
            onClick={() => navigate('/payroll')}
            className="p-4 bg-purple-50 rounded-lg hover:bg-purple-100 transition-colors"
          >
            <h3 className="font-medium text-purple-700">Payroll</h3>
            <p className="text-sm text-purple-600">View payroll</p>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DashboardDebug;
