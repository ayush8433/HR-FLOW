import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { employeeAPI } from '../services/api';
import { safeSerialize } from '../utils/safeErrorUtils';
import EmployeeProfile from './EmployeeProfile';
import EmployeeForm from './EmployeeForm';

const EmployeeList = () => {
  const { user } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({});
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState(null);
  const [viewingEmployeeId, setViewingEmployeeId] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    department: '',
    position: '',
    status: '', 
    page: 1,
    limit: 10,
    sortBy: 'profile.firstName',
    sortOrder: 'asc'
  });

  console.log('EmployeeList: Component rendering', safeSerialize({ user: user?.role, loading, employeeCount: employees.length }));

  const departments = ['Management', 'Human Resources', 'Engineering', 'Sales', 'Marketing', 'Finance'];
  const positions = ['CEO', 'Manager', 'Team Lead', 'Senior Developer', 'Junior Developer', 'HR Manager', 'Sales Representative'];
  const statuses = ['active', 'inactive', 'on-leave', 'terminated'];

  useEffect(() => {
    fetchEmployees();
  }, [filters]);

  const fetchEmployees = async () => {
    console.log('EmployeeList: Fetching employees with filters:', filters);
    try {
      setLoading(true);
      setError('');
      const response = await employeeAPI.getAll(filters);
      console.log('EmployeeList: API response:', response);
      
      // Handle response structure more robustly
      const employees = response.data?.employees || response.employees || [];
      const pagination = response.data?.pagination || response.pagination || {};
      
      console.log('EmployeeList: Employees loaded:', employees.length);
      setEmployees(employees);
      setPagination(pagination);
      
      // Show error if no employees found
      if (employees.length === 0) {
        console.log('EmployeeList: No employees found');
        setError('No employees found matching the current filters.');
      }
    } catch (err) {
      console.error('EmployeeList: Error fetching employees:', err);
      const errorMessage = err.response?.data?.message || err.message || 'Failed to fetch employees';
      setError(errorMessage);
      setEmployees([]);
      setPagination({});
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({
      ...prev,
      [name]: value,
      page: 1 // Reset to first page when filters change
    }));
  };

  const handleSort = (field) => {
    setFilters(prev => ({
      ...prev,
      sortBy: field,
      sortOrder: prev.sortBy === field && prev.sortOrder === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handlePageChange = (newPage) => {
    setFilters(prev => ({
      ...prev,
      page: newPage
    }));
  };

  const handleDelete = async (employeeId) => {
    if (window.confirm('Are you sure you want to delete this employee?')) {
      try {
        await employeeAPI.delete(employeeId);
        fetchEmployees();
      } catch (err) {
        setError('Failed to delete employee');
        console.error('Error deleting employee:', err);
      }
    }
  };

  const handleAddEmployee = () => {
    setShowAddModal(true);
  };

  const handleViewEmployee = (employeeId) => {
    // Validate employee ID before proceeding
    if (!employeeId || (typeof employeeId !== 'string' && typeof employeeId !== 'object')) {
      setError('Invalid employee ID. Unable to view employee details.');
      return;
    }
    
    // Get the actual employee ID if it's an object
    const id = typeof employeeId === 'object' ? employeeId._id : employeeId;
    
    if (!id) {
      setError('Invalid employee ID. Unable to view employee details.');
      return;
    }
    
    setViewingEmployeeId(id);
    setShowProfileModal(true);
  };

  const handleEditEmployee = (employeeId) => {
    // Validate employee ID before proceeding
    if (!employeeId || (typeof employeeId !== 'string' && typeof employeeId !== 'object')) {
      setError('Invalid employee ID. Unable to edit employee.');
      return;
    }
    
    // Get the actual employee ID if it's an object
    const id = typeof employeeId === 'object' ? employeeId._id : employeeId;
    
    if (!id) {
      setError('Invalid employee ID. Unable to edit employee.');
      return;
    }
    
    setEditingEmployeeId(id);
    setShowEditModal(true);
  };

  const handleSaveEmployee = (savedEmployee) => {
    fetchEmployees();
    setShowAddModal(false);
    setShowEditModal(false);
    setEditingEmployeeId(null);
  };

  const handleCloseModal = () => {
    setShowAddModal(false);
    setShowEditModal(false);
    setShowProfileModal(false);
    setEditingEmployeeId(null);
    setViewingEmployeeId(null);
  };

  const handleEditFromProfile = (employeeId) => {
    setShowProfileModal(false);
    setEditingEmployeeId(employeeId);
    setShowEditModal(true);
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

  const getHeaderText = () => {
    if (!user) return { title: 'All Employees', subtitle: 'Manage your team members' };
    
    switch (user.role) {
      case 'manager':
        return { 
          title: 'My Team', 
          subtitle: 'Manage your direct reports' 
        };
      case 'employee':
        return { 
          title: 'My Profile', 
          subtitle: 'View your employee information' 
        };
      case 'admin':
      case 'hr':
        return { 
          title: 'All Employees', 
          subtitle: 'Manage the entire workforce' 
        };
      default:
        return { title: 'All Employees', subtitle: 'Manage your team members' };
    }
  };

  if (loading && employees.length === 0) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{getHeaderText().title}</h2>
          <p className="text-gray-600 mt-1">{getHeaderText().subtitle}</p>
          {user?.role === 'manager' && (
            <div className="mt-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
              <svg className="mr-1 h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              Viewing your direct reports only
            </div>
          )}
        </div>
        {(user?.role === 'admin' || user?.role === 'hr') && (
          <button
            onClick={handleAddEmployee}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 flex items-center"
          >
            <svg className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Employee
          </button>
        )}
      </div>
      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">Filters</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Search
            </label>
            <input
              type="text"
              name="search"
              value={filters.search}
              onChange={handleFilterChange}
              placeholder="Search by name, email, or ID..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Department
            </label>
            <select
              name="department"
              value={filters.department}
              onChange={handleFilterChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Departments</option>
              {departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Position
            </label>
            <select
              name="position"
              value={filters.position}
              onChange={handleFilterChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Positions</option>
              {positions.map(pos => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              name="status"
              value={filters.status}
              onChange={handleFilterChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Statuses</option>
              {statuses.map(status => (
                <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      {/* Employee Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto max-w-full">
          <div className="inline-block min-w-full align-middle">
            <table className="w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th 
                  onClick={() => handleSort('profile.firstName')}
                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                >
                  Name {filters.sortBy === 'profile.firstName' && (filters.sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th 
                  onClick={() => handleSort('email')}
                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 hidden lg:table-cell"
                >
                  Email {filters.sortBy === 'email' && (filters.sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th 
                  onClick={() => handleSort('employment.employeeId')}
                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                >
                  ID {filters.sortBy === 'employment.employeeId' && (filters.sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th 
                  onClick={() => handleSort('employment.department')}
                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 hidden md:table-cell"
                >
                  Dept {filters.sortBy === 'employment.department' && (filters.sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th 
                  onClick={() => handleSort('employment.position')}
                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100 hidden sm:table-cell"
                >
                  Position {filters.sortBy === 'employment.position' && (filters.sortOrder === 'asc' ? '↑' : '↓')}
                </th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden xl:table-cell">
                  Role
                </th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {employees && employees.length > 0 ? (
                employees.map((employee) => {
                  // Validate employee object before rendering
                  if (!employee || !employee._id) {
                    console.warn('Invalid employee object found:', employee);
                    return null;
                  }
                  
                  return (
                    <tr key={employee._id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="flex-shrink-0 h-8 w-8">
                            <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                              <span className="text-xs font-medium text-gray-600">
                                {employee.profile?.firstName?.charAt(0)}{employee.profile?.lastName?.charAt(0)}
                              </span>
                            </div>
                          </div>
                          <div className="ml-3">
                            <div className="text-sm font-medium text-gray-900">
                              {employee.profile?.firstName} {employee.profile?.lastName}
                            </div>
                            <div className="text-xs text-gray-500">
                              {employee.employment?.employeeId}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500 hidden lg:table-cell">
                        {employee.email}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500">
                        {employee.employment?.employeeId}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500 hidden md:table-cell">
                        {employee.employment?.department}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500 hidden sm:table-cell">
                        {employee.employment?.position}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap hidden xl:table-cell">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getRoleColor(employee.role)}`}>
                          {employee.role?.charAt(0).toUpperCase() + employee.role?.slice(1)}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(employee.status)}`}>
                          {employee.status?.charAt(0).toUpperCase() + employee.status?.slice(1).replace('-', ' ')}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-1">
                          <button
                            onClick={() => handleViewEmployee(employee._id)}
                            className="text-blue-600 hover:text-blue-900 text-xs"
                          >
                            View
                          </button>
                          <button
                            onClick={() => handleEditEmployee(employee._id)}
                            className="text-indigo-600 hover:text-indigo-900 text-xs"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(employee._id)}
                            className="text-red-600 hover:text-red-900 text-xs"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="8" className="px-3 py-8 text-center text-gray-500">
                    No employees found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        </div>

        {/* Pagination */}
        {pagination && pagination.pages > 1 && (
          <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
            <div className="flex-1 flex justify-between sm:hidden">
              <button
                onClick={() => handlePageChange((pagination.page || 1) - 1)}
                disabled={pagination.page === 1}
                className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => handlePageChange((pagination.page || 1) + 1)}
                disabled={pagination.page === pagination.pages}
                className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
            <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-gray-700">
                  Showing <span className="font-medium">{((pagination.page || 1) - 1) * (pagination.limit || 10) + 1}</span> to{' '}
                  <span className="font-medium">
                    {Math.min((pagination.page || 1) * (pagination.limit || 10), pagination.total || 0)}
                  </span>{' '}
                  of <span className="font-medium">{pagination.total || 0}</span> results
                </p>
              </div>
              <div>
                <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                  <button
                    onClick={() => handlePageChange((pagination.page || 1) - 1)}
                    disabled={pagination.page === 1}
                    className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  
                  {[...Array(pagination.pages || 1)].map((_, index) => {
                    const pageNum = index + 1;
                    return (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                          pageNum === (pagination.page || 1)
                            ? 'z-10 bg-blue-50 border-blue-500 text-blue-600'
                            : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button
                    onClick={() => handlePageChange((pagination.page || 1) + 1)}
                    disabled={pagination.page === pagination.pages}
                    className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </nav>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && (!employees || employees.length === 0) && (
        <div className="bg-white rounded-lg shadow p-12 text-center">
          <div className="text-gray-400 mb-4">
            <svg className="mx-auto h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {user?.role === 'manager' ? 'No team members found' : 
             user?.role === 'employee' ? 'No employee data found' : 
             'No employees found'}
          </h3>
          <p className="text-gray-500 mb-4">
            {user?.role === 'manager' ? 'You currently have no direct reports assigned.' :
             user?.role === 'employee' ? 'Your employee profile could not be found.' :
             'Try adjusting your search criteria or add a new employee.'}
          </p>
          {(user?.role === 'admin' || user?.role === 'hr') && (
            <button
              onClick={handleAddEmployee}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Add Your First Employee
            </button>
          )}
        </div>
      )}

      {/* Add Employee Modal */}
      {showAddModal && (
        <EmployeeForm
          onClose={handleCloseModal}
          onSave={handleSaveEmployee}
        />
      )}

      {/* Edit Employee Modal */}
      {showEditModal && (
        <EmployeeForm
          employeeId={editingEmployeeId}
          onClose={handleCloseModal}
          onSave={handleSaveEmployee}
        />
      )}

      {/* Employee Profile Modal */}
      {showProfileModal && (
        <EmployeeProfile
          employeeId={viewingEmployeeId}
          onClose={handleCloseModal}
          onEdit={handleEditFromProfile}
        />
      )}
    </div>
  );
};

export default EmployeeList;
