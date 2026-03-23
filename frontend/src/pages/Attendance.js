import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import AdminAttendanceDashboard from '../components/Attendance/AdminAttendanceDashboard';
import EmployeeAttendanceView from '../components/Attendance/EmployeeAttendanceView';

const Attendance = () => {
  const { user } = useAuth();

  // Check if user is admin or HR
  const isAdminOrHR = user?.role === 'admin' || user?.role === 'hr';

  if (isAdminOrHR) {
    return <AdminAttendanceDashboard />;
  }

  // Regular employee view
  return <EmployeeAttendanceView />;
};

export default Attendance;
