import React, { useState, useEffect } from 'react';
import { leaveAPI } from '../../services/leaveAPI';

const LeaveStatusTracker = ({ leaveId, compact = false }) => {
  const [leave, setLeave] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [showHierarchy, setShowHierarchy] = useState(false);

  useEffect(() => {
    if (leaveId) {
      fetchLeaveDetails();
    }
  }, [leaveId]);

  const fetchLeaveDetails = async () => {
    setLoading(true);
    try {
      const response = await leaveAPI.getApprovalHistory(leaveId);
      setLeave(response.leave);
    } catch (error) {
      console.error('Error fetching leave details:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStageStatus = (stage) => {
    if (!leave) return 'pending';
    
    const approval = leave[`${stage}Approval`];
    return approval?.status || 'pending';
  };

  const getStageIcon = (stage) => {
    const status = getStageStatus(stage);
    
    if (status === 'approved') {
      return (
        <div className="relative">
          <div className="w-10 h-10 bg-green-500 rounded-full flex items-center justify-center ring-4 ring-green-100">
            <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </div>
          <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-400 rounded-full animate-ping"></div>
        </div>
      );
    }
    
    if (status === 'rejected') {
      return (
        <div className="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center ring-4 ring-red-100">
          <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        </div>
      );
    }
    
    // Enhanced pending state with animation
    return (
      <div className="relative">
        <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center ring-4 ring-gray-100">
          <div className="w-4 h-4 bg-white rounded-full"></div>
        </div>
        {stage === leave?.currentApprovalStage && (
          <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-yellow-400 rounded-full animate-pulse"></div>
        )}
      </div>
    );
  };

  const getStageColor = (stage) => {
    const status = getStageStatus(stage);
    
    if (status === 'approved') return 'text-green-600';
    if (status === 'rejected') return 'text-red-600';
    return 'text-gray-500';
  };

  const getConnectorColor = (fromStage, toStage) => {
    const fromStatus = getStageStatus(fromStage);
    
    if (fromStatus === 'approved') return 'bg-gradient-to-r from-green-400 to-green-500';
    if (fromStatus === 'rejected') return 'bg-gradient-to-r from-red-400 to-red-500';
    return 'bg-gradient-to-r from-gray-300 to-gray-400';
  };

  const getHierarchyInfo = () => {
    if (!leave || !leave.employee) return null;
    
    const employee = leave.employee;
    const manager = employee.employment?.manager;
    const isManagerRequest = employee.role === 'manager';
    
    return {
      employeeName: `${employee.profile?.firstName} ${employee.profile?.lastName}`,
      employeePosition: employee.employment?.position,
      employeeDepartment: employee.employment?.department,
      managerName: manager?.profile ? `${manager.profile.firstName} ${manager.profile.lastName}` : null,
      managerPosition: manager?.employment?.position,
      isManagerRequest,
      workflowPath: isManagerRequest ? 'Manager → Admin/HR' : 'Employee → Manager → HR'
    };
  };

  const stages = [
    { 
      key: 'manager', 
      label: 'Manager Approval', 
      description: 'Direct manager reviews and approves',
      icon: '👔',
      estimatedTime: '1-2 business days'
    },
    { 
      key: 'hr', 
      label: 'HR Approval', 
      description: 'HR department final review',
      icon: '👥',
      estimatedTime: '1 business day'
    }
  ];

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="h-4 bg-gray-200 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!leave) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <p className="text-gray-500">Leave request not found</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="bg-white rounded-lg shadow p-4">
        <h4 className="font-medium text-gray-900 mb-3">Approval Status</h4>
        <div className="flex items-center space-x-4">
          {stages.map((stage, index) => (
            <React.Fragment key={stage.key}>
              <div className="flex flex-col items-center">
                {getStageIcon(stage.key)}
                <span className={`text-xs mt-1 ${getStageColor(stage.key)}`}>
                  {stage.label}
                </span>
              </div>
              {index < stages.length - 1 && (
                <div className={`w-12 h-0.5 ${getConnectorColor(stage.key, stages[index + 1].key)}`} />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Approval Status</h3>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            {showHistory ? 'Hide History' : 'Show History'}
          </button>
        </div>
      </div>

      <div className="p-6">
        {/* Enhanced Current Status Badge */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <span className={`inline-flex px-4 py-2 text-lg font-bold rounded-full ${
                leave.status === 'approved' ? 'bg-green-100 text-green-800 ring-2 ring-green-200' :
                leave.status === 'rejected' ? 'bg-red-100 text-red-800 ring-2 ring-red-200' :
                leave.status === 'cancelled' ? 'bg-gray-100 text-gray-800 ring-2 ring-gray-200' :
                'bg-yellow-100 text-yellow-800 ring-2 ring-yellow-200'
              }`}>
                {leave.status.charAt(0).toUpperCase() + leave.status.slice(1)}
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-gray-700">
                  Current Stage: {leave.currentApprovalStage.charAt(0).toUpperCase() + leave.currentApprovalStage.slice(1)}
                </span>
                {leave.currentApprovalStage === 'pending' && (
                  <span className="text-xs text-gray-500">Awaiting initial review</span>
                )}
              </div>
            </div>
            
            <div className="flex space-x-2">
              <button
                onClick={() => setShowHierarchy(!showHierarchy)}
                className="text-sm bg-purple-100 text-purple-700 px-3 py-1 rounded-full hover:bg-purple-200"
              >
                {showHierarchy ? 'Hide' : 'Show'} Hierarchy
              </button>
              <button
                onClick={() => setShowHistory(!showHistory)}
                className="text-sm text-blue-600 hover:text-blue-800"
              >
                {showHistory ? 'Hide History' : 'Show History'}
              </button>
            </div>
          </div>
        </div>

        {/* Enhanced Hierarchy Visualization */}
        {showHierarchy && getHierarchyInfo() && (
          <div className="mb-6 p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-xl border border-purple-200">
            <h4 className="font-semibold text-purple-900 mb-3 flex items-center">
              <span className="mr-2">🏢</span> Approval Hierarchy & Workflow
            </h4>
            
            <div className="flex items-center space-x-4 mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                  E
                </div>
                <div className="text-sm">
                  <div className="font-medium text-gray-900">{getHierarchyInfo().employeeName}</div>
                  <div className="text-gray-600">{getHierarchyInfo().employeePosition}</div>
                </div>
              </div>
              
              <div className="flex-1 flex items-center">
                <div className="h-0.5 bg-gradient-to-r from-blue-300 to-purple-300 flex-1"></div>
                <div className="mx-2 text-purple-600 font-medium">→</div>
                <div className="h-0.5 bg-gradient-to-r from-purple-300 to-green-300 flex-1"></div>
              </div>
              
              {getHierarchyInfo().managerName ? (
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-purple-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                    M
                  </div>
                  <div className="text-sm">
                    <div className="font-medium text-gray-900">{getHierarchyInfo().managerName}</div>
                    <div className="text-gray-600">{getHierarchyInfo().managerPosition}</div>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-gray-500 italic">No manager assigned</div>
              )}
              
              <div className="flex-1 flex items-center">
                <div className="h-0.5 bg-gradient-to-r from-green-300 to-green-400 flex-1"></div>
                <div className="mx-2 text-green-600 font-medium">→</div>
                <div className="h-0.5 bg-gradient-to-r from-green-400 to-green-500 flex-1"></div>
              </div>
              
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-green-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                  HR
                </div>
                <div className="text-sm">
                  <div className="font-medium text-gray-900">HR Department</div>
                  <div className="text-gray-600">Final Approval</div>
                </div>
              </div>
            </div>
            
            <div className="text-xs text-gray-600 bg-white bg-opacity-60 rounded p-2">
              <strong>Workflow Path:</strong> {getHierarchyInfo().workflowPath}
              {getHierarchyInfo().isManagerRequest && (
                <span className="ml-2 text-purple-600 font-medium">(Manager Request)</span>
              )}
            </div>
          </div>
        )}

        {/* Enhanced Approval Workflow */}
        <div className="space-y-8">
          {stages.map((stage, index) => {
            const status = getStageStatus(stage.key);
            const approval = leave[`${stage}Approval`];
            const isActive = stage.key === leave.currentApprovalStage;
            
            return (
              <div key={stage.key} className={`relative ${isActive ? 'bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl p-4 border-2 border-blue-200' : ''}`}>
                {isActive && (
                  <div className="absolute -top-2 -right-2">
                    <span className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full font-medium animate-pulse">
                      CURRENT STAGE
                    </span>
                  </div>
                )}
                
                <div className="flex items-start space-x-6">
                  <div className="flex flex-col items-center">
                    {getStageIcon(stage.key)}
                    {index < stages.length - 1 && (
                      <div className={`w-1 h-20 mt-4 ${getConnectorColor(stage.key, stages[index + 1].key)} rounded-full`}></div>
                    )}
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-2xl">{stage.icon}</span>
                          <h4 className={`text-lg font-bold ${getStageColor(stage.key)}`}>
                            {stage.label}
                          </h4>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{stage.description}</p>
                        <p className="text-xs text-gray-500 mt-1">⏱️ {stage.estimatedTime}</p>
                      </div>
                      <div className="text-right">
                        <span className={`inline-flex px-3 py-1 text-sm font-bold rounded-full ${
                          status === 'approved' ? 'bg-green-100 text-green-800' :
                          status === 'rejected' ? 'bg-red-100 text-red-800' :
                          isActive ? 'bg-blue-100 text-blue-800 animate-pulse' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </span>
                        {isActive && (
                          <div className="text-xs text-blue-600 mt-1 font-medium">In Progress</div>
                        )}
                      </div>
                    </div>
                    
                    {approval && (approval.status === 'approved' || approval.status === 'rejected') && (
                      <div className="mt-4 bg-white rounded-lg p-4 border border-gray-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-3">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${
                              approval.status === 'approved' ? 'bg-green-500' : 'bg-red-500'
                            }`}>
                              {approval.approver?.profile?.firstName?.charAt(0)}{approval.approver?.profile?.lastName?.charAt(0)}
                            </div>
                            <div>
                              <div className="font-medium text-gray-900">
                                {approval.approver?.profile?.firstName} {approval.approver?.profile?.lastName}
                              </div>
                              <div className="text-sm text-gray-500">
                                {approval.status === 'approved' ? 'Approved' : 'Rejected'} • {formatDate(approval.date)}
                              </div>
                            </div>
                          </div>
                        </div>
                        {approval.notes && (
                          <div className="mt-3 p-3 bg-gray-50 rounded border-l-4 border-blue-400">
                            <div className="text-xs font-medium text-gray-700 mb-1">Notes:</div>
                            <p className="text-sm text-gray-600">{approval.notes}</p>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {isActive && status === 'pending' && (
                      <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                        <div className="flex items-center space-x-2 text-yellow-800">
                          <svg className="w-5 h-5 animate-spin" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                          </svg>
                          <span className="text-sm font-medium">Awaiting review...</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Approval History */}
        {showHistory && leave.approvalHistory && leave.approvalHistory.length > 0 && (
          <div className="mt-8 border-t border-gray-200 pt-6">
            <h4 className="font-medium text-gray-900 mb-4">Complete Approval History</h4>
            <div className="space-y-3">
              {leave.approvalHistory.map((history, index) => (
                <div key={index} className="flex items-start space-x-3 bg-gray-50 rounded-lg p-3">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                    history.action === 'approved' ? 'bg-green-100 text-green-800' :
                    history.action === 'rejected' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }`}>
                    {history.action === 'approved' ? '✓' : history.action === 'rejected' ? '✗' : '○'}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <div className="text-sm">
                        <span className="font-medium text-gray-900">
                          {history.stage.charAt(0).toUpperCase() + history.stage.slice(1)} {history.action}
                        </span>
                        <span className="text-gray-500 ml-2">
                          by {history.approver?.profile?.firstName} {history.approver?.profile?.lastName}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {formatDate(history.date)}
                      </span>
                    </div>
                    {history.notes && (
                      <p className="text-sm text-gray-600 mt-1">{history.notes}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Leave Summary */}
        <div className="mt-8 bg-blue-50 rounded-lg p-4">
          <h4 className="font-medium text-blue-900 mb-2">Leave Summary</h4>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-blue-700">Type:</span>
              <span className="ml-2 font-medium text-blue-900">
                {leave.type.charAt(0).toUpperCase() + leave.type.slice(1)} Leave
              </span>
            </div>
            <div>
              <span className="text-blue-700">Duration:</span>
              <span className="ml-2 font-medium text-blue-900">
                {leave.days?.requested || 0} days
              </span>
            </div>
            <div>
              <span className="text-blue-700">Start Date:</span>
              <span className="ml-2 font-medium text-blue-900">
                {new Date(leave.startDate).toLocaleDateString()}
              </span>
            </div>
            <div>
              <span className="text-blue-700">End Date:</span>
              <span className="ml-2 font-medium text-blue-900">
                {new Date(leave.endDate).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LeaveStatusTracker;
