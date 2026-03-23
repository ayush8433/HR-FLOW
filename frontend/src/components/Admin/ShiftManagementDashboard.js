import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiUsers, FiClock, FiCalendar, FiTrendingUp, FiSettings, FiDownload } from 'react-icons/fi';

const ShiftManagementDashboard = () => {
  const [employees, setEmployees] = useState([]);
  const [shiftStats, setShiftStats] = useState({
    totalEmployees: 0,
    dayShift: 0,
    nightShift: 0,
    flexible: 0,
    itDepartment: 0
  });
  const [complianceData, setComplianceData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [bulkUpdateMode, setBulkUpdateMode] = useState(false);
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [bulkShift, setBulkShift] = useState('flexible');

  // Fetch employees data
  const fetchEmployees = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/employees', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch employees');
      
      const data = await response.json();
      setEmployees(data.employees || data);
      
      // Calculate shift statistics
      const stats = {
        totalEmployees: data.employees?.length || data?.length || 0,
        dayShift: 0,
        nightShift: 0,
        flexible: 0,
        itDepartment: 0
      };
      
      const employeeList = data.employees || data;
      employeeList.forEach(emp => {
        if (emp.employment?.shiftAssignment === 'day') stats.dayShift++;
        else if (emp.employment?.shiftAssignment === 'night') stats.nightShift++;
        else if (emp.employment?.shiftAssignment === 'flexible') stats.flexible++;
        
        if (emp.employment?.department === 'IT') stats.itDepartment++;
      });
      
      setShiftStats(stats);
    } catch (error) {
      toast.error('Error fetching employees: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Fetch compliance data
  const fetchComplianceData = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedDepartment !== 'all') {
        params.append('department', selectedDepartment);
      }
      
      const response = await fetch(`/api/employees/reports/shift-compliance?${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch compliance data');
      
      const data = await response.json();
      setComplianceData(data.data);
    } catch (error) {
      toast.error('Error fetching compliance data: ' + error.message);
    }
  };

  // Update individual employee shift assignment
  const updateEmployeeShift = async (employeeId, shiftAssignment, reason = 'Manual update') => {
    try {
      const response = await fetch(`/api/employees/${employeeId}/shift-assignment`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ shiftAssignment, reason })
      });
      
      if (!response.ok) throw new Error('Failed to update shift assignment');
      
      toast.success('Shift assignment updated successfully');
      fetchEmployees(); // Refresh data
    } catch (error) {
      toast.error('Error updating shift assignment: ' + error.message);
    }
  };

  // Bulk update shift assignments
  const bulkUpdateShifts = async () => {
    if (selectedEmployees.length === 0) {
      toast.error('Please select employees to update');
      return;
    }
    
    try {
      const response = await fetch('/api/employees/bulk/shift-assignment', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          department: selectedDepartment === 'all' ? 'Operations' : selectedDepartment,
          shiftAssignment: bulkShift,
          reason: 'Bulk update by admin'
        })
      });
      
      if (!response.ok) throw new Error('Failed to bulk update shifts');
      
      toast.success(`Successfully updated ${selectedEmployees.length} employees`);
      setBulkUpdateMode(false);
      setSelectedEmployees([]);
      fetchEmployees(); // Refresh data
    } catch (error) {
      toast.error('Error in bulk update: ' + error.message);
    }
  };

  // Toggle employee selection
  const toggleEmployeeSelection = (employeeId) => {
    setSelectedEmployees(prev => 
      prev.includes(employeeId) 
        ? prev.filter(id => id !== employeeId)
        : [...prev, employeeId]
    );
  };

  // Export compliance report
  const exportComplianceReport = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedDepartment !== 'all') {
        params.append('department', selectedDepartment);
      }
      
      const response = await fetch(`/api/employees/reports/shift-compliance/export?${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to export report');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shift-compliance-report-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast.success('Report exported successfully');
    } catch (error) {
      toast.error('Error exporting report: ' + error.message);
    }
  };

  useEffect(() => {
    fetchEmployees();
    fetchComplianceData();
  }, [selectedDepartment]);

  // Filter employees based on selected department
  const filteredEmployees = employees.filter(emp => 
    selectedDepartment === 'all' || emp.employment?.department === selectedDepartment
  );

  const getShiftBadgeColor = (shiftAssignment) => {
    switch (shiftAssignment) {
      case 'day': return 'bg-blue-100 text-blue-800';
      case 'night': return 'bg-purple-100 text-purple-800';
      case 'flexible': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getDepartmentBadgeColor = (department) => {
    switch (department) {
      case 'IT': return 'bg-indigo-100 text-indigo-800';
      case 'Operations': return 'bg-orange-100 text-orange-800';
      case 'Management': return 'bg-red-100 text-red-800';
      case 'HR': return 'bg-pink-100 text-pink-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">Shift Management</h1>
        <div className="flex space-x-3">
          <button
            onClick={() => setBulkUpdateMode(!bulkUpdateMode)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              bulkUpdateMode 
                ? 'bg-red-600 text-white hover:bg-red-700' 
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {bulkUpdateMode ? 'Cancel Bulk Update' : 'Bulk Update'}
          </button>
          <button
            onClick={exportComplianceReport}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium flex items-center space-x-2"
          >
            <FiDownload className="w-4 h-4" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 bg-blue-100 rounded-full">
              <FiUsers className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Total Employees</h3>
              <p className="text-2xl font-bold text-gray-900">{shiftStats.totalEmployees}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 bg-blue-100 rounded-full">
              <FiClock className="w-6 h-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Day Shift</h3>
              <p className="text-2xl font-bold text-gray-900">{shiftStats.dayShift}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 bg-purple-100 rounded-full">
              <FiClock className="w-6 h-6 text-purple-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Night Shift</h3>
              <p className="text-2xl font-bold text-gray-900">{shiftStats.nightShift}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 bg-green-100 rounded-full">
              <FiSettings className="w-6 h-6 text-green-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Flexible</h3>
              <p className="text-2xl font-bold text-gray-900">{shiftStats.flexible}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Compliance Overview */}
      {complianceData && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold text-gray-900 mb-4">Compliance Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-blue-600">
                {complianceData.summary.earlyClockInPercentage}%
              </div>
              <div className="text-sm text-gray-500">Early Clock-ins</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-orange-600">
                {complianceData.summary.lateArrivalPercentage}%
              </div>
              <div className="text-sm text-gray-500">Late Arrivals</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-green-600">
                {complianceData.summary.totalAttendanceRecords}
              </div>
              <div className="text-sm text-gray-500">Total Records</div>
            </div>
          </div>
        </div>
      )}

      {/* Department Filter */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Filter by Department</label>
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Departments</option>
              <option value="IT">IT</option>
              <option value="Operations">Operations</option>
              <option value="Management">Management</option>
              <option value="HR">HR</option>
              <option value="Support">Support</option>
            </select>
          </div>

          {bulkUpdateMode && (
            <div className="flex items-center space-x-3">
              <select
                value={bulkShift}
                onChange={(e) => setBulkShift(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="day">Day Shift</option>
                <option value="night">Night Shift</option>
                <option value="flexible">Flexible</option>
              </select>
              <button
                onClick={bulkUpdateShifts}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
              >
                Update Selected ({selectedEmployees.length})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Employees Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">Employee Shift Assignments</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {bulkUpdateMode && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Select
                  </th>
                )}
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Employee
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Department
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Current Shift
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Eligibility
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredEmployees.map((employee) => (
                <tr key={employee._id} className="hover:bg-gray-50">
                  {bulkUpdateMode && (
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedEmployees.includes(employee._id)}
                        onChange={() => toggleEmployeeSelection(employee._id)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                    </td>
                  )}
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {employee.profile?.firstName} {employee.profile?.lastName}
                      </div>
                      <div className="text-sm text-gray-500">
                        {employee.employment?.employeeId || employee.email}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getDepartmentBadgeColor(employee.employment?.department)}`}>
                      {employee.employment?.department || 'Not Assigned'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getShiftBadgeColor(employee.employment?.shiftAssignment)}`}>
                      {employee.employment?.shiftAssignment || 'Not Assigned'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {employee.employment?.shiftEligibility?.join(', ') || 'None'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <select
                      value={employee.employment?.shiftAssignment || 'flexible'}
                      onChange={(e) => updateEmployeeShift(employee._id, e.target.value)}
                      className="px-3 py-1 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      disabled={bulkUpdateMode}
                    >
                      <option value="day">Day Shift</option>
                      <option value="night">Night Shift</option>
                      <option value="flexible">Flexible</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default ShiftManagementDashboard;
