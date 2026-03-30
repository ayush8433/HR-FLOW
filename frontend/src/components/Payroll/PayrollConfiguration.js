import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { 
  Settings, 
  Calendar, 
  DollarSign, 
  Clock,
  Save,
  RefreshCw,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { payrollAPI } from '../../services/api';

const PayrollConfiguration = () => {
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    fetchConfiguration();
  }, []);

  const fetchConfiguration = async () => {
    try {
      setLoading(true);
      const response = await payrollAPI.getConfiguration();
      setConfig(response.configuration);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const saveConfiguration = async () => {
    try {
      setSaving(true);
      setError(null);
      setSuccess(null);

      await payrollAPI.updateConfiguration(config);
      setSuccess('Configuration updated successfully!');
      
      // Clear success message after 3 seconds
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateConfig = (section, field, value) => {
    setConfig(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };

  const updateNestedConfig = (section, subsection, field, value) => {
    setConfig(prev => ({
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
          <AlertTriangle className="h-5 w-5 text-red-400" />
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">Error</h3>
            <p className="mt-1 text-sm text-red-700">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payroll Configuration</h1>
          <p className="text-gray-600">Configure payroll rules and automated processing</p>
        </div>
        <div className="flex space-x-3">
          <Button variant="outline" onClick={fetchConfiguration} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button onClick={saveConfiguration} disabled={saving}>
            {saving ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Configuration
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Success Message */}
      {success && (
        <div className="bg-green-50 border border-green-200 rounded-md p-4">
          <div className="flex">
            <CheckCircle className="h-5 w-5 text-green-400" />
            <div className="ml-3">
              <p className="text-sm text-green-800">{success}</p>
            </div>
          </div>
        </div>
      )}

      {/* Sunday Exclusion Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Calendar className="h-5 w-5 mr-2" />
            Sunday Exclusion Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium">Exclude Sundays from Working Days</label>
              <p className="text-sm text-gray-600">
                When enabled, Sundays will not be counted as working days for salary calculations
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config?.sundayExclusion?.enabled || false}
                onChange={(e) => updateConfig('sundayExclusion', 'enabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
          
          {config?.sundayExclusion?.enabled && (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
              <p className="text-sm text-blue-800">
                <strong>Active:</strong> Sundays will be excluded from working day calculations.
                Daily salary rates will be calculated based on actual working days (excluding Sundays).
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Salary Calculation Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <DollarSign className="h-5 w-5 mr-2" />
            Salary Calculation Rules
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Calculation Basis</label>
            <select
              value={config?.salaryCalculation?.basis || 'working_days'}
              onChange={(e) => updateConfig('salaryCalculation', 'basis', e.target.value)}
              className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="working_days">Working Days (excluding Sundays)</option>
              <option value="calendar_days">Calendar Days</option>
              <option value="fixed_monthly">Fixed Monthly</option>
            </select>
            <p className="text-sm text-gray-600 mt-1">
              Determines how daily salary rates are calculated for payroll processing
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Overtime Rate Multiplier</label>
            <input
              type="number"
              min="1"
              step="0.1"
              value={config?.salaryCalculation?.overtimeRate || 1.5}
              onChange={(e) => updateConfig('salaryCalculation', 'overtimeRate', parseFloat(e.target.value))}
              className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-sm text-gray-600 mt-1">
              Multiplier applied to hourly rate for overtime calculations (e.g., 1.5 = time and a half)
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium">Include Allowances in Calculation</label>
              <p className="text-sm text-gray-600">
                Include housing, transport, and other allowances in salary calculations
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config?.salaryCalculation?.includeAllowancesInCalculation || false}
                onChange={(e) => updateConfig('salaryCalculation', 'includeAllowancesInCalculation', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Absence Deduction Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <AlertTriangle className="h-5 w-5 mr-2" />
            Absence Deduction Rules
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium">Deduct for Unapproved Absences</label>
              <p className="text-sm text-gray-600">
                Automatically deduct salary for unapproved absences
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config?.absenceDeductionRules?.deductForUnapprovedAbsences || false}
                onChange={(e) => updateNestedConfig('absenceDeductionRules', 'deductForUnapprovedAbsences', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium">Deduct for Approved Leave</label>
              <p className="text-sm text-gray-600">
                Deduct salary for approved leave requests
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config?.absenceDeductionRules?.deductForApprovedLeave || false}
                onChange={(e) => updateNestedConfig('absenceDeductionRules', 'deductForApprovedLeave', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Half-Day Deduction Rate</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.1"
              value={config?.absenceDeductionRules?.halfDayDeductionRate || 0.5}
              onChange={(e) => updateNestedConfig('absenceDeductionRules', 'halfDayDeductionRate', parseFloat(e.target.value))}
              className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-sm text-gray-600 mt-1">
              Fraction of daily salary to deduct for half-day absences (0.5 = 50% deduction)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Late Deduction Rate</label>
            <input
              type="number"
              min="0"
              max="1"
              step="0.1"
              value={config?.absenceDeductionRules?.lateDeductionRate || 0}
              onChange={(e) => updateNestedConfig('absenceDeductionRules', 'lateDeductionRate', parseFloat(e.target.value))}
              className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-sm text-gray-600 mt-1">
              Fraction of daily salary to deduct for late arrivals (0 = no deduction, 0.1 = 10% deduction)
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Automated Processing Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Clock className="h-5 w-5 mr-2" />
            Automated Processing
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium">Enable Automated Processing</label>
              <p className="text-sm text-gray-600">
                Automatically generate payroll at scheduled times
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={config?.automatedProcessing?.enabled || false}
                onChange={(e) => updateNestedConfig('automatedProcessing', 'enabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {config?.automatedProcessing?.enabled && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Processing Day</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={config?.automatedProcessing?.processingDay || 25}
                    onChange={(e) => updateNestedConfig('automatedProcessing', 'processingDay', parseInt(e.target.value))}
                    className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-sm text-gray-600 mt-1">Day of month to process payroll</p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Processing Time</label>
                  <input
                    type="time"
                    value={config?.automatedProcessing?.processingTime || '23:00'}
                    onChange={(e) => updateNestedConfig('automatedProcessing', 'processingTime', e.target.value)}
                    className="w-full border border-gray-300 rounded-md p-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-sm text-gray-600 mt-1">Time of day to process payroll</p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium">Auto-Approve Generated Payroll</label>
                  <p className="text-sm text-gray-600">
                    Automatically approve payroll when generated
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config?.automatedProcessing?.autoApprove || false}
                    onChange={(e) => updateNestedConfig('automatedProcessing', 'autoApprove', e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Configuration Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Settings className="h-5 w-5 mr-2" />
            Configuration Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <Badge className={config?.sundayExclusion?.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                {config?.sundayExclusion?.enabled ? 'Enabled' : 'Disabled'}
              </Badge>
              <p className="text-sm font-medium mt-2">Sunday Exclusion</p>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <Badge className="bg-blue-100 text-blue-800">
                {config?.salaryCalculation?.basis?.replace('_', ' ').toUpperCase()}
              </Badge>
              <p className="text-sm font-medium mt-2">Calculation Basis</p>
            </div>
            <div className="text-center p-4 bg-gray-50 rounded-lg">
              <Badge className={config?.automatedProcessing?.enabled ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                {config?.automatedProcessing?.enabled ? 'Enabled' : 'Disabled'}
              </Badge>
              <p className="text-sm font-medium mt-2">Automated Processing</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default PayrollConfiguration;
