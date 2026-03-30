import React from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout = () => {
  const { isAuthenticated, isLoading, user, forceUpdate, isInitialized } = useAuth();
  const location = useLocation();

  // Debug logs removed to reduce console noise

  // Wait for authentication to initialize
  if (!isInitialized) {
    // Debug logs removed to reduce console noise
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (isLoading) {
    // Debug logs removed to reduce console noise
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    // Debug logs removed to reduce console noise
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Debug logs removed to reduce console noise

  return (
    <div key={`${user?._id}-${forceUpdate}-${location.pathname}`} className="min-h-screen bg-gray-50 overflow-x-hidden">
      <div className="flex w-full max-w-[100vw] overflow-x-hidden">
        <Sidebar key={`${user?._id}-${forceUpdate}`} />
        <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
          <Header />
          <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-6">
            <div className="w-full max-w-full overflow-x-hidden">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default Layout;
