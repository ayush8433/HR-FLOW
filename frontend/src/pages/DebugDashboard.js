import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { safeSerialize } from '../utils/safeErrorUtils';

const DebugDashboard = () => {
  const { user, isAuthenticated, isLoading } = useAuth();

  console.log('DebugDashboard: Component state', safeSerialize({ 
    user, 
    isAuthenticated, 
    isLoading,
    userId: user?._id,
    userName: user?.profile?.firstName 
  }));

  return (
    <div className="p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Debug Dashboard</h1>
        <p className="mt-2 text-gray-600">Debug Information</p>
      </div>

      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Authentication Status</h2>
        <div className="space-y-4">
          <div>
            <span className="text-sm text-gray-500">Is Authenticated:</span>
            <span className="ml-2 font-medium">{isAuthenticated ? 'YES' : 'NO'}</span>
          </div>
          <div>
            <span className="text-sm text-gray-500">Is Loading:</span>
            <span className="ml-2 font-medium">{isLoading ? 'YES' : 'NO'}</span>
          </div>
          <div>
            <span className="text-sm text-gray-500">User ID:</span>
            <span className="ml-2 font-medium">{user?._id || 'NULL'}</span>
          </div>
          <div>
            <span className="text-sm text-gray-500">User Name:</span>
            <span className="ml-2 font-medium">{user?.profile?.firstName || 'NULL'} {user?.profile?.lastName || ''}</span>
          </div>
          <div>
            <span className="text-sm text-gray-500">User Email:</span>
            <span className="ml-2 font-medium">{user?.email || 'NULL'}</span>
          </div>
          <div>
            <span className="text-sm text-gray-500">User Role:</span>
            <span className="ml-2 font-medium">{user?.role || 'NULL'}</span>
          </div>
          <div>
            <span className="text-sm text-gray-500">Token:</span>
            <span className="ml-2 font-mono text-xs">{localStorage.getItem('token') ? 'EXISTS' : 'NULL'}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">Test Content</h2>
        <p>If you can see this content, the React component is rendering properly.</p>
        <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded">
          <p className="text-green-800">✅ Dashboard component is working!</p>
        </div>
      </div>
    </div>
  );
};

export default DebugDashboard;
