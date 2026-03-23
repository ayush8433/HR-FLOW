import React from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import Sidebar from './Sidebar';
import Header from './Header';

const Layout = () => {
  const { isAuthenticated, isLoading, user, forceUpdate, isInitialized } = useAuth();
  const location = useLocation();

  console.log('Layout: Rendering', { 
    isAuthenticated, 
    isLoading, 
    isInitialized,
    userId: user?._id, 
    userName: user?.profile?.firstName,
    forceUpdate,
    pathname: location.pathname
  });

  // Wait for authentication to initialize
  if (!isInitialized) {
    console.log('Layout: Waiting for auth initialization');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (isLoading) {
    console.log('Layout: Showing loading state');
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    console.log('Layout: Not authenticated, redirecting to login');
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  console.log('Layout: Rendering authenticated layout for user', user?.profile?.firstName);

  return (
    <div key={`${user?._id}-${forceUpdate}-${location.pathname}`} className="min-h-screen bg-gray-50">
      <div className="flex">
        <Sidebar key={`${user?._id}-${forceUpdate}`} />
        <div className="flex-1 flex flex-col">
          <Header />
          <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 p-6">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};

export default Layout;
