import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Textarea } from '../ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { 
  Save, 
  Calculator, 
  DollarSign, 
  Percent,
  Users,
  Calendar,
  FileText
} from 'lucide-react';
import { payrollAPI, employeeAPI } from '../../services/api';
import { formatCurrency } from '../../utils/formatters';

const PayrollForm = ({ payrollId, onSave, onCancel }) => {
  const [formData, setFormData] = useState({
    employee: '',
    payPeriod: {
      startDate: '',
      endDate: '',
      type: 'monthly'
    },
    earnings: {
      basicSalary: 0,
      overtime: 0,
      bonuses: 0,
      allowances: {
        housing: 0,
        transport: 0,
        medical: 0,
        other: 0
      },
      commissions: 0,
      otherEarnings: 0
    },
    deductions: {
      tax: 0,
      socialSecurity: 0,
      healthInsurance: 0,
      pension: 0,
      loan: 0,
      advances: 0,
      absences: 0,
      latePenalties: 0,
      otherDeductions: 0
    },
    payment: {
      method: 'bank-transfer',
      bankAccount: {
        bankName: '',
        accountNumber: '',
        accountName: '',
        routingNumber: ''
      }
    },
    notes: ''
  });

  const [employees, setEmployees] = useState([]);
  const [filteredEmployees, setFilteredEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingEmployees, setLoadingEmployees] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [errors, setErrors] = useState({});
  const [totals, setTotals] = useState({
    grossEarnings: 0,
    totalDeductions: 0,
    netPay: 0
  });

  useEffect(() => {
    fetchEmployees();
    if (payrollId) {
      fetchPayroll();
    }
  }, [payrollId]);

  useEffect(() => {
    // Only calculate totals if formData is properly initialized
    if (formData && formData.earnings && formData.deductions) {
      calculateTotals();
    }
  }, [formData.earnings, formData.deductions]);

  // Filter employees based on search term
  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredEmployees(employees);
    } else {
      const filtered = employees.filter(employee => {
        const fullName = `${employee.profile?.firstName || ''} ${employee.profile?.lastName || ''}`.toLowerCase();
        const employeeId = (employee.employment?.employeeId || '').toLowerCase();
        const department = (employee.employment?.department || '').toLowerCase();
        const searchLower = searchTerm.toLowerCase();
        
        return fullName.includes(searchLower) || 
               employeeId.includes(searchLower) || 
               department.includes(searchLower);
      });
      setFilteredEmployees(filtered);
    }
  }, [employees, searchTerm]);

  const fetchEmployees = async () => {
    try {
      setLoadingEmployees(true);
      console.log('=== FETCHING EMPLOYEES DEBUG ===');
      console.log('Current user token:', localStorage.getItem('token') ? 'Token exists' : 'No token');
      
      // Clear any existing data first
      setEmployees([]);
      setFilteredEmployees([]);
      
      // Add timestamp to prevent caching
      const timestamp = Date.now();
      console.log('Fetch timestamp:', timestamp);
      
      const response = await employeeAPI.getAll({ _t: timestamp, limit: 1000 });
      console.log('Employee API response:', response);
      console.log('Response type:', typeof response);
      console.log('Response keys:', Object.keys(response || {}));
      
      console.log('=== FULL API RESPONSE DEBUG ===');
      console.log('Response:', JSON.stringify(response, null, 2));
      console.log('Response.data:', response.data);
      console.log('Response.employees:', response.employees);
      console.log('Response.data.employees:', response.data?.employees);
      
      // Handle response structure more robustly (same as EmployeeList)
      const employees = response.data?.employees || response.employees || [];
      const pagination = response.data?.pagination || response.pagination || {};
      
      console.log('=== EMPLOYEE EXTRACTION DEBUG ===');
      console.log('Employees loaded:', employees.length);
      console.log('First 5 employees:', employees.slice(0, 5));
      console.log('All employee IDs:', employees.map(emp => emp._id));
      console.log('=== PAGINATION DEBUG ===');
      console.log('Pagination:', pagination);
      console.log('Total count:', pagination.totalCount || pagination.total);
      console.log('Current page:', pagination.page || pagination.currentPage);
      console.log('Page size:', pagination.limit || pagination.pageSize);
      
      // If we have pagination and there are more pages, fetch all employees
      if (pagination && (pagination.totalCount > employees.length || pagination.total > employees.length)) {
        console.log('🔄 More employees available, fetching all pages...');
        const totalCount = pagination.totalCount || pagination.total;
        const pageSize = pagination.limit || pagination.pageSize || 10;
        const totalPages = Math.ceil(totalCount / pageSize);
        
        console.log(`Total: ${totalCount}, Page size: ${pageSize}, Total pages: ${totalPages}`);
        
        // Fetch remaining pages if needed
        if (totalPages > 1) {
          const allEmployees = [...employees];
          
          for (let page = 2; page <= totalPages; page++) {
            try {
              console.log(`Fetching page ${page}...`);
              const pageResponse = await employeeAPI.getAll({ page, limit: pageSize });
              const pageEmployees = pageResponse.data?.employees || pageResponse.employees || [];
              allEmployees.push(...pageEmployees);
              console.log(`Page ${page} returned ${pageEmployees.length} employees`);
            } catch (pageError) {
              console.error(`Error fetching page ${page}:`, pageError);
            }
          }
          
          console.log(`Final employee count: ${allEmployees.length}`);
          // Update employees to include all pages
          const finalEmployeeList = allEmployees.filter(emp => {
            if (!emp || !emp._id) {
              console.warn('Invalid employee structure:', emp);
              return false;
            }
            console.log(`Employee: ${emp.profile?.firstName || 'N/A'} ${emp.profile?.lastName || 'N/A'} - Status: ${emp.status || 'undefined'} - ID: ${emp._id}`);
            return true;
          });
          
          setEmployees(finalEmployeeList);
          setFilteredEmployees(finalEmployeeList);
          return; // Exit early since we've already set the employees
        }
      }
      
      // Temporary: Disable filtering to see all employees first
      const employeeList = employees.filter(emp => {
        // Only check for basic structure - be more permissive for now
        if (!emp || !emp._id) {
          console.warn('Invalid employee structure:', emp);
          return false;
        }
        
        // Log all employees for debugging
        console.log(`Employee: ${emp.profile?.firstName || 'N/A'} ${emp.profile?.lastName || 'N/A'} - Status: ${emp.status || 'undefined'} - ID: ${emp._id}`);
        
        // For now, include all employees regardless of status or profile
        return true;
      });
      
      console.log('Raw employee count:', employees.length);
      console.log('Filtered employee count:', employeeList.length);
      console.log('First few employees:', employeeList.slice(0, 3).map(emp => ({
        id: emp._id,
        name: `${emp.profile?.firstName} ${emp.profile?.lastName}`,
        status: emp.status,
        employeeId: emp.employment?.employeeId
      })));
      
      setEmployees(employeeList);
      setFilteredEmployees(employeeList);
      
      // Set appropriate error message if no employees found
      if (employeeList.length === 0 && employees.length > 0) {
        console.warn('Employees found but all were filtered out. Consider checking status field values.');
      }
      
    } catch (error) {
      console.error('=== EMPLOYEE FETCH ERROR ===');
      console.error('Error:', error);
      console.error('Error response:', error.response);
      console.error('Error status:', error.response?.status);
      console.error('Error data:', error.response?.data);
      
      // Enhanced error handling with specific messages
      let errorMessage = 'Failed to load employees.';
      
      if (error.response?.status === 401) {
        errorMessage = 'Authentication required. Please log in again.';
      } else if (error.response?.status === 403) {
        errorMessage = 'You do not have permission to view employees.';
      } else if (error.response?.status === 404) {
        errorMessage = 'Employee endpoint not found. Please contact support.';
      } else if (error.code === 'NETWORK_ERROR' || !error.response) {
        errorMessage = 'Network error. Please check your connection and try again.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      
      // Set error state for display in UI
      setErrors({ employee: errorMessage });
      setEmployees([]);
      setFilteredEmployees([]);
      
    } finally {
      setLoadingEmployees(false);
    }
  };

  const fetchPayroll = async () => {
    try {
      setLoading(true);
      const response = await payrollAPI.getPayrollById(payrollId);
      const payroll = response.payroll;
      setFormData(payroll);
      setTotals(payroll.totals);
    } catch (error) {
      console.error('Error fetching payroll:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateTotals = () => {
    // Add defensive checks to prevent undefined errors
    if (!formData || !formData.earnings || !formData.deductions) {
      console.log('calculateTotals: formData not fully initialized, skipping calculation');
      return;
    }

    const grossEarnings = 
      (formData.earnings.basicSalary || 0) +
      (formData.earnings.overtime || 0) +
      (formData.earnings.bonuses || 0) +
      (formData.earnings.allowances?.housing || 0) +
      (formData.earnings.allowances?.transport || 0) +
      (formData.earnings.allowances?.medical || 0) +
      (formData.earnings.allowances?.other || 0) +
      (formData.earnings.commissions || 0) +
      (formData.earnings.otherEarnings || 0);

    const totalDeductions = 
      (formData.deductions.tax || 0) +
      (formData.deductions.socialSecurity || 0) +
      (formData.deductions.healthInsurance || 0) +
      (formData.deductions.pension || 0) +
      (formData.deductions.loan || 0) +
      (formData.deductions.advances || 0) +
      (formData.deductions.absences || 0) +
      (formData.deductions.latePenalties || 0) +
      (formData.deductions.otherDeductions || 0);

    const netPay = grossEarnings - totalDeductions;

    setTotals({
      grossEarnings,
      totalDeductions,
      netPay
    });
  };

  const handleInputChange = (section, field, value) => {
    console.log('=== PAYROLL FORM INPUT CHANGE ===');
    console.log('Section:', section);
    console.log('Field:', field);
    console.log('Value:', value);
    console.log('Current formData.employee:', formData?.employee);
    
    // Defensive check to prevent undefined errors
    if (!formData) {
      console.error('formData is undefined, cannot update');
      return;
    }
    
    if (section) {
      setFormData(prev => ({
        ...prev,
        [section]: {
          ...prev[section],
          [field]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }));
    }
    
    console.log('New formData.employee will be:', section ? value : value);
  };

  const handleNestedInputChange = (section, subsection, field, value) => {
    // Defensive check to prevent undefined errors
    if (!formData) {
      console.error('formData is undefined, cannot update nested field');
      return;
    }
    
    setFormData(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [subsection]: {
          ...prev[section][subsection],
          [field]: value
        }
      }
    }));
  };

  const generateFromAttendance = async () => {
    if (!formData.employee || !formData.payPeriod.startDate || !formData.payPeriod.endDate) {
      setErrors({ general: 'Please select employee and pay period first' });
      return;
    }

    try {
      setCalculating(true);
      setErrors({}); // Clear previous errors
      
      console.log('=== GENERATING PAYROLL FROM ATTENDANCE ===');
      console.log('Employee ID:', formData.employee);
      console.log('Start Date:', formData.payPeriod.startDate);
      console.log('End Date:', formData.payPeriod.endDate);
      
      // Pre-check: Verify we have valid data before making API call
      const startDate = new Date(formData.payPeriod.startDate);
      const endDate = new Date(formData.payPeriod.endDate);
      
      if (startDate >= endDate) {
        throw new Error('End date must be after start date');
      }
      
      if (startDate > new Date()) {
        throw new Error('Start date cannot be in the future');
      }
      
      const response = await payrollAPI.generateFromAttendance({
        employeeId: formData.employee,
        startDate: formData.payPeriod.startDate,
        endDate: formData.payPeriod.endDate
      });

      console.log('Payroll generation response:', response);
      
      const calculatedData = response.payroll;
      if (!calculatedData) {
        throw new Error('No payroll data returned from server');
      }
      
      setFormData(prev => ({
        ...prev,
        earnings: calculatedData.earnings || prev.earnings,
        deductions: calculatedData.deductions || prev.deductions,
        attendance: calculatedData.attendance
      }));
      
      // Show success message
      setErrors({});
      
    } catch (error) {
      console.error('=== PAYROLL GENERATION ERROR ===');
      console.error('Raw error:', error);
      console.error('Error constructor:', error.constructor.name);
      console.error('Error properties:', Object.keys(error));
      console.error('Error status:', error.status);
      console.error('Error message:', error.message);
      console.error('Original error:', error.originalError);
      
      let errorMessage = 'Failed to generate payroll from attendance.';
      let showManualOption = false;
      
      // Handle different error types - axios interceptor creates clean errors
      if (error.status === 500) {
        errorMessage = 'Server error occurred while generating payroll. This might be due to missing attendance data or a backend issue. Please try again later.';
        showManualOption = true;
      } else if (error.status === 404) {
        errorMessage = 'Attendance data not found for the selected period. Please ensure the employee has attendance records for these dates.';
        showManualOption = true;
      } else if (error.status === 400) {
        errorMessage = 'Invalid date range or employee selection: ' + error.message;
      } else if (error.message && error.message !== 'Request failed' && error.message !== 'Failed to generate payroll from attendance') {
        errorMessage = error.message;
      } else if (error.originalError?.response?.data?.message) {
        errorMessage = error.originalError.response.data.message;
      } else {
        // Fallback for when error object is empty or message is generic
        errorMessage = 'Failed to generate payroll from attendance. Please check if attendance data exists for the selected period and try again.';
        showManualOption = true;
      }
      
      // Add manual entry suggestion for backend errors
      if (showManualOption) {
        errorMessage += ' \n\n💡 Tip: You can manually enter payroll details in the Earnings and Deductions tabs if automatic generation continues to fail.';
      }
      
      console.log('Final error message:', errorMessage);
      setErrors({ general: errorMessage });
    } finally {
      setCalculating(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.employee) {
      newErrors.employee = 'Employee is required';
    }

    if (!formData.payPeriod.startDate) {
      newErrors.startDate = 'Start date is required';
    }

    if (!formData.payPeriod.endDate) {
      newErrors.endDate = 'End date is required';
    }

    if (new Date(formData.payPeriod.startDate) >= new Date(formData.payPeriod.endDate)) {
      newErrors.dateRange = 'End date must be after start date';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      const submitData = {
        ...formData,
        totals
      };

      if (payrollId) {
        await payrollAPI.updatePayroll(payrollId, submitData);
      } else {
        await payrollAPI.createPayroll(submitData);
      }

      onSave && onSave();
    } catch (error) {
      console.error('=== PAYROLL SUBMIT ERROR ===');
      console.error('Error:', error);
      console.error('Error status:', error.status);
      console.error('Error message:', error.message);
      
      let errorMessage = 'Failed to save payroll.';
      
      if (error.status === 500) {
        errorMessage = 'Server error occurred while saving payroll. Please check your data and try again later.';
      } else if (error.status === 400) {
        errorMessage = 'Invalid payroll data. Please check all required fields and try again.';
      } else if (error.status === 403) {
        errorMessage = 'You do not have permission to save payroll.';
      } else if (error.message && error.message !== 'Request failed') {
        errorMessage = error.message;
      } else {
        errorMessage = 'Failed to save payroll. Please try again.';
      }
      
      setErrors({ general: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  if (loading && payrollId) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <FileText className="h-5 w-5 mr-2" />
            {payrollId ? 'Edit Payroll' : 'Create New Payroll'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {errors.general && (
            <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4">
              <div className="text-red-800 whitespace-pre-line">{errors.general}</div>
            </div>
          )}

          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="earnings">Earnings</TabsTrigger>
              <TabsTrigger value="deductions">Deductions</TabsTrigger>
              <TabsTrigger value="payment">Payment</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="relative">
                  <Label htmlFor="employee">Employee *</Label>
                  <div className="flex gap-2 mb-2">
                    <div className="relative flex-1">
                      <Input
                        type="text"
                        placeholder="Search employees..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        disabled={loadingEmployees}
                      />
                      {searchTerm && (
                        <button
                          type="button"
                          onClick={() => setSearchTerm('')}
                          className="absolute right-2 top-2 text-gray-400 hover:text-gray-600"
                          disabled={loadingEmployees}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fetchEmployees()}
                      disabled={loadingEmployees}
                      className="px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
                    >
                      🔄 Refresh
                    </button>
                  </div>
                  <Select
                    value={formData.employee}
                    onValueChange={(value) => handleInputChange('', 'employee', value)}
                    disabled={loadingEmployees}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={loadingEmployees ? "Loading employees..." : "Select employee"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-80 overflow-y-auto overflow-x-hidden">
                      {filteredEmployees.length > 0 ? (
                        filteredEmployees.map((employee) => (
                          <SelectItem key={employee._id} value={employee._id}>
                            {employee.profile?.firstName} {employee.profile?.lastName} ({employee.employment?.employeeId})
                          </SelectItem>
                        ))
                      ) : (
                        <div className="px-3 py-2 text-sm text-gray-500 text-center">
                          {loadingEmployees ? "Loading..." : 
                           searchTerm ? "No employees match your search" : 
                           "No active employees available"}
                        </div>
                      )}
                    </SelectContent>
                  </Select>
                  {errors.employee && <p className="text-red-500 text-sm mt-1">{errors.employee}</p>}
                  {filteredEmployees.length === 0 && !loadingEmployees && employees.length > 0 && searchTerm && (
                    <p className="text-amber-600 text-sm mt-1">No employees match "{searchTerm}". Try a different search term.</p>
                  )}
                  {employees.length === 0 && !loadingEmployees && !searchTerm && (
                    <p className="text-red-600 text-sm mt-1">No active employees found. Only active employees can be selected for payroll.</p>
                  )}
                  {employees.length > 0 && !loadingEmployees && (
                    <p className="text-gray-500 text-xs mt-1">Showing {filteredEmployees.length} of {employees.length} employees</p>
                  )}
                </div>

                <div>
                  <Label htmlFor="startDate">Start Date *</Label>
                  <Input
                    id="startDate"
                    type="date"
                    value={formData.payPeriod.startDate}
                    onChange={(e) => handleInputChange('payPeriod', 'startDate', e.target.value)}
                  />
                  {errors.startDate && <p className="text-red-500 text-sm mt-1">{errors.startDate}</p>}
                </div>

                <div>
                  <Label htmlFor="endDate">End Date *</Label>
                  <Input
                    id="endDate"
                    type="date"
                    value={formData.payPeriod.endDate}
                    onChange={(e) => handleInputChange('payPeriod', 'endDate', e.target.value)}
                  />
                  {errors.endDate && <p className="text-red-500 text-sm mt-1">{errors.endDate}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="payPeriodType">Pay Period Type</Label>
                  <Select
                    value={formData.payPeriod.type}
                    onValueChange={(value) => handleInputChange('payPeriod', 'type', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="bi-weekly">Bi-weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="semi-monthly">Semi-monthly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={generateFromAttendance}
                    disabled={calculating}
                    className="w-full"
                  >
                    <Calculator className="h-4 w-4 mr-2" />
                    {calculating ? 'Calculating...' : 'Generate from Attendance'}
                  </Button>
                </div>
              </div>

              {errors.dateRange && <p className="text-red-500 text-sm">{errors.dateRange}</p>}
            </TabsContent>

            <TabsContent value="earnings" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="basicSalary">Basic Salary</Label>
                  <Input
                    id="basicSalary"
                    type="number"
                    value={formData.earnings.basicSalary}
                    onChange={(e) => handleInputChange('earnings', 'basicSalary', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="overtime">Overtime Pay</Label>
                  <Input
                    id="overtime"
                    type="number"
                    value={formData.earnings.overtime}
                    onChange={(e) => handleInputChange('earnings', 'overtime', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="bonuses">Bonuses</Label>
                  <Input
                    id="bonuses"
                    type="number"
                    value={formData.earnings.bonuses}
                    onChange={(e) => handleInputChange('earnings', 'bonuses', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="commissions">Commissions</Label>
                  <Input
                    id="commissions"
                    type="number"
                    value={formData.earnings.commissions}
                    onChange={(e) => handleInputChange('earnings', 'commissions', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>

              <div>
                <Label>Allowances</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                  <div>
                    <Label htmlFor="housing">Housing</Label>
                    <Input
                      id="housing"
                      type="number"
                      value={formData.earnings.allowances.housing}
                      onChange={(e) => handleNestedInputChange('earnings', 'allowances', 'housing', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="transport">Transport</Label>
                    <Input
                      id="transport"
                      type="number"
                      value={formData.earnings.allowances.transport}
                      onChange={(e) => handleNestedInputChange('earnings', 'allowances', 'transport', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="medical">Medical</Label>
                    <Input
                      id="medical"
                      type="number"
                      value={formData.earnings.allowances.medical}
                      onChange={(e) => handleNestedInputChange('earnings', 'allowances', 'medical', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="otherAllowances">Other</Label>
                    <Input
                      id="otherAllowances"
                      type="number"
                      value={formData.earnings.allowances.other}
                      onChange={(e) => handleNestedInputChange('earnings', 'allowances', 'other', parseFloat(e.target.value) || 0)}
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="deductions" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="tax">Tax</Label>
                  <Input
                    id="tax"
                    type="number"
                    value={formData.deductions.tax}
                    onChange={(e) => handleInputChange('deductions', 'tax', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="socialSecurity">Social Security</Label>
                  <Input
                    id="socialSecurity"
                    type="number"
                    value={formData.deductions.socialSecurity}
                    onChange={(e) => handleInputChange('deductions', 'socialSecurity', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="healthInsurance">Health Insurance</Label>
                  <Input
                    id="healthInsurance"
                    type="number"
                    value={formData.deductions.healthInsurance}
                    onChange={(e) => handleInputChange('deductions', 'healthInsurance', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="pension">Pension</Label>
                  <Input
                    id="pension"
                    type="number"
                    value={formData.deductions.pension}
                    onChange={(e) => handleInputChange('deductions', 'pension', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="loan">Loan</Label>
                  <Input
                    id="loan"
                    type="number"
                    value={formData.deductions.loan}
                    onChange={(e) => handleInputChange('deductions', 'loan', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="advances">Advances</Label>
                  <Input
                    id="advances"
                    type="number"
                    value={formData.deductions.advances}
                    onChange={(e) => handleInputChange('deductions', 'advances', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="absences">Absence Deductions</Label>
                  <Input
                    id="absences"
                    type="number"
                    value={formData.deductions.absences}
                    onChange={(e) => handleInputChange('deductions', 'absences', parseFloat(e.target.value) || 0)}
                  />
                </div>

                <div>
                  <Label htmlFor="latePenalties">Late Penalties</Label>
                  <Input
                    id="latePenalties"
                    type="number"
                    value={formData.deductions.latePenalties}
                    onChange={(e) => handleInputChange('deductions', 'latePenalties', parseFloat(e.target.value) || 0)}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="payment" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="paymentMethod">Payment Method</Label>
                  <Select
                    value={formData.payment.method}
                    onValueChange={(value) => handleNestedInputChange('payment', '', 'method', value)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="bank-transfer">Bank Transfer</SelectItem>
                      <SelectItem value="cash">Cash</SelectItem>
                      <SelectItem value="cheque">Cheque</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {formData.payment.method === 'bank-transfer' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="bankName">Bank Name</Label>
                    <Input
                      id="bankName"
                      value={formData.payment.bankAccount.bankName}
                      onChange={(e) => handleNestedInputChange('payment', 'bankAccount', 'bankName', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="accountNumber">Account Number</Label>
                    <Input
                      id="accountNumber"
                      value={formData.payment.bankAccount.accountNumber}
                      onChange={(e) => handleNestedInputChange('payment', 'bankAccount', 'accountNumber', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="accountName">Account Name</Label>
                    <Input
                      id="accountName"
                      value={formData.payment.bankAccount.accountName}
                      onChange={(e) => handleNestedInputChange('payment', 'bankAccount', 'accountName', e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="routingNumber">Routing Number</Label>
                    <Input
                      id="routingNumber"
                      value={formData.payment.bankAccount.routingNumber}
                      onChange={(e) => handleNestedInputChange('payment', 'bankAccount', 'routingNumber', e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div>
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => handleInputChange('', 'notes', e.target.value)}
                  rows={3}
                />
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <DollarSign className="h-5 w-5 mr-2" />
            Payroll Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <Label className="text-sm font-medium text-gray-700">Gross Earnings</Label>
              <div className="text-2xl font-bold text-green-600">
                {formatCurrency(totals.grossEarnings)}
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-700">Total Deductions</Label>
              <div className="text-2xl font-bold text-red-600">
                {formatCurrency(totals.totalDeductions)}
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium text-gray-700">Net Pay</Label>
              <div className="text-2xl font-bold text-blue-600">
                {formatCurrency(totals.netPay)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-end space-x-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={loading}>
          <Save className="h-4 w-4 mr-2" />
          {loading ? 'Saving...' : (payrollId ? 'Update Payroll' : 'Create Payroll')}
        </Button>
      </div>
    </form>
  );
};

export default PayrollForm;
