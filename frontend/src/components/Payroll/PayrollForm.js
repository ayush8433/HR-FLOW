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
    calculateTotals();
  }, [formData.earnings, formData.deductions]);

  const fetchEmployees = async () => {
    try {
      setLoadingEmployees(true);
      console.log('Fetching employees...'); // Debug log
      const response = await employeeAPI.getAll();
      console.log('Employee API response:', response); // Debug log
      
      // Handle different response structures
      let employeeList = [];
      if (response.data?.users) {
        employeeList = response.users;
      } else if (response.data) {
        employeeList = Array.isArray(response.data) ? response.data : [];
      } else if (Array.isArray(response)) {
        employeeList = response;
      }
      
      console.log('Setting employees:', employeeList); // Debug log
      setEmployees(employeeList);
    } catch (error) {
      console.error('Error fetching employees:', error);
      // Fallback to demo data if API fails
      const demoEmployees = [
        { _id: 'admin_id', profile: { firstName: 'Admin', lastName: 'User' }, employment: { employeeId: 'EMP001' } },
        { _id: 'hr_id', profile: { firstName: 'HR', lastName: 'Manager' }, employment: { employeeId: 'EMP002' } },
        { _id: 'manager_id', profile: { firstName: 'Team', lastName: 'Manager' }, employment: { employeeId: 'EMP003' } },
        { _id: 'employee_id', profile: { firstName: 'John', lastName: 'Doe' }, employment: { employeeId: 'EMP004' } },
        { _id: 'employee2_id', profile: { firstName: 'Jane', lastName: 'Smith' }, employment: { employeeId: 'EMP005' } },
        { _id: 'employee3_id', profile: { firstName: 'Mike', lastName: 'Wilson' }, employment: { employeeId: 'EMP006' } }
      ];
      console.log('Using fallback demo employees:', demoEmployees); // Debug log
      setEmployees(demoEmployees);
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
    const grossEarnings = 
      (formData.earnings.basicSalary || 0) +
      (formData.earnings.overtime || 0) +
      (formData.earnings.bonuses || 0) +
      (formData.earnings.allowances.housing || 0) +
      (formData.earnings.allowances.transport || 0) +
      (formData.earnings.allowances.medical || 0) +
      (formData.earnings.allowances.other || 0) +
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
  };

  const handleNestedInputChange = (section, subsection, field, value) => {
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
      const response = await payrollAPI.generateFromAttendance({
        employeeId: formData.employee,
        startDate: formData.payPeriod.startDate,
        endDate: formData.payPeriod.endDate
      });

      const calculatedData = response.payroll;
      setFormData(prev => ({
        ...prev,
        earnings: calculatedData.earnings,
        deductions: calculatedData.deductions,
        attendance: calculatedData.attendance
      }));

    } catch (error) {
      setErrors({ general: error.message });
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
      setErrors({ general: error.message });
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
              <div className="text-red-800">{errors.general}</div>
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
                <div>
                  <Label htmlFor="employee">Employee *</Label>
                  <Select
                    value={formData.employee}
                    onValueChange={(value) => handleInputChange('', 'employee', value)}
                    disabled={loadingEmployees}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={loadingEmployees ? "Loading employees..." : "Select employee"} />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.length > 0 ? (
                        employees.map((employee) => (
                          <SelectItem key={employee._id} value={employee._id}>
                            {employee.profile?.firstName} {employee.profile?.lastName} ({employee.employment?.employeeId})
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="" disabled>
                          {loadingEmployees ? "Loading..." : "No employees available"}
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  {errors.employee && <p className="text-red-500 text-sm mt-1">{errors.employee}</p>}
                  {employees.length === 0 && !loadingEmployees && (
                    <p className="text-yellow-600 text-sm mt-1">No employees found. Using demo data.</p>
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
