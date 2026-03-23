import React, { useState, useEffect } from 'react';
import { employeeAPI } from '../services/api';

const EmployeeForm = ({ employeeId, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    role: 'employee',
    profile: {
      firstName: '',
      lastName: '',
      phone: '',
      dateOfBirth: '',
      gender: '',
      address: '',
      emergencyContact: {
        name: '',
        relationship: '',
        phone: ''
      }
    },
    employment: {
      employeeId: '',
      department: '',
      position: '',
      hireDate: '',
      employmentType: 'full-time',
      salary: '',
      manager: '',
      shiftAssignment: 'day', // Default to day shift
      shiftEligibility: ['day'], // Default eligibility
      workSchedule: {
        monday: { start: '09:00', end: '17:00' },
        tuesday: { start: '09:00', end: '17:00' },
        wednesday: { start: '09:00', end: '17:00' },
        thursday: { start: '09:00', end: '17:00' },
        friday: { start: '09:00', end: '17:00' },
        saturday: { start: '', end: '' },
        sunday: { start: '', end: '' }
      }
    },
    status: 'active',
    permissions: []
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [managers, setManagers] = useState([]);
  const [isEditing, setIsEditing] = useState(false);

  const departments = ['IT', 'Operations', 'Management', 'HR', 'Support'];
  const positions = ['CEO', 'Manager', 'Team Lead', 'Senior Developer', 'Junior Developer', 'HR Manager', 'Sales Representative'];
  const employmentTypes = ['full-time', 'part-time', 'contract', 'intern'];
  const roles = ['admin', 'hr', 'manager', 'employee'];
  const statuses = ['active', 'inactive', 'on-leave', 'terminated'];
  const genders = ['male', 'female', 'other'];
  const shiftAssignments = ['day', 'night', 'flexible'];
  const shiftOptions = ['day', 'night'];

  useEffect(() => {
    if (employeeId) {
      // Validate employee ID before making API calls
      if (!employeeId || employeeId === 'undefined' || employeeId === 'null') {
        setError('Invalid employee ID provided');
        return;
      }
      setIsEditing(true);
      fetchEmployee();
    }
    fetchManagers();
  }, [employeeId]);

  const fetchEmployee = async () => {
    try {
      const response = await employeeAPI.getById(employeeId);
      
      // Handle different response structures - API returns { message, employee } but axios wraps it
      const employee = response.data?.employee || response.employee || response.data?.data?.employee || response.data;
      
      if (!employee) {
        setError('Employee not found. The employee may have been deleted or you may not have permission to view this employee.');
        return;
      }
      
      setFormData({
        email: employee.email || '',
        password: '', // Don't populate password for security
        role: employee.role || 'employee',
        profile: {
          firstName: employee.profile?.firstName || '',
          lastName: employee.profile?.lastName || '',
          phone: employee.profile?.phone || '',
          dateOfBirth: employee.profile?.dateOfBirth || '',
          gender: employee.profile?.gender || '',
          address: employee.profile?.address || '',
          emergencyContact: {
            name: employee.profile?.emergencyContact?.name || '',
            relationship: employee.profile?.emergencyContact?.relationship || '',
            phone: employee.profile?.emergencyContact?.phone || ''
          }
        },
        employment: {
          employeeId: employee.employment?.employeeId || '',
          department: employee.employment?.department || '',
          position: employee.employment?.position || '',
          hireDate: employee.employment?.hireDate || '',
          employmentType: employee.employment?.employmentType || 'full-time',
          salary: employee.employment?.salary || '',
          manager: employee.employment?.manager?._id || employee.employment?.manager || '',
          shiftAssignment: employee.employment?.shiftAssignment || 'day',
          shiftEligibility: employee.employment?.shiftEligibility || ['day'],
          workSchedule: employee.employment?.workSchedule || {
            monday: { start: '09:00', end: '17:00' },
            tuesday: { start: '09:00', end: '17:00' },
            wednesday: { start: '09:00', end: '17:00' },
            thursday: { start: '09:00', end: '17:00' },
            friday: { start: '09:00', end: '17:00' },
            saturday: { start: '', end: '' },
            sunday: { start: '', end: '' }
          }
        },
        status: employee.status || 'active',
        permissions: employee.permissions || []
      });
    } catch (err) {
      console.error('Error fetching employee:', err);
      if (err.response?.status === 404) {
        setError('Employee not found. The employee may have been deleted or you may not have permission to view this employee.');
      } else if (err.response?.status === 403) {
        setError('Access denied. You do not have permission to view this employee.');
      } else {
        setError('Failed to fetch employee data. Please check your connection and try again.');
      }
    }
  };

  const fetchManagers = async () => {
    try {
      const response = await employeeAPI.getAll({ role: 'manager' });
      setManagers(response.employees);
    } catch (err) {
      console.error('Error fetching managers:', err);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    if (name.includes('.')) {
      const keys = name.split('.');
      setFormData(prev => {
        const newData = { ...prev };
        let current = newData;
        for (let i = 0; i < keys.length - 1; i++) {
          // Ensure the nested object exists
          if (!current[keys[i]]) {
            current[keys[i]] = {};
          }
          current = current[keys[i]];
        }
        current[keys[keys.length - 1]] = value;
        return newData;
      });
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const handleWorkScheduleChange = (day, field, value) => {
    setFormData(prev => ({
      ...prev,
      employment: {
        ...prev.employment,
        workSchedule: {
          ...prev.employment.workSchedule,
          [day]: {
            ...prev.employment.workSchedule[day],
            [field]: value
          }
        }
      }
    }));
  };

  const handleShiftEligibilityChange = (shift) => {
    setFormData(prev => {
      const currentEligibility = prev.employment.shiftEligibility || [];
      let newEligibility;
      
      if (currentEligibility.includes(shift)) {
        // Remove shift from eligibility
        newEligibility = currentEligibility.filter(s => s !== shift);
      } else {
        // Add shift to eligibility
        newEligibility = [...currentEligibility, shift];
      }
      
      return {
        ...prev,
        employment: {
          ...prev.employment,
          shiftEligibility: newEligibility
        }
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Enhanced logging for debugging
      console.log('=== Employee Form Submit Debug ===');
      console.log('isEditing:', isEditing);
      console.log('employeeId:', employeeId);
      console.log('formData:', JSON.stringify(formData, null, 2));

      // Validate required fields
      if (!formData.profile?.firstName || !formData.profile?.lastName || !formData.email) {
        console.log('Validation failed: Missing required fields');
        setError('First name, last name, and email are required');
        setLoading(false);
        return;
      }

      // Clean the data before sending
      const submitData = {
        email: formData.email,
        role: formData.role,
        profile: {
          firstName: formData.profile?.firstName || '',
          lastName: formData.profile?.lastName || '',
          phone: formData.profile?.phone || '',
          dateOfBirth: formData.profile?.dateOfBirth || '',
          gender: formData.profile?.gender || '',
          address: formData.profile?.address || '',
          emergencyContact: {
            name: formData.profile?.emergencyContact?.name || '',
            relationship: formData.profile?.emergencyContact?.relationship || '',
            phone: formData.profile?.emergencyContact?.phone || ''
          }
        },
        employment: {
          employeeId: formData.employment?.employeeId || '',
          department: formData.employment?.department || '',
          position: formData.employment?.position || '',
          hireDate: formData.employment?.hireDate || '',
          employmentType: formData.employment?.employmentType || 'full-time',
          salary: formData.employment?.salary || '',
          manager: formData.employment?.manager || null, // Use null instead of empty string
          shiftAssignment: formData.employment?.shiftAssignment || 'day',
          shiftEligibility: formData.employment?.shiftEligibility || ['day'],
          workSchedule: formData.employment?.workSchedule || {}
        },
        status: formData.status || 'active',
        permissions: formData.permissions || []
      };

      // Handle empty manager field - remove it if empty or null
      if (!submitData.employment.manager || submitData.employment.manager === '') {
        delete submitData.employment.manager;
      }

      // Client-side validation for numeric fields
      if (submitData.employment?.salary) {
        const salary = parseFloat(submitData.employment.salary);
        if (isNaN(salary) || salary < 0) {
          console.log('Validation failed: Invalid salary format');
          setError('Salary must be a valid positive number');
          setLoading(false);
          return;
        }
        submitData.employment.salary = salary; // Convert to number
      }

      // Validate manager ID if provided
      if (submitData.employment?.manager) {
        // Basic ObjectId format validation (24 hex characters)
        const managerIdPattern = /^[0-9a-fA-F]{24}$/;
        if (!managerIdPattern.test(submitData.employment.manager)) {
          console.log('Validation failed: Invalid manager ID format');
          setError('Invalid manager selection');
          setLoading(false);
          return;
        }
      }

      // Only include password if it's provided (for new employees or password changes)
      if (formData.password && !isEditing) {
        submitData.password = formData.password;
      }

      console.log('Submit data prepared:', JSON.stringify(submitData, null, 2));

      let response;
      if (isEditing) {
        console.log('Making PUT request to update employee...');
        console.log('API endpoint:', `/employees/${employeeId}`);
        response = await employeeAPI.update(employeeId, submitData);
        console.log('Update response:', response);
      } else {
        console.log('Making POST request to create employee...');
        response = await employeeAPI.create(submitData);
        console.log('Create response:', response);
      }

      console.log('Save successful, calling onSave callback');
      onSave(response.employee);
      onClose();
    } catch (err) {
      console.error('=== Employee Form Error Debug ===');
      console.error('Error object:', err);
      console.error('Error response:', err.response);
      console.error('Error status:', err.response?.status);
      console.error('Error data:', err.response?.data);
      console.error('Error message:', err.message);
      
      // Enhanced error handling with specific backend error messages
      if (err.response?.status === 400) {
        const errorData = err.response.data;
        if (errorData.details && Array.isArray(errorData.details)) {
          setError(`Validation failed: ${errorData.details.join(', ')}`);
        } else if (errorData.message) {
          // Show specific backend validation message
          setError(errorData.message);
        } else {
          setError('Validation failed. Please check all required fields.');
        }
      } else if (err.response?.status === 403) {
        const errorData = err.response.data;
        if (errorData.message) {
          setError(`Access denied: ${errorData.message}`);
        } else {
          setError('Access denied. You do not have permission to update this employee.');
        }
      } else if (err.response?.status === 404) {
        const errorData = err.response.data;
        if (errorData.message) {
          setError(errorData.message);
        } else {
          setError('Employee not found. The employee may have been deleted.');
        }
      } else if (err.response?.status === 409) {
        const errorData = err.response.data;
        if (errorData.message) {
          setError(errorData.message);
        } else {
          setError('Employee with this email or employee ID already exists');
        }
      } else if (err.response?.status === 500) {
        const errorData = err.response.data;
        console.log('🔍 500 Error Data:', errorData); // Debug log
        
        if (errorData.message) {
          // Check for specific patterns in the error message
          const errorMessage = errorData.message;
          console.log('🔍 500 Error Message:', errorMessage); // Debug log
          
          if (errorMessage.includes('Cast to Number failed')) {
            setError('Invalid number format. Please check numeric fields like salary.');
          } else if (errorMessage.includes('Cast to ObjectId failed')) {
            setError('Invalid ID format. Please check all ID fields.');
          } else if (errorMessage.includes('Cast to Date failed')) {
            setError('Invalid date format. Please check date fields.');
          } else if (errorMessage.includes('Cast to')) {
            setError('Invalid data format provided. Please check all fields.');
          } else if (errorMessage.includes('Server error while updating employee')) {
            // Check if there's an error field with more details
            if (errorData.error) {
              console.log('🔍 500 Error details:', errorData.error); // Debug log
              if (errorData.error.includes('Cast to Number failed')) {
                setError('Invalid number format. Please check numeric fields like salary.');
              } else if (errorData.error.includes('Cast to ObjectId failed')) {
                setError('Invalid manager selection. Please select a valid manager or clear the field.');
              } else if (errorData.error.includes('Cast to Date failed')) {
                setError('Invalid date format. Please check date fields.');
              } else if (errorData.error.includes('Cast to')) {
                setError('Invalid data format provided. Please check all fields.');
              } else {
                setError(`Server error: ${errorData.error}`);
              }
            } else {
              setError('Server error while updating employee. Please check your data and try again.');
            }
          } else {
            // Show the actual server error message
            setError(`Server error: ${errorMessage}`);
          }
        } else {
          setError('Server error while updating employee. Please try again later.');
        }
      } else if (err.code === 'ECONNABORTED') {
        setError('Request timed out. Please check your connection and try again.');
      } else if (err.code === 'NETWORK_ERROR') {
        setError('Network error. Please check your internet connection and try again.');
      } else {
        const fallbackMessage = err.response?.data?.message || err.message || 'Failed to save employee. Please try again.';
        setError(fallbackMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
      <div className="relative top-20 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-lg bg-white">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-gray-900">
            {isEditing ? 'Edit Employee' : 'Add New Employee'}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4 relative">
            <div className="flex items-start">
              <svg className="h-5 w-5 text-red-400 mt-0.5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
              <div className="flex-1">
                <h4 className="text-sm font-medium text-red-800">Error</h4>
                <p className="text-sm text-red-700 mt-1">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError('')}
                className="ml-3 text-red-400 hover:text-red-600"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  First Name *
                </label>
                <input
                  type="text"
                  name="profile.firstName"
                  value={formData.profile?.firstName || ''}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Last Name *
                </label>
                <input
                  type="text"
                  name="profile.lastName"
                  value={formData.profile?.lastName || ''}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  name="profile.phone"
                  value={formData.profile?.phone || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  name="profile.dateOfBirth"
                  value={formData.profile?.dateOfBirth || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Gender
                </label>
                <select
                  name="profile.gender"
                  value={formData.profile?.gender || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Gender</option>
                  {genders && genders.map(gender => (
                    <option key={gender} value={gender}>{gender.charAt(0).toUpperCase() + gender.slice(1)}</option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  name="profile.address"
                  value={formData.profile?.address || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Emergency Contact</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contact Name
                </label>
                <input
                  type="text"
                  name="profile.emergencyContact.name"
                  value={formData.profile?.emergencyContact?.name || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Relationship
                </label>
                <input
                  type="text"
                  name="profile.emergencyContact.relationship"
                  value={formData.profile?.emergencyContact?.relationship || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Contact Phone
                </label>
                <input
                  type="tel"
                  name="profile.emergencyContact.phone"
                  value={formData.profile?.emergencyContact?.phone || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Employment Information */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Employment Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Employee ID
                </label>
                <input
                  type="text"
                  name="employment.employeeId"
                  value={formData.employment?.employeeId || ''}
                  onChange={handleInputChange}
                  placeholder="Auto-generated if empty"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Department
                </label>
                <select
                  name="employment.department"
                  value={formData.employment?.department || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Department</option>
                  {departments && departments.map(dept => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Position
                </label>
                <select
                  name="employment.position"
                  value={formData.employment?.position || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Position</option>
                  {positions && positions.map(pos => (
                    <option key={pos} value={pos}>{pos}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hire Date
                </label>
                <input
                  type="date"
                  name="employment.hireDate"
                  value={formData.employment?.hireDate || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Employment Type
                </label>
                <select
                  name="employment.employmentType"
                  value={formData.employment?.employmentType || 'full-time'}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {employmentTypes && employmentTypes.map(type => (
                    <option key={type} value={type}>{type.charAt(0).toUpperCase() + type.slice(1).replace('-', ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Salary
                </label>
                <input
                  type="number"
                  name="employment.salary"
                  value={formData.employment?.salary || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Manager
                </label>
                <select
                  name="employment.manager"
                  value={formData.employment?.manager || ''}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Manager</option>
                  {managers && managers.map(manager => (
                    <option key={manager._id} value={manager._id}>
                      {manager.profile?.firstName} {manager.profile?.lastName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Shift Assignment
                </label>
                <select
                  name="employment.shiftAssignment"
                  value={formData.employment?.shiftAssignment || 'day'}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {shiftAssignments && shiftAssignments.map(shift => (
                    <option key={shift} value={shift}>
                      {shift.charAt(0).toUpperCase() + shift.slice(1)} Shift
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Status
                </label>
                <select
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {statuses && statuses.map(status => (
                    <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1).replace('-', ' ')}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Shift Eligibility - Only show for flexible assignment */}
            {formData.employment?.shiftAssignment === 'flexible' && (
              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Shift Eligibility (select all that apply)
                </label>
                <div className="space-x-4">
                  {shiftOptions && shiftOptions.map(shift => (
                    <label key={shift} className="inline-flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.employment?.shiftEligibility?.includes(shift) || false}
                        onChange={() => handleShiftEligibilityChange(shift)}
                        className="form-checkbox h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      />
                      <span className="ml-2 text-sm text-gray-700">
                        {shift.charAt(0).toUpperCase() + shift.slice(1)} Shift
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Role and Access */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Role and Access</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role
                </label>
                <select
                  name="role"
                  value={formData.role}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {roles && roles.map(role => (
                    <option key={role} value={role}>{role.charAt(0).toUpperCase() + role.slice(1)}</option>
                  ))}
                </select>
              </div>

              {!isEditing && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password *
                  </label>
                  <input
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleInputChange}
                    required={!isEditing}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            >
              {loading ? 'Saving...' : (isEditing ? 'Update Employee' : 'Create Employee')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeForm;
