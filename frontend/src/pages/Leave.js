import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { safeSerialize } from '../utils/safeErrorUtils';
import LeaveRequestForm from '../components/Leave/LeaveRequestForm';
import LeaveRequestsList from '../components/Leave/LeaveRequestsList';
import LeaveBalanceCard from '../components/Leave/LeaveBalanceCard';
import ApprovalDashboard from '../components/Leave/ApprovalDashboard';
import LeaveStatusTracker from '../components/Leave/LeaveStatusTracker';

const Leave = () => {
  const { user } = useAuth(); // Use AuthContext instead of localStorage
  const [searchParams] = useSearchParams();
  const [activeView, setActiveView] = useState('dashboard');
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [selectedLeaveId, setSelectedLeaveId] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [forceUpdate, setForceUpdate] = useState(Date.now()); // Force re-render

  console.log('🔍 Leave Component - Current User:', safeSerialize(user));
  console.log('🔍 Leave Component - User Role:', user?.role);
  console.log('🔍 Leave Component - Should show request button:', user?.role !== 'admin');

  useEffect(() => {
    // Close request form if user is admin
    if (user?.role === 'admin' && showRequestForm) {
      setShowRequestForm(false);
    }
    
    // Redirect admin from my-requests to dashboard
    if (user?.role === 'admin' && activeView === 'my-requests') {
      setActiveView('dashboard');
    }
  }, [user, showRequestForm, activeView]);

  useEffect(() => {
    // Handle URL parameters for direct navigation
    const view = searchParams.get('view');
    console.log('Leave.js: URL parameter parsed', { view, user: user?.role, userId: user?.id, activeView });
    
    if (view === 'pending-approvals') {
      const canApproveResult = canApprove();
      console.log('Leave.js: canApprove check', { canApproveResult, userRole: user?.role });
      
      if (canApproveResult) {
        console.log('Leave.js: Setting active view to approvals');
        setActiveView('approvals');
        // Set correct active tab based on user role
        if (user?.role === 'admin' || user?.role === 'hr') {
          console.log('Leave.js: Setting active tab to "all" for admin/HR user');
          // This will be passed to ApprovalDashboard and used to set initial tab
        }
      } else {
        console.log('Leave.js: User cannot approve requests, staying on default view');
        console.log('Leave.js: Debugging info:', { user, canApproveResult, activeView });
        console.warn('Leave.js: User cannot approve requests, staying on default view');
      }
    }
  }, [searchParams, user]);

  const handleActionComplete = () => {
    setRefreshKey(prev => prev + 1);
    setShowRequestForm(false);
    setSelectedLeaveId(null);
  };

  const canApprove = () => {
    const result = user?.role === 'manager' || user?.role === 'hr' || user?.role === 'admin';
    console.log('Leave.js: canApprove called', { 
      userRole: user?.role, 
      userId: user?.id, 
      result,
      hasUser: !!user,
      userObject: user
    });
    return result;
  };

  const renderNavigation = () => (
    <div className="mb-6 border-b border-gray-200">
      <nav className="-mb-px flex space-x-8">
        <button
          onClick={() => setActiveView('dashboard')}
          className={`py-2 px-1 border-b-2 font-medium text-sm ${
            activeView === 'dashboard'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          Dashboard
        </button>
        
        {user?.role !== 'admin' && (
          <button
            onClick={() => setActiveView('my-requests')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeView === 'my-requests'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            My Requests
          </button>
        )}

        {canApprove() && (
          <button
            onClick={() => setActiveView('approvals')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeView === 'approvals'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Pending Approvals
          </button>
        )}

        {(user?.role === 'admin' || user?.role === 'hr') && (
          <button
            onClick={() => setActiveView('all-requests')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeView === 'all-requests'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            All Requests
          </button>
        )}
      </nav>
    </div>
  );

  const renderDashboard = () => (
    <div className="space-y-6">
      {/* Quick Actions */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h2>
        <div className={`grid gap-4 ${user?.role === 'admin' ? 'grid-cols-1 md:grid-cols-1' : 'grid-cols-1 md:grid-cols-3'}`}>
          {console.log('Leave Dashboard - User Role:', user?.role, 'Show Request Button:', user?.role !== 'admin')}
          {user?.role !== 'admin' && (
            <button
              onClick={() => setShowRequestForm(true)}
              className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors"
            >
              <div className="text-2xl mb-2">📝</div>
              <div className="font-medium text-gray-900">Request Leave</div>
              <div className="text-sm text-gray-500">Submit a new leave request</div>
            </button>
          )}
          
          {user?.role !== 'admin' && (
            <button
              onClick={() => setActiveView('my-requests')}
              className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors"
            >
              <div className="text-2xl mb-2">📋</div>
              <div className="font-medium text-gray-900">My Requests</div>
              <div className="text-sm text-gray-500">View your leave history</div>
            </button>
          )}

          {canApprove() && (
            <button
              onClick={() => setActiveView('approvals')}
              className="p-4 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors"
            >
              <div className="text-2xl mb-2">✅</div>
              <div className="font-medium text-gray-900">Approvals</div>
              <div className="text-sm text-gray-500">Review pending requests</div>
            </button>
          )}
        </div>
      </div>

      {/* Leave Balance */}
      <LeaveBalanceCard userId={user?.id} compact={false} />

      {/* Recent Requests */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Recent Requests</h2>
        </div>
        <div className="p-6">
          <LeaveRequestsList
            userId={user?.id}
            showActions={true}
            showStatusTracker={true}
            filters={{ limit: 5 }}
            onActionComplete={handleActionComplete}
          />
        </div>
      </div>
    </div>
  );

  const renderMyRequests = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-gray-900">My Leave Requests</h2>
        {user?.role !== 'admin' && (
          <button
            onClick={() => setShowRequestForm(true)}
            className="btn-primary"
          >
            Request Leave
          </button>
        )}
      </div>
      
      <LeaveRequestsList
        userId={user?.id}
        showActions={true}
        showStatusTracker={true}
        onActionComplete={handleActionComplete}
        key={refreshKey}
      />
    </div>
  );

  const renderApprovals = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Pending Approvals</h2>
      <ApprovalDashboard
        userRole={user?.role}
        userId={user?.id}
        key={refreshKey}
      />
    </div>
  );

  const renderAllRequests = () => (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">All Leave Requests</h2>
      <LeaveRequestsList
        showActions={false}
        showStatusTracker={true}
        onActionComplete={handleActionComplete}
        key={refreshKey}
      />
    </div>
  );

  const renderContent = () => {
    switch (activeView) {
      case 'dashboard':
        return renderDashboard();
      case 'my-requests':
        return renderMyRequests();
      case 'approvals':
        return renderApprovals();
      case 'all-requests':
        return renderAllRequests();
      default:
        return renderDashboard();
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Leave Management</h1>
        <p className="mt-2 text-gray-600">Manage leave requests and balances</p>
      </div>

      {/* Navigation */}
      {renderNavigation()}

      {/* Content */}
      {renderContent()}

      {/* Leave Request Form Modal */}
      {console.log('🔍 Modal Check - showRequestForm:', showRequestForm, 'User Role:', user?.role)}
      {showRequestForm && user?.role !== 'admin' && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-4/5 lg:w-3/4 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">Request Leave</h3>
                <button
                  onClick={() => setShowRequestForm(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <LeaveRequestForm
                onSubmit={handleActionComplete}
                onCancel={() => setShowRequestForm(false)}
              />
            </div>
          </div>
        </div>
      )}

      {/* Leave Status Tracker Modal */}
      {selectedLeaveId && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-11/12 md:w-4/5 lg:w-2/3 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-medium text-gray-900">Leave Status Tracker</h3>
                <button
                  onClick={() => setSelectedLeaveId(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
              
              <LeaveStatusTracker leaveId={selectedLeaveId} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Leave;
