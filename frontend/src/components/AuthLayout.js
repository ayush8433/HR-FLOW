import React from 'react';

const AuthLayout = ({ children }) => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <div className="mx-auto h-12 w-12 flex items-center justify-center rounded-full bg-primary-100">
            <h1 className="text-2xl font-bold text-primary-600">HR</h1>
          </div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-gray-900">
            HRFlow
          </h2>
          <p className="mt-2 text-center text-sm text-gray-600">
            Comprehensive HR Management System
          </p>
        </div>
        {children}
      </div>
    </div>
  );
};

export default AuthLayout;
