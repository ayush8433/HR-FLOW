import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Separator } from '../ui/separator';
import { 
  Download, 
  Edit, 
  CheckCircle, 
  DollarSign, 
  Calendar,
  User,
  FileText,
  Building,
  Phone,
  Mail,
  MapPin,
  Clock,
  TrendingUp,
  AlertCircle,
  Calculator,
  Info
} from 'lucide-react';
import { payrollAPI } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

const PayrollDetails = ({ payrollId, onEdit, onBack }) => {
  const [payroll, setPayroll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchPayroll();
  }, [payrollId]);

  const fetchPayroll = async () => {
    try {
      setLoading(true);
      const response = await payrollAPI.getPayrollById(payrollId);
      setPayroll(response.payroll);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async () => {
    try {
      setActionLoading(true);
      await payrollAPI.approvePayroll(payrollId);
      fetchPayroll(); // Refresh data
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleProcess = async () => {
    try {
      setActionLoading(true);
      await payrollAPI.processPayroll(payrollId);
      fetchPayroll(); // Refresh data
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDownloadPayslip = async () => {
    try {
      const response = await payrollAPI.generatePayslip(payrollId);
      // Handle download logic here
      const data = response.payslip;
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payslip-${payroll.employee?.employment?.employeeId}-${formatDate(payroll.payPeriod.startDate)}.json`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-800',
      calculated: 'bg-blue-100 text-blue-800',
      approved: 'bg-green-100 text-green-800',
      processed: 'bg-purple-100 text-purple-800',
      paid: 'bg-emerald-100 text-emerald-800'
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <AlertCircle className="h-5 w-5 text-red-400" />
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!payroll) {
    return (
      <div className="text-center py-8 text-gray-500">
        Payroll not found
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <Button variant="outline" onClick={onBack}>
            ← Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Payroll Details</h1>
            <p className="text-gray-600">
              {payroll.employee?.profile?.firstName} {payroll.employee?.profile?.lastName}
            </p>
          </div>
        </div>
        <div className="flex space-x-3">
          <Badge className={getStatusColor(payroll.status)}>
            {payroll.status}
          </Badge>
          <Button variant="outline" onClick={handleDownloadPayslip}>
            <Download className="h-4 w-4 mr-2" />
            Download Payslip
          </Button>
          {payroll.status === 'calculated' && (
            <Button 
              onClick={handleApprove}
              disabled={actionLoading}
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              {actionLoading ? 'Approving...' : 'Approve'}
            </Button>
          )}
          {payroll.status === 'approved' && (
            <Button 
              onClick={handleProcess}
              disabled={actionLoading}
            >
              <DollarSign className="h-4 w-4 mr-2" />
              {actionLoading ? 'Processing...' : 'Process Payment'}
            </Button>
          )}
          {['draft', 'calculated'].includes(payroll.status) && (
            <Button variant="outline" onClick={() => onEdit(payroll)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Employee Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <User className="h-5 w-5 mr-2" />
              Employee Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                <User className="h-6 w-6 text-blue-600" />
              </div>
              <div>
                <div className="font-medium">
                  {payroll.employee?.profile?.firstName} {payroll.employee?.profile?.lastName}
                </div>
                <div className="text-sm text-gray-500">
                  ID: {payroll.employee?.employment?.employeeId}
                </div>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center text-sm">
                <Building className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Department:</span>
                <span className="ml-auto font-medium">
                  {payroll.employee?.employment?.department}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <Mail className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Email:</span>
                <span className="ml-auto font-medium truncate">
                  {payroll.employee?.email}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <Phone className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Phone:</span>
                <span className="ml-auto font-medium">
                  {payroll.employee?.profile?.phone || 'N/A'}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <MapPin className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Address:</span>
                <span className="ml-auto font-medium text-right">
                  {payroll.employee?.profile?.address || 'N/A'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Pay Period Information */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Calendar className="h-5 w-5 mr-2" />
              Pay Period
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex items-center text-sm">
                <Calendar className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Period Type:</span>
                <span className="ml-auto font-medium capitalize">
                  {payroll.payPeriod?.type}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <Calendar className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Start Date:</span>
                <span className="ml-auto font-medium">
                  {formatDate(payroll.payPeriod?.startDate)}
                </span>
              </div>
              <div className="flex items-center text-sm">
                <Calendar className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">End Date:</span>
                <span className="ml-auto font-medium">
                  {formatDate(payroll.payPeriod?.endDate)}
                </span>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex items-center text-sm">
                <Clock className="h-4 w-4 mr-2 text-gray-400" />
                <span className="text-gray-600">Status:</span>
                <Badge className={`ml-auto ${getStatusColor(payroll.status)}`}>
                  {payroll.status}
                </Badge>
              </div>
              {payroll.approvedBy && (
                <div className="flex items-center text-sm">
                  <CheckCircle className="h-4 w-4 mr-2 text-gray-400" />
                  <span className="text-gray-600">Approved By:</span>
                  <span className="ml-auto font-medium">
                    {payroll.approvedBy?.profile?.firstName} {payroll.approvedBy?.profile?.lastName}
                  </span>
                </div>
              )}
              {payroll.approvedAt && (
                <div className="flex items-center text-sm">
                  <Clock className="h-4 w-4 mr-2 text-gray-400" />
                  <span className="text-gray-600">Approved At:</span>
                  <span className="ml-auto font-medium">
                    {formatDate(payroll.approvedAt)}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Financial Summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <DollarSign className="h-5 w-5 mr-2" />
              Financial Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Gross Earnings:</span>
                <span className="font-bold text-green-600">
                  {formatCurrency(payroll.totals?.grossEarnings)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Total Deductions:</span>
                <span className="font-bold text-red-600">
                  {formatCurrency(payroll.totals?.totalDeductions)}
                </span>
              </div>
              <Separator />
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-900">Net Pay:</span>
                <span className="text-xl font-bold text-blue-600">
                  {formatCurrency(payroll.totals?.netPay)}
                </span>
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Payment Method:</span>
                <span className="font-medium capitalize">
                  {payroll.payment?.method?.replace('-', ' ')}
                </span>
              </div>
              {payroll.payment?.paymentDate && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Payment Date:</span>
                  <span className="font-medium">
                    {formatDate(payroll.payment.paymentDate)}
                  </span>
                </div>
              )}
              {payroll.payment?.transactionId && (
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Transaction ID:</span>
                  <span className="font-medium text-xs">
                    {payroll.payment.transactionId}
                  </span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Earnings Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <TrendingUp className="h-5 w-5 mr-2" />
              Earnings Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-sm">Basic Salary:</span>
                <span className="font-medium">
                  {formatCurrency(payroll.earnings?.basicSalary)}
                </span>
              </div>
              {payroll.earnings?.overtime > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Overtime:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.earnings.overtime)}
                  </span>
                </div>
              )}
              {payroll.earnings?.bonuses > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Bonuses:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.earnings.bonuses)}
                  </span>
                </div>
              )}
              {payroll.earnings?.commissions > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Commissions:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.earnings.commissions)}
                  </span>
                </div>
              )}
              
              {/* Allowances */}
              {Object.values(payroll.earnings?.allowances || {}).some(val => val > 0) && (
                <>
                  <Separator />
                  <div className="text-sm font-medium text-gray-700">Allowances:</div>
                  {payroll.earnings?.allowances?.housing > 0 && (
                    <div className="flex justify-between items-center ml-4">
                      <span className="text-sm">Housing:</span>
                      <span className="font-medium">
                        {formatCurrency(payroll.earnings.allowances.housing)}
                      </span>
                    </div>
                  )}
                  {payroll.earnings?.allowances?.transport > 0 && (
                    <div className="flex justify-between items-center ml-4">
                      <span className="text-sm">Transport:</span>
                      <span className="font-medium">
                        {formatCurrency(payroll.earnings.allowances.transport)}
                      </span>
                    </div>
                  )}
                  {payroll.earnings?.allowances?.medical > 0 && (
                    <div className="flex justify-between items-center ml-4">
                      <span className="text-sm">Medical:</span>
                      <span className="font-medium">
                        {formatCurrency(payroll.earnings.allowances.medical)}
                      </span>
                    </div>
                  )}
                  {payroll.earnings?.allowances?.other > 0 && (
                    <div className="flex justify-between items-center ml-4">
                      <span className="text-sm">Other:</span>
                      <span className="font-medium">
                        {formatCurrency(payroll.earnings.allowances.other)}
                      </span>
                    </div>
                  )}
                </>
              )}
              
              <Separator />
              <div className="flex justify-between items-center font-bold">
                <span>Total Gross:</span>
                <span className="text-green-600">
                  {formatCurrency(payroll.totals?.grossEarnings)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Deductions Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <AlertCircle className="h-5 w-5 mr-2" />
              Deductions Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {payroll.deductions?.tax > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Tax:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.tax)}
                  </span>
                </div>
              )}
              {payroll.deductions?.socialSecurity > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Social Security:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.socialSecurity)}
                  </span>
                </div>
              )}
              {payroll.deductions?.healthInsurance > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Health Insurance:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.healthInsurance)}
                  </span>
                </div>
              )}
              {payroll.deductions?.pension > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Pension:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.pension)}
                  </span>
                </div>
              )}
              {payroll.deductions?.loan > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Loan:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.loan)}
                  </span>
                </div>
              )}
              {payroll.deductions?.advances > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Advances:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.advances)}
                  </span>
                </div>
              )}
              {payroll.deductions?.absences > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Absence Deductions:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.absences)}
                  </span>
                </div>
              )}
              {payroll.deductions?.latePenalties > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Late Penalties:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.latePenalties)}
                  </span>
                </div>
              )}
              {payroll.deductions?.otherDeductions > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Other Deductions:</span>
                  <span className="font-medium">
                    {formatCurrency(payroll.deductions.otherDeductions)}
                  </span>
                </div>
              )}
              
              <Separator />
              <div className="flex justify-between items-center font-bold">
                <span>Total Deductions:</span>
                <span className="text-red-600">
                  {formatCurrency(payroll.totals?.totalDeductions)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Attendance Information */}
      {payroll.attendance && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Clock className="h-5 w-5 mr-2" />
              Attendance Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {payroll.attendance.workingDays}
                </div>
                <div className="text-sm text-gray-600">Working Days</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {payroll.attendance.presentDays}
                </div>
                <div className="text-sm text-gray-600">Present Days</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {payroll.attendance.absentDays}
                </div>
                <div className="text-sm text-gray-600">Absent Days</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">
                  {payroll.attendance.lateDays}
                </div>
                <div className="text-sm text-gray-600">Late Days</div>
              </div>
            </div>
            
            {payroll.attendance.overtimeHours > 0 && (
              <div className="mt-4 text-center">
                <div className="text-xl font-bold text-purple-600">
                  {payroll.attendance.overtimeHours}h
                </div>
                <div className="text-sm text-gray-600">Overtime Hours</div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Calculation Metadata */}
      {payroll.calculationMetadata && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Calculator className="h-5 w-5 mr-2" />
              Calculation Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">
                  {payroll.calculationMetadata.eligibleWorkingDays}
                </div>
                <div className="text-sm text-gray-600">Eligible Working Days</div>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-green-600">
                  {formatCurrency(payroll.calculationMetadata.dailyRate)}
                </div>
                <div className="text-sm text-gray-600">Daily Rate</div>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">
                  {payroll.calculationMetadata.calendarDays}
                </div>
                <div className="text-sm text-gray-600">Calendar Days</div>
              </div>
              <div className="text-center p-4 bg-gray-50 rounded-lg">
                <Badge className={payroll.calculationMetadata.sundayExclusionEnabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                  {payroll.calculationMetadata.sundayExclusionEnabled ? 'Enabled' : 'Disabled'}
                </Badge>
                <div className="text-sm text-gray-600 mt-2">Sunday Exclusion</div>
              </div>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start space-x-2">
                <Info className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <h4 className="font-medium text-blue-900">Calculation Method</h4>
                  <p className="text-sm text-blue-800 mt-1">
                    This payroll was calculated using the <strong>{payroll.calculationMetadata.basis?.replace('_', ' ')}</strong> method.
                    {payroll.calculationMetadata.sundayExclusionEnabled && (
                      <> Sundays were excluded from working day calculations.</>
                    )}
                    {payroll.calculationMetadata.excludedDays && payroll.calculationMetadata.excludedDays.length > 0 && (
                      <> {payroll.calculationMetadata.excludedDays.length} day(s) were excluded from calculations.</>
                    )}
                  </p>
                </div>
              </div>
            </div>

            {payroll.calculationMetadata.excludedDays && payroll.calculationMetadata.excludedDays.length > 0 && (
              <div>
                <h4 className="font-medium text-gray-900 mb-2">Excluded Days</h4>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {payroll.calculationMetadata.excludedDays.map((day, index) => (
                    <div key={index} className="flex items-center justify-between text-sm bg-gray-50 p-2 rounded">
                      <span>{formatDate(day.date)}</span>
                      <Badge variant="outline" className="text-xs">
                        {day.reason}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-xs text-gray-500">
              Calculated on: {formatDate(payroll.calculationMetadata.calculationDate)}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Notes */}
      {payroll.notes && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="h-5 w-5 mr-2" />
              Notes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-700">{payroll.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PayrollDetails;
