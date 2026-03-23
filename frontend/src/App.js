import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from 'react-query';
import { Toaster } from 'react-hot-toast';

// API Configuration
import ApiStartupValidator from './components/ApiStartupValidator';

// Layout Components
import AuthLayout from './components/AuthLayout';
import Layout from './components/Layout';

// Pages
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import TestComponent from './components/TestComponent';
import Employees from './pages/Employees';
import Attendance from './pages/Attendance';
import AttendanceDetailPage from './pages/AttendanceDetailPage';
import Leave from './pages/Leave';
import PayrollPage from './pages/PayrollPage';
// import Performance from './pages/Performance';
// import Recruitment from './pages/Recruitment';
import Profile from './pages/Profile';

// Context
import { AuthProvider } from './contexts/AuthContext';

// Create a client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 3,
      retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 30000),
      refetchOnWindowFocus: true,
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ApiStartupValidator>
          <Router>
            <div className="App">
              <Routes>
                {/* Public Routes */}
                <Route path="/login" element={<AuthLayout><Login /></AuthLayout>} />
                
                {/* Protected Routes */}
                <Route path="/" element={<Layout />}>
                  <Route index element={<Navigate to="/dashboard" replace />} />
                  <Route path="dashboard" element={<Dashboard />} />
                  <Route path="employees" element={<Employees />} />
                  <Route path="attendance" element={<Attendance />} />
                  <Route path="attendance/details" element={<AttendanceDetailPage />} />
                  <Route path="leave" element={<Leave />} />
                  <Route path="payroll" element={<PayrollPage />} />
                  {/* <Route path="performance" element={<Performance />} /> */}
                  {/* <Route path="recruitment" element={<Recruitment />} /> */}
                  <Route path="profile" element={<Profile />} />
                </Route>
                
                {/* 404 Route - redirect to login if not authenticated */}
                <Route path="*" element={<Navigate to="/login" replace />} />
              </Routes>
              
              {/* Global Toast Notifications */}
              <Toaster
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  style: {
                    background: '#363636',
                    color: '#fff',
                  },
                  success: {
                    duration: 3000,
                    iconTheme: {
                      primary: '#22c55e',
                      secondary: '#fff',
                    },
                  },
                  error: {
                    duration: 5000,
                    iconTheme: {
                      primary: '#ef4444',
                      secondary: '#fff',
                    },
                  },
                }}
              />
            </div>
          </Router>
        </ApiStartupValidator>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
