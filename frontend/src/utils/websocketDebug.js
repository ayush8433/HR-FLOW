import websocketService from '../services/websocketService';

// WebSocket debugging utility
export const debugWebSocketConnection = async () => {
  console.log('🔍 WebSocket Debug Report');
  console.log('========================');
  
  const status = websocketService.getConnectionStatus();
  console.log('Connection Status:', status);
  
  // Test basic connectivity
  try {
    const apiConfig = require('../config/apiConfig').default;
    const healthUrl = `${apiConfig.getBaseUrl()}/health`;
    const response = await fetch(healthUrl);
    const health = await response.json();
    console.log('Backend Health:', health);
  } catch (error) {
    console.error('❌ Backend not accessible:', error.message);
    return false;
  }
  
  // Test WebSocket connection
  try {
    const isConnected = await websocketService.testConnection();
    console.log('WebSocket Test:', isConnected ? '✅ Connected' : '❌ Not connected');
  } catch (error) {
    console.error('❌ WebSocket test failed:', error);
  }
  
  // Check user data
  const token = localStorage.getItem('token');
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  console.log('Token exists:', !!token);
  console.log('User data:', userData);
  console.log('User role:', userData.role);
  
  // Check browser console for WebSocket errors
  console.log('📝 Check browser console for WebSocket connection logs');
  
  return status.connected;
};

// Manual connection test
export const testManualConnection = async () => {
  console.log('🧪 Manual WebSocket Connection Test');
  
  const token = localStorage.getItem('token');
  const userData = JSON.parse(localStorage.getItem('user') || '{}');
  
  if (!token) {
    console.error('❌ No token found in localStorage');
    return false;
  }
  
  if (!userData.role) {
    console.error('❌ No user role found');
    return false;
  }
  
  try {
    // Disconnect first
    websocketService.disconnect();
    
    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Connect again
    await websocketService.connect(token, userData);
    
    console.log('✅ Manual connection test completed');
    return true;
  } catch (error) {
    console.error('❌ Manual connection test failed:', error);
    return false;
  }
};

// Get troubleshooting steps
export const getTroubleshootingSteps = () => {
  return [
    '1. Ensure backend server is running on port 5000',
    '2. Check that you are logged in as admin, HR, or manager',
    '3. Verify token exists in localStorage',
    '4. Check browser console for WebSocket errors',
    '5. Ensure no firewall is blocking WebSocket connections',
    '6. Try refreshing the page to re-establish connection',
    '7. Check if backend shows Socket.IO connection logs'
  ];
};
