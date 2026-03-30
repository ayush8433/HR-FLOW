import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { 
  Users, 
  DollarSign, 
  TrendingUp, 
  Calendar,
  FileText,
  Download,
  Eye,
  CheckCircle,
  Clock,
  AlertCircle,
  Settings,
  Play,
  Calculator,
  RefreshCw,
  BarChart3,
  Activity,
  Zap,
  AlertTriangle,
  Info,
  Loader2
} from 'lucide-react';
import { payrollAPI } from '../../services/api';
import { formatCurrency, formatDate } from '../../utils/formatters';

const PayrollDashboard = () => {
  const [stats, setStats] = useState(null);
  const [recentPayrolls, setRecentPayrolls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generatingPayroll, setGeneratingPayroll] = useState(false);
  const [config, setConfig] = useState(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(null);
  const [showGenerationModal, setShowGenerationModal] = useState(false);
  const [generationStatus, setGenerationStatus] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);

  useEffect(() => {
    fetchDashboardData();
    fetchPayrollConfiguration();
    fetchGenerationStatus();
    
    // Set up periodic status refresh during generation
    const interval = setInterval(() => {
      if (generatingPayroll) {
        fetchGenerationStatus();
      }
    }, 3000); // Refresh every 3 seconds during generation
    
    return () => clearInterval(interval);
  }, [generatingPayroll, selectedYear, selectedMonth]);

  const fetchGenerationStatus = async () => {
    try {
      setLoadingStatus(true);
      const response = await payrollAPI.getGenerationStatus(selectedYear, selectedMonth);
      const status = response.status || response.data?.status || response;
      setGenerationStatus(status);
      
      // Auto-refresh dashboard data if generation completed
      if (status?.progress?.isComplete && generatingPayroll) {
        setGeneratingPayroll(false);
        setShowGenerationModal(false);
        fetchDashboardData();
      }
    } catch (err) {
      console.error('Failed to fetch generation status:', err);
      // Don't set error here as this is a background operation
    } finally {
      setLoadingStatus(false);
    }
  };

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [statsResponse, payrollsResponse] = await Promise.all([
        payrollAPI.getStats().catch(err => {
          console.error('Failed to fetch payroll stats:', err);
          return { data: { totalPayrolls: 0, totalGrossEarnings: 0, totalNetPay: 0, byStatus: {} } };
        }),
        payrollAPI.getPayrolls({ limit: 10 }).catch(err => {
          console.error('Failed to fetch payrolls:', err);
          return { payrolls: [] };
        })
      ]);

      // Safely extract data with fallbacks
      const stats = statsResponse.data || statsResponse || {};
      const payrolls = payrollsResponse.payrolls || payrollsResponse.data?.payrolls || [];
      
      setStats(stats);
      setRecentPayrolls(Array.isArray(payrolls) ? payrolls : []);
    } catch (err) {
      console.error('Dashboard data fetch error:', err);
      setError(err.message || 'Failed to load dashboard data');
      // Set fallback data
      setStats({ totalPayrolls: 0, totalGrossEarnings: 0, totalNetPay: 0, byStatus: {} });
      setRecentPayrolls([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchPayrollConfiguration = async () => {
    try {
      const response = await payrollAPI.getConfiguration();
      const config = response.configuration || response.data?.configuration || response;
      setConfig(config);
    } catch (err) {
      console.error('Failed to fetch payroll configuration:', err);
      // Set default configuration
      setConfig({
        sundayExclusion: { enabled: false },
        salaryCalculation: { basis: 'working_days', overtimeRate: 1.5 },
        absenceDeductionRules: { deductForUnapprovedAbsences: true }
      });
    }
  };

  const handlePreviewPayroll = async () => {
    try {
      setLoadingPreview(true);
      setError(null);
      const response = await payrollAPI.previewPayrollGeneration(selectedYear, selectedMonth);
      const preview = response.preview || response.data?.preview || response;
      setPreviewData(preview);
      setShowPreviewModal(true);
    } catch (err) {
      console.error('Failed to preview payroll:', err);
      const errorMessage = err.response?.data?.message || err.message || 'Failed to generate payroll preview';
      setError(errorMessage);
      alert(`Error generating payroll preview: ${errorMessage}`);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleGenerateEndOfMonthPayroll = async (autoApprove = false, regenerateExisting = false) => {
    try {
      setGeneratingPayroll(true);
      setShowGenerationModal(true);
      setGenerationProgress(0);

      const response = await payrollAPI.generateEndOfMonthPayroll({
        year: selectedYear,
        month: selectedMonth,
        autoApprove,
        regenerateExisting
      });

      if (response.success) {
        setGenerationProgress(100);
        setTimeout(() => {
          setGeneratingPayroll(false);
          setShowGenerationModal(false);
          fetchDashboardData();
          fetchGenerationStatus();
          
          alert(`Payroll generation completed! ${response.summary.successful} employees processed successfully.`);
        }, 2000);
      } else {
        throw new Error(response.message || 'Payroll generation failed');
      }
    } catch (err) {
      setError(err.message);
      setGeneratingPayroll(false);
      setShowGenerationModal(false);
      alert(`Error generating payroll: ${err.message}`);
    }
  };

  const handleCalculateWorkingDays = async () => {
    try {
      const currentDate = new Date();
      const startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      const endDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);

      const response = await payrollAPI.calculateWorkingDays(startDate, endDate);
      
      alert(`Working days calculation:\nTotal days: ${response.totalDays}\nWorking days: ${response.workingDays}\nExcluded days: ${response.excludedDays.length}`);
    } catch (err) {
      setError(err.message);
      alert(`Error calculating working days: ${err.message}`);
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

  const getStatusIcon = (status) => {
    const icons = {
      draft: Clock,
      calculated: FileText,
      approved: CheckCircle,
      processed: Users,
      paid: DollarSign
    };
    return icons[status] || FileText;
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
            <h3 className="text-sm font-medium text-red-800">Error loading dashboard</h3>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header with Period Selection */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payroll Dashboard</h1>
          <p className="text-gray-600">Manage payroll and compensation</p>
        </div>
        <div className="flex items-center space-x-3">
          {/* Period Selection */}
          <div className="flex items-center space-x-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
              className="border rounded px-3 py-2"
            >
              {Array.from({ length: 5 }, (_, i) => {
                const year = new Date().getFullYear() - 2 + i;
                return <option key={year} value={year}>{year}</option>;
              })}
            </select>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
              className="border rounded px-3 py-2"
            >
              {[
                { value: 1, label: 'January' },
                { value: 2, label: 'February' },
                { value: 3, label: 'March' },
                { value: 4, label: 'April' },
                { value: 5, label: 'May' },
                { value: 6, label: 'June' },
                { value: 7, label: 'July' },
                { value: 8, label: 'August' },
                { value: 9, label: 'September' },
                { value: 10, label: 'October' },
                { value: 11, label: 'November' },
                { value: 12, label: 'December' }
              ].map(month => (
                <option key={month.value} value={month.value}>{month.label}</option>
              ))}
            </select>
          </div>
          
          <Button variant="outline" onClick={handleCalculateWorkingDays}>
            <Calculator className="h-4 w-4 mr-2" />
            Calculate Working Days
          </Button>
          <Button variant="outline" onClick={() => setShowConfigModal(true)}>
            <Settings className="h-4 w-4 mr-2" />
            Configure Settings
          </Button>
          <Button variant="outline" onClick={handlePreviewPayroll} disabled={loadingPreview}>
            {loadingPreview ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Previewing...</>
            ) : (
              <><Eye className="h-4 w-4 mr-2" />Preview Payroll</>
            )}
          </Button>
        </div>
      </div>

      {/* Generation Status Alert */}
      {generationStatus && (
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Activity className="h-5 w-5 text-blue-500" />
                <div>
                  <h3 className="font-semibold">Payroll Generation Status</h3>
                  <p className="text-sm text-gray-600">
                    {generationStatus.progress?.totalEmployees || 0} total employees, 
                    {generationStatus.progress?.processedEmployees || 0} processed 
                    ({generationStatus.progress?.completionPercentage || 0}%)
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-32 bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                    style={{ width: `${generationStatus.progress?.completionPercentage || 0}%` }}
                  ></div>
                </div>
                <span className="text-sm font-medium">
                  {generationStatus.progress?.completionPercentage || 0}%
                </span>
              </div>
            </div>
            
            {/* Status Breakdown */}
            <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-4">
              {Object.entries(generationStatus.breakdown?.byStatus || {}).map(([status, count]) => {
                const StatusIcon = getStatusIcon(status);
                return (
                  <div key={status} className="flex items-center space-x-2">
                    <StatusIcon className="h-4 w-4 text-gray-400" />
                    <span className="text-sm capitalize">{status}: {count}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Payrolls</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalPayrolls || 0}</div>
            <p className="text-xs text-muted-foreground">
              This month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gross Earnings</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats?.totalGrossEarnings || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              Total payroll amount
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Net Pay</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats?.totalNetPay || 0)}
            </div>
            <p className="text-xs text-muted-foreground">
              After deductions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {stats?.byStatus?.calculated || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              Awaiting approval
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Payroll Status Overview</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(stats?.byStatus || {}).map(([status, count]) => {
                const StatusIcon = getStatusIcon(status);
                const total = Object.values(stats?.byStatus || {}).reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? (count / total * 100).toFixed(1) : 0;
                
                return (
                  <div key={status} className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <StatusIcon className="h-5 w-5 text-gray-400" />
                      <span className="capitalize font-medium">{status}</span>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="flex-1 bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${percentage}%` }}
                        ></div>
                      </div>
                      <span className="text-sm text-gray-600 w-12 text-right">{count}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Automated Payroll Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button 
              className="w-full justify-start"
              onClick={handleGenerateEndOfMonthPayroll}
              disabled={generatingPayroll}
            >
              {generatingPayroll ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 mr-2" />
                  Generate Monthly Payroll
                </>
              )}
            </Button>
            <Button 
              variant="outline" 
              className="w-full justify-start"
              onClick={handleCalculateWorkingDays}
            >
              <Calculator className="h-4 w-4 mr-2" />
              Calculate Working Days
            </Button>
            <Button 
              variant="outline" 
              className="w-full justify-start"
              onClick={() => setShowConfigModal(true)}
            >
              <Settings className="h-4 w-4 mr-2" />
              Payroll Configuration
            </Button>
            <Button variant="outline" className="w-full justify-start">
              <FileText className="h-4 w-4 mr-2" />
              Generate from Attendance
            </Button>
            <Button variant="outline" className="w-full justify-start">
              <Download className="h-4 w-4 mr-2" />
              Download Reports
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Recent Payrolls */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Recent Payrolls</CardTitle>
            <Button variant="outline" size="sm">
              View All
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left p-2">Employee</th>
                  <th className="text-left p-2">Period</th>
                  <th className="text-left p-2">Net Pay</th>
                  <th className="text-left p-2">Status</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {recentPayrolls?.map((payroll) => (
                  <tr key={payroll._id} className="border-b hover:bg-gray-50">
                    <td className="p-2">
                      <div>
                        <div className="font-medium">
                          {payroll.employee?.profile?.firstName} {payroll.employee?.profile?.lastName}
                        </div>
                        <div className="text-gray-500 text-xs">
                          {payroll.employee?.employment?.employeeId}
                        </div>
                      </div>
                    </td>
                    <td className="p-2">
                      <div className="text-xs">
                        {formatDate(payroll.payPeriod.startDate)} - {formatDate(payroll.payPeriod.endDate)}
                      </div>
                    </td>
                    <td className="p-2">
                      <span className="font-medium">
                        {formatCurrency(payroll.totals?.netPay || 0)}
                      </span>
                    </td>
                    <td className="p-2">
                      <Badge className={getStatusColor(payroll.status)}>
                        {payroll.status}
                      </Badge>
                    </td>
                    <td className="p-2">
                      <div className="flex space-x-2">
                        <Button variant="ghost" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="sm">
                          <Download className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )) || (
                  <tr>
                    <td colSpan="5" className="text-center p-4 text-gray-500">
                      No payroll records found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Payroll Generation Progress Modal */}
      {showGenerationModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <div className="text-center">
              <div className="mb-4">
                {generatingPayroll ? (
                  <RefreshCw className="h-12 w-12 text-blue-600 animate-spin mx-auto" />
                ) : (
                  <CheckCircle className="h-12 w-12 text-green-600 mx-auto" />
                )}
              </div>
              
              <h2 className="text-xl font-bold mb-2">
                {generatingPayroll ? 'Generating Payroll' : 'Payroll Generation Complete'}
              </h2>
              
              <p className="text-gray-600 mb-4">
                {generatingPayroll 
                  ? `Processing payroll for ${selectedMonth}/${selectedYear}. Please wait...`
                  : 'Payroll has been generated successfully!'
                }
              </p>
              
              {generatingPayroll && (
                <div className="mb-4">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300" 
                      style={{ width: `${generationProgress || 0}%` }}
                    ></div>
                  </div>
                  <p className="text-sm text-gray-500 mt-2">
                    {generationProgress || 0}% Complete
                  </p>
                </div>
              )}
              
              {!generatingPayroll && (
                <Button 
                  onClick={() => setShowGenerationModal(false)}
                  className="w-full"
                >
                  Close
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Payroll Preview Modal */}
      {showPreviewModal && previewData && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Payroll Preview - {previewData.period?.monthName}</h2>
              <Button 
                variant="ghost" 
                onClick={() => setShowPreviewModal(false)}
              >
                ×
              </Button>
            </div>
            
            <div className="space-y-6">
              {/* Preview Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <Users className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                      <div className="text-2xl font-bold">{previewData.statistics?.totalEmployees || 0}</div>
                      <p className="text-sm text-gray-600">Total Employees</p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <Calendar className="h-8 w-8 text-green-600 mx-auto mb-2" />
                      <div className="text-2xl font-bold">{previewData.statistics?.totalWorkingDays || 0}</div>
                      <p className="text-sm text-gray-600">Working Days</p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <CheckCircle className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                      <div className="text-2xl font-bold">{previewData.statistics?.existingPayrollCount || 0}</div>
                      <p className="text-sm text-gray-600">Existing Payrolls</p>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="pt-6">
                    <div className="text-center">
                      <Play className="h-8 w-8 text-orange-600 mx-auto mb-2" />
                      <div className="text-2xl font-bold">{previewData.statistics?.newPayrollCount || 0}</div>
                      <p className="text-sm text-gray-600">New Payrolls</p>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Configuration Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>Configuration Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Sunday Exclusion</p>
                      <p className="font-semibold">
                        {previewData.payrollConfiguration?.sundayExclusion?.enabled ? 'Enabled' : 'Disabled'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-600">Calculation Basis</p>
                      <p className="font-semibold capitalize">
                        {previewData.payrollConfiguration?.salaryCalculation?.basis || 'working_days'}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-600">Overtime Rate</p>
                      <p className="font-semibold">
                        {previewData.payrollConfiguration?.salaryCalculation?.overtimeRate || 1.5}x
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-600">Absence Deductions</p>
                      <p className="font-semibold">
                        {previewData.payrollConfiguration?.absenceDeductionRules?.deductForUnapprovedAbsences ? 'Enabled' : 'Disabled'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Employee Attendance Summary */}
              <Card>
                <CardHeader>
                  <CardTitle>Employee Attendance Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left p-2">Employee</th>
                          <th className="text-left p-2">Department</th>
                          <th className="text-left p-2">Working Days</th>
                          <th className="text-left p-2">Present Days</th>
                          <th className="text-left p-2">Absent Days</th>
                          <th className="text-left p-2">Late Days</th>
                          <th className="text-left p-2">Est. Daily Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewData.attendanceSummary?.slice(0, 10).map((employee, index) => (
                          <tr key={index} className="border-b hover:bg-gray-50">
                            <td className="p-2 font-medium">{employee.employeeName}</td>
                            <td className="p-2">{employee.department || 'N/A'}</td>
                            <td className="p-2">{employee.attendance?.workingDays || 0}</td>
                            <td className="p-2">{employee.attendance?.presentDays || 0}</td>
                            <td className="p-2">{employee.attendance?.absentDays || 0}</td>
                            <td className="p-2">{employee.attendance?.lateDays || 0}</td>
                            <td className="p-2">{formatCurrency(employee.estimatedDailyRate || 0)}</td>
                          </tr>
                        ))}
                        {(!previewData.attendanceSummary || previewData.attendanceSummary.length === 0) && (
                          <tr>
                            <td colSpan="7" className="text-center p-4 text-gray-500">
                              No attendance data found for this period
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                    {previewData.attendanceSummary?.length > 10 && (
                      <p className="text-sm text-gray-500 mt-2">
                        Showing first 10 of {previewData.attendanceSummary.length} employees
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3">
                <Button variant="outline" onClick={() => setShowPreviewModal(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={() => {
                    setShowPreviewModal(false);
                    handleGenerateEndOfMonthPayroll(false, false);
                  }}
                >
                  <Play className="h-4 w-4 mr-2" />
                  Generate Payroll
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payroll Configuration Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Payroll Configuration</h2>
              <Button 
                variant="ghost" 
                onClick={() => setShowConfigModal(false)}
              >
                ×
              </Button>
            </div>
            
            {config && (
              <div className="space-y-6">
                {/* Sunday Exclusion Settings */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Sunday Exclusion</h3>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={config.sundayExclusion?.enabled || false}
                        onChange={(e) => {
                          setConfig({
                            ...config,
                            sundayExclusion: {
                              ...config.sundayExclusion,
                              enabled: e.target.checked
                            }
                          });
                        }}
                        className="rounded"
                      />
                      <span>Exclude Sundays from working day calculations</span>
                    </label>
                    <p className="text-sm text-gray-600">
                      {config.sundayExclusion?.description || 'When enabled, Sundays will not be counted as working days for salary calculations.'}
                    </p>
                  </div>
                </div>

                {/* Salary Calculation Basis */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Salary Calculation</h3>
                  <div className="space-y-2">
                    <label className="block text-sm font-medium">Calculation Basis</label>
                    <select
                      value={config.salaryCalculation?.basis || 'working_days'}
                      onChange={(e) => {
                        setConfig({
                          ...config,
                          salaryCalculation: {
                            ...config.salaryCalculation,
                            basis: e.target.value
                          }
                        });
                      }}
                      className="w-full border rounded p-2"
                    >
                      <option value="working_days">Working Days (excluding Sundays)</option>
                      <option value="calendar_days">Calendar Days</option>
                      <option value="fixed_monthly">Fixed Monthly</option>
                    </select>
                  </div>
                </div>

                {/* Absence Deduction Rules */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Absence Deductions</h3>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={config.absenceDeductionRules?.deductForUnapprovedAbsences || false}
                        onChange={(e) => {
                          setConfig({
                            ...config,
                            absenceDeductionRules: {
                              ...config.absenceDeductionRules,
                              deductForUnapprovedAbsences: e.target.checked
                            }
                          });
                        }}
                        className="rounded"
                      />
                      <span>Deduct for unapproved absences</span>
                    </label>
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={config.absenceDeductionRules?.deductForApprovedLeave || false}
                        onChange={(e) => {
                          setConfig({
                            ...config,
                            absenceDeductionRules: {
                              ...config.absenceDeductionRules,
                              deductForApprovedLeave: e.target.checked
                            }
                          });
                        }}
                        className="rounded"
                      />
                      <span>Deduct for approved leave</span>
                    </label>
                    <div>
                      <label className="block text-sm font-medium">Half-day deduction rate</label>
                      <input
                        type="number"
                        min="0"
                        max="1"
                        step="0.1"
                        value={config.absenceDeductionRules?.halfDayDeductionRate || 0.5}
                        onChange={(e) => {
                          setConfig({
                            ...config,
                            absenceDeductionRules: {
                              ...config.absenceDeductionRules,
                              halfDayDeductionRate: parseFloat(e.target.value)
                            }
                          });
                        }}
                        className="w-full border rounded p-2"
                      />
                    </div>
                  </div>
                </div>

                {/* Automated Processing */}
                <div>
                  <h3 className="text-lg font-semibold mb-3">Automated Processing</h3>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={config.automatedProcessing?.enabled || false}
                        onChange={(e) => {
                          setConfig({
                            ...config,
                            automatedProcessing: {
                              ...config.automatedProcessing,
                              enabled: e.target.checked
                            }
                          });
                        }}
                        className="rounded"
                      />
                      <span>Enable automated payroll processing</span>
                    </label>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium">Processing Day</label>
                        <input
                          type="number"
                          min="1"
                          max="31"
                          value={config.automatedProcessing?.processingDay || 25}
                          onChange={(e) => {
                            setConfig({
                              ...config,
                              automatedProcessing: {
                                ...config.automatedProcessing,
                                processingDay: parseInt(e.target.value)
                              }
                            });
                          }}
                          className="w-full border rounded p-2"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium">Processing Time</label>
                        <input
                          type="time"
                          value={config.automatedProcessing?.processingTime || '23:00'}
                          onChange={(e) => {
                            setConfig({
                              ...config,
                              automatedProcessing: {
                                ...config.automatedProcessing,
                                processingTime: e.target.value
                              }
                            });
                          }}
                          className="w-full border rounded p-2"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex justify-end space-x-3 mt-6">
              <Button variant="outline" onClick={() => setShowConfigModal(false)}>
                Cancel
              </Button>
              <Button onClick={async () => {
                try {
                  await payrollAPI.updateConfiguration(config);
                  alert('Configuration updated successfully!');
                  setShowConfigModal(false);
                } catch (err) {
                  alert(`Error updating configuration: ${err.message}`);
                }
              }}>
                Save Configuration
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayrollDashboard;
