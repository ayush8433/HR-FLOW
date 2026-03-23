import React, { useState } from 'react';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  Plus, 
  List, 
  BarChart3, 
  FileText,
  Users,
  DollarSign,
  TrendingUp,
  Calendar
} from 'lucide-react';

// Import components
import PayrollDashboard from '../components/Payroll/PayrollDashboard';
import { payrollAPI } from '../services/api';
import PayrollList from '../components/Payroll/PayrollList';
import PayrollForm from '../components/Payroll/PayrollForm';
import PayrollDetails from '../components/Payroll/PayrollDetails';

const PayrollPage = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [currentView, setCurrentView] = useState('list');
  const [selectedPayrollId, setSelectedPayrollId] = useState(null);

  const handleCreatePayroll = () => {
    setSelectedPayrollId(null);
    setCurrentView('form');
  };

  const handleEditPayroll = (payroll) => {
    setSelectedPayrollId(payroll._id);
    setCurrentView('form');
  };

  const handleViewPayroll = (payroll) => {
    setSelectedPayrollId(payroll._id);
    setCurrentView('details');
  };

  const handleSavePayroll = () => {
    setCurrentView('list');
    setSelectedPayrollId(null);
  };

  const handleCancelForm = () => {
    setCurrentView('list');
    setSelectedPayrollId(null);
  };

  const handleBackToList = () => {
    setCurrentView('list');
    setSelectedPayrollId(null);
  };

  const renderQuickActions = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={handleCreatePayroll}>
        <CardContent className="flex items-center p-4">
          <Plus className="h-8 w-8 text-blue-600 mr-3" />
          <div>
            <h3 className="font-medium">Create Payroll</h3>
            <p className="text-sm text-gray-600">Generate new payroll</p>
          </div>
        </CardContent>
      </Card>

      <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setCurrentView('list')}>
        <CardContent className="flex items-center p-4">
          <List className="h-8 w-8 text-green-600 mr-3" />
          <div>
            <h3 className="font-medium">View All</h3>
            <p className="text-sm text-gray-600">Browse payroll records</p>
          </div>
        </CardContent>
      </Card>

      <Card className="cursor-pointer hover:shadow-md transition-shadow">
        <CardContent className="flex items-center p-4">
          <Calendar className="h-8 w-8 text-purple-600 mr-3" />
          <div>
            <h3 className="font-medium">Monthly Report</h3>
            <p className="text-sm text-gray-600">Generate monthly payroll</p>
          </div>
        </CardContent>
      </Card>

      <Card className="cursor-pointer hover:shadow-md transition-shadow">
        <CardContent className="flex items-center p-4">
          <TrendingUp className="h-8 w-8 text-orange-600 mr-3" />
          <div>
            <h3 className="font-medium">Analytics</h3>
            <p className="text-sm text-gray-600">View payroll insights</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderContent = () => {
    switch (currentView) {
      case 'form':
        return (
          <PayrollForm
            payrollId={selectedPayrollId}
            onSave={handleSavePayroll}
            onCancel={handleCancelForm}
          />
        );
      case 'details':
        return (
          <PayrollDetails
            payrollId={selectedPayrollId}
            onEdit={handleEditPayroll}
            onBack={handleBackToList}
          />
        );
      case 'list':
        return <PayrollList />;
      default:
        return <PayrollList />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Payroll Management</h1>
              <p className="mt-2 text-gray-600">Manage employee compensation and payroll processing</p>
            </div>
            <div className="flex space-x-3">
              <Button variant="outline" onClick={() => setCurrentView('list')}>
                <List className="h-4 w-4 mr-2" />
                View All
              </Button>
              <Button onClick={handleCreatePayroll}>
                <Plus className="h-4 w-4 mr-2" />
                Create Payroll
              </Button>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        {currentView === 'list' && renderQuickActions()}

        {/* Main Content */}
        <div className="space-y-6">
          {currentView === 'list' && (
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="dashboard" className="flex items-center">
                  <BarChart3 className="h-4 w-4 mr-2" />
                  Dashboard
                </TabsTrigger>
                <TabsTrigger value="payrolls" className="flex items-center">
                  <FileText className="h-4 w-4 mr-2" />
                  Payrolls
                </TabsTrigger>
                <TabsTrigger value="analytics" className="flex items-center">
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Analytics
                </TabsTrigger>
                <TabsTrigger value="reports" className="flex items-center">
                  <DollarSign className="h-4 w-4 mr-2" />
                  Reports
                </TabsTrigger>
              </TabsList>

              <TabsContent value="dashboard" className="mt-6">
                <PayrollDashboard />
              </TabsContent>

              <TabsContent value="payrolls" className="mt-6">
                <PayrollList />
              </TabsContent>

              <TabsContent value="analytics" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Payroll Analytics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8 text-gray-500">
                      Analytics features coming soon...
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="reports" className="mt-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Payroll Reports</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8 text-gray-500">
                      Report generation features coming soon...
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}

          {currentView !== 'list' && renderContent()}
        </div>
      </div>
    </div>
  );
};

export default PayrollPage;
