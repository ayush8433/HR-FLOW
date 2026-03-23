import React, { useState, useEffect, createContext, useContext } from 'react';

// Notification Context
const NotificationContext = createContext();

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);

  const addNotification = (message, type = 'info', options = {}) => {
    const id = Date.now() + Math.random();
    const notification = {
      id,
      message,
      type,
      timestamp: new Date(),
      autoClose: options.autoClose !== false,
      duration: options.duration || 5000,
      persistent: options.persistent || false,
      actions: options.actions || [],
      ...options
    };

    setNotifications(prev => [...prev, notification]);

    // Auto-close notification
    if (notification.autoClose) {
      setTimeout(() => {
        removeNotification(id);
      }, notification.duration);
    }

    return id;
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  // Specific notification helpers
  const showSuccess = (message, options) => addNotification(message, 'success', options);
  const showError = (message, options) => addNotification(message, 'error', options);
  const showWarning = (message, options) => addNotification(message, 'warning', options);
  const showInfo = (message, options) => addNotification(message, 'info', options);

  // Leave-specific notifications
  const showLeaveNotification = (action, leaveDetails, options = {}) => {
    const messages = {
      created: `Leave request submitted for ${leaveDetails.type} leave`,
      approved: `Leave request approved by ${leaveDetails.approver}`,
      rejected: `Leave request rejected: ${leaveDetails.reason}`,
      cancelled: 'Leave request cancelled',
      updated: 'Leave request updated successfully'
    };

    const types = {
      created: 'info',
      approved: 'success',
      rejected: 'error',
      cancelled: 'warning',
      updated: 'info'
    };

    return addNotification(messages[action] || `Leave ${action}`, types[action] || 'info', options);
  };

  const value = {
    notifications,
    addNotification,
    removeNotification,
    clearNotifications,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showLeaveNotification
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <NotificationContainer notifications={notifications} onRemove={removeNotification} />
    </NotificationContext.Provider>
  );
};

// Notification Container Component
const NotificationContainer = ({ notifications, onRemove }) => {
  return (
    <div className="fixed top-4 right-4 z-50 space-y-2 max-w-sm">
      {notifications.map((notification) => (
        <NotificationItem
          key={notification.id}
          notification={notification}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
};

// Individual Notification Item
const NotificationItem = ({ notification, onRemove }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  useEffect(() => {
    // Enter animation
    setIsVisible(true);
  }, []);

  const handleRemove = () => {
    setIsLeaving(true);
    setTimeout(() => {
      onRemove(notification.id);
    }, 300);
  };

  const getNotificationStyles = () => {
    const baseStyles = 'p-4 rounded-lg shadow-lg border transition-all duration-300 transform';
    
    const typeStyles = {
      success: 'bg-green-50 border-green-200 text-green-800',
      error: 'bg-red-50 border-red-200 text-red-800',
      warning: 'bg-yellow-50 border-yellow-200 text-yellow-800',
      info: 'bg-blue-50 border-blue-200 text-blue-800'
    };

    const animationStyles = isVisible && !isLeaving ? 'translate-x-0 opacity-100' : 
                          !isVisible && !isLeaving ? 'translate-x-full opacity-0' : 
                          'translate-x-full opacity-0';

    return `${baseStyles} ${typeStyles[notification.type]} ${animationStyles}`;
  };

  const getIcon = () => {
    const icons = {
      success: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
        </svg>
      ),
      error: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
        </svg>
      ),
      warning: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
        </svg>
      ),
      info: (
        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
        </svg>
      )
    };

    return icons[notification.type] || icons.info;
  };

  return (
    <div className={getNotificationStyles()}>
      <div className="flex items-start">
        <div className="flex-shrink-0">
          {getIcon()}
        </div>
        <div className="ml-3 flex-1">
          <p className="text-sm font-medium">{notification.message}</p>
          {notification.details && (
            <p className="mt-1 text-xs opacity-75">{notification.details}</p>
          )}
          {notification.actions && notification.actions.length > 0 && (
            <div className="mt-2 flex space-x-2">
              {notification.actions.map((action, index) => (
                <button
                  key={index}
                  onClick={() => {
                    action.onClick();
                    if (action.closeOnClick !== false) {
                      handleRemove();
                    }
                  }}
                  className="text-xs font-medium underline hover:no-underline"
                >
                  {action.label}
                </button>
              ))}
            </div>
          )}
          <div className="mt-1 text-xs opacity-60">
            {notification.timestamp.toLocaleTimeString()}
          </div>
        </div>
        {!notification.persistent && (
          <div className="ml-4 flex-shrink-0">
            <button
              onClick={handleRemove}
              className="inline-flex text-gray-400 hover:text-gray-600 focus:outline-none focus:text-gray-600 transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// Hook for leave-specific notifications
export const useLeaveNotifications = () => {
  const { showLeaveNotification, addNotification } = useNotifications();

  const notifyLeaveCreated = (leaveDetails) => {
    return showLeaveNotification('created', leaveDetails, {
      details: `Submitted on ${new Date().toLocaleDateString()}`,
      actions: [
        {
          label: 'View Status',
          onClick: () => console.log('Navigate to leave status'),
          closeOnClick: true
        }
      ]
    });
  };

  const notifyLeaveApproved = (leaveDetails) => {
    return showLeaveNotification('approved', leaveDetails, {
      details: `Approved by ${leaveDetails.approver} on ${new Date().toLocaleDateString()}`,
      autoClose: false,
      actions: [
        {
          label: 'View Details',
          onClick: () => console.log('Navigate to leave details'),
          closeOnClick: true
        }
      ]
    });
  };

  const notifyLeaveRejected = (leaveDetails) => {
    return showLeaveNotification('rejected', leaveDetails, {
      details: `Reason: ${leaveDetails.reason}`,
      autoClose: false,
      persistent: true,
      actions: [
        {
          label: 'View Details',
          onClick: () => console.log('Navigate to leave details'),
          closeOnClick: true
        },
        {
          label: 'Submit New Request',
          onClick: () => console.log('Navigate to new leave form'),
          closeOnClick: true
        }
      ]
    });
  };

  const notifyLeaveCancelled = (leaveDetails) => {
    return showLeaveNotification('cancelled', leaveDetails, {
      details: `Cancelled on ${new Date().toLocaleDateString()}`,
      actions: [
        {
          label: 'Submit New Request',
          onClick: () => console.log('Navigate to new leave form'),
          closeOnClick: true
        }
      ]
    });
  };

  const notifyWorkflowUpdate = (stage, action, approver) => {
    const messages = {
      'manager-approved': 'Your leave request has been approved by your manager',
      'manager-rejected': 'Your leave request has been rejected by your manager',
      'hr-approved': 'Your leave request has been fully approved by HR',
      'hr-rejected': 'Your leave request has been rejected by HR'
    };

    const types = {
      'manager-approved': 'success',
      'manager-rejected': 'error',
      'hr-approved': 'success',
      'hr-rejected': 'error'
    };

    return addNotification(messages[`${stage}-${action}`] || `Leave ${action} at ${stage} stage`, types[`${stage}-${action}`] || 'info', {
      details: `Processed by ${approver}`,
      autoClose: false
    });
  };

  return {
    notifyLeaveCreated,
    notifyLeaveApproved,
    notifyLeaveRejected,
    notifyLeaveCancelled,
    notifyWorkflowUpdate
  };
};

export default NotificationProvider;
