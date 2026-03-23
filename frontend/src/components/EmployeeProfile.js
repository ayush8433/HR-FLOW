import React, { useState, useEffect } from 'react';
import { employeeAPI } from '../services/api';
import EmployeeForm from './EmployeeForm';

const EmployeeProfile = ({ employeeId, onClose, onEdit }) => {
  const [employee, setEmployee] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    if (employeeId) {
      // Validate employee ID before making API calls
      if (!employeeId || employeeId === 'undefined' || employeeId === 'null') {
        setError('Invalid employee ID provided');
        setLoading(false);
        return;
      }
      fetchEmployeeData();
    }
  }, [employeeId]);

  const fetchEmployeeData = async () => {
    try {
      setLoading(true);
      setError('');

      const [employeeResponse, dashboardResponse] = await Promise.all([
        employeeAPI.getById(employeeId),
        employeeAPI.getDashboard(employeeId)
      ]);

      // Handle different response structures for employee data - API returns { message, employee } but axios wraps it
      const employee = employeeResponse.data?.employee || employeeResponse.employee || employeeResponse.data?.data?.employee || employeeResponse.data;
      
      // Handle different response structures for dashboard data
      const dashboard = dashboardResponse.data?.dashboard || dashboardResponse.dashboard || dashboardResponse.data?.data?.dashboard || dashboardResponse.data;

      if (!employee) {
        setError('Employee not found. The employee may have been deleted or you may not have permission to view this employee.');
        return;
      }
      setEmployee(employee);
      setDashboard(dashboard);
    } catch (err) {
      console.error('Error fetching employee data:', err);
      if (err.response?.status === 404) {
        setError('Employee not found. The employee may have been deleted or you may not have permission to view this employee.');
      } else if (err.response?.status === 403) {
        setError('Access denied. You do not have permission to view this employee\'s profile.');
      } else {
        setError('Failed to fetch employee data. Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return 'bg-green-100 text-green-800';
      case 'inactive': return 'bg-gray-100 text-gray-800';
      case 'on-leave': return 'bg-yellow-100 text-yellow-800';
      case 'terminated': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'admin': return 'bg-purple-100 text-purple-800';
      case 'hr': return 'bg-blue-100 text-blue-800';
      case 'manager': return 'bg-indigo-100 text-indigo-800';
      case 'employee': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    if (!amount) return 'N/A';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div className="relative top-20 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-lg bg-white">
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !employee) {
    return (
      <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div className="relative top-20 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-lg bg-white">
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
            {error || 'Employee not found'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-6xl shadow-lg rounded-lg bg-white max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">Employee Profile</h2>
          <div className="flex space-x-2">
            <button
              onClick={() => onEdit(employeeId)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Edit
            </button>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Profile Header */}
        <div className="bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg p-6 mb-6 text-white">
          <div className="flex items-center">
            <div className="flex-shrink-0 h-20 w-20 rounded-full bg-white flex items-center justify-center">
              <span className="text-2xl font-bold text-blue-600">
                {employee.profile.firstName.charAt(0)}{employee.profile.lastName.charAt(0)}
              </span>
            </div>
            <div className="ml-6">
              <h3 className="text-2xl font-bold">
                {employee.profile.firstName} {employee.profile.lastName}
              </h3>
              <p className="text-blue-100">{employee.employment.position}</p>
              <div className="flex items-center space-x-4 mt-2">
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(employee.role)}`}>
                  {employee.role.charAt(0).toUpperCase() + employee.role.slice(1)}
                </span>
                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(employee.status)}`}>
                  {employee.status.charAt(0).toUpperCase() + employee.status.slice(1).replace('-', ' ')}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            {['overview', 'employment', 'emergency', 'dashboard'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        <div className="space-y-6">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Personal Information</h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-500">Full Name</span>
                    <p className="text-gray-900">{employee.profile.firstName} {employee.profile.lastName}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Email</span>
                    <p className="text-gray-900">{employee.email}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Phone</span>
                    <p className="text-gray-900">{employee.profile.phone || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Date of Birth</span>
                    <p className="text-gray-900">{formatDate(employee.profile.dateOfBirth)}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Gender</span>
                    <p className="text-gray-900">{employee.profile.gender ? employee.profile.gender.charAt(0).toUpperCase() + employee.profile.gender.slice(1) : 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Address</span>
                    <p className="text-gray-900">{employee.profile.address || 'N/A'}</p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Emergency Contact</h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-500">Contact Name</span>
                    <p className="text-gray-900">{employee.profile.emergencyContact.name || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Relationship</span>
                    <p className="text-gray-900">{employee.profile.emergencyContact.relationship || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Contact Phone</span>
                    <p className="text-gray-900">{employee.profile.emergencyContact.phone || 'N/A'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'employment' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Employment Details</h4>
                <div className="space-y-3">
                  <div>
                    <span className="text-sm font-medium text-gray-500">Employee ID</span>
                    <p className="text-gray-900">{employee.employment.employeeId}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Department</span>
                    <p className="text-gray-900">{employee.employment.department}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Position</span>
                    <p className="text-gray-900">{employee.employment.position}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Employment Type</span>
                    <p className="text-gray-900">{employee.employment.employmentType.charAt(0).toUpperCase() + employee.employment.employmentType.slice(1).replace('-', ' ')}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Hire Date</span>
                    <p className="text-gray-900">{formatDate(employee.employment.hireDate)}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Salary</span>
                    <p className="text-gray-900">{formatCurrency(employee.employment.salary)}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-500">Manager</span>
                    <p className="text-gray-900">
                      {employee.employment.manager 
                        ? `${employee.employment.manager.profile.firstName} ${employee.employment.manager.profile.lastName}`
                        : 'N/A'
                      }
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-lg font-medium text-gray-900 mb-4">Work Schedule</h4>
                <div className="space-y-2">
                  {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                    const schedule = employee.employment.workSchedule[day];
                    const dayName = day.charAt(0).toUpperCase() + day.slice(1);
                    
                    if (!schedule.start && !schedule.end) {
                      return (
                        <div key={day} className="flex justify-between">
                          <span className="text-sm font-medium text-gray-500">{dayName}</span>
                          <span className="text-gray-400">Off</span>
                        </div>
                      );
                    }
                    
                    return (
                      <div key={day} className="flex justify-between">
                        <span className="text-sm font-medium text-gray-500">{dayName}</span>
                        <span className="text-gray-900">{schedule.start} - {schedule.end}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dashboard' && dashboard && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Attendance This Month</h4>
                  <div className="space-y-2">
                    {dashboard.attendanceStats.map((stat) => (
                      <div key={stat._id} className="flex justify-between">
                        <span className="text-sm text-gray-600">{stat._id.charAt(0).toUpperCase() + stat._id.slice(1)}</span>
                        <span className="text-sm font-medium text-gray-900">{stat.count} days</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Leave Balance</h4>
                  <div className="space-y-2">
                    {dashboard.leaveBalance.map((balance) => (
                      <div key={balance._id} className="flex justify-between">
                        <span className="text-sm text-gray-600">{balance._id.charAt(0).toUpperCase() + balance._id.slice(1)}</span>
                        <span className="text-sm font-medium text-gray-900">{balance.totalDays} days</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-500 mb-2">Latest Payroll</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Period</span>
                      <span className="text-sm font-medium text-gray-900">{dashboard.payrollInfo.payPeriod}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Net Salary</span>
                      <span className="text-sm font-medium text-gray-900">{formatCurrency(dashboard.payrollInfo.netSalary)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-gray-600">Status</span>
                      <span className="text-sm font-medium text-green-600">{dashboard.payrollInfo.status}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-500 mb-4">Recent Leave Requests</h4>
                  <div className="space-y-3">
                    {dashboard.recentLeaves.map((leave) => (
                      <div key={leave._id} className="border-b border-gray-100 pb-3 last:border-0">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{leave.type.charAt(0).toUpperCase() + leave.type.slice(1)} Leave</p>
                            <p className="text-xs text-gray-500">
                              {formatDate(leave.startDate)} - {formatDate(leave.endDate)}
                            </p>
                          </div>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            leave.status === 'approved' ? 'bg-green-100 text-green-800' :
                            leave.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {leave.status.charAt(0).toUpperCase() + leave.status.slice(1)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-gray-200 rounded-lg p-4">
                  <h4 className="text-sm font-medium text-gray-500 mb-4">Performance Reviews</h4>
                  <div className="space-y-3">
                    {dashboard.performanceReviews.map((review) => (
                      <div key={review._id} className="border-b border-gray-100 pb-3 last:border-0">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="text-sm font-medium text-gray-900">{review.period}</p>
                            <p className="text-xs text-gray-500">Reviewer: {review.reviewer.profile.firstName} {review.reviewer.profile.lastName}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium text-gray-900">{review.overallRating}/5</p>
                            <p className="text-xs text-green-600">{review.status}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeProfile;
