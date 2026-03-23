// Debug script to check what's happening in Leave.js component
console.log('🔍 LEAVE PAGE DEBUG SCRIPT');
console.log('This script helps debug why Pending Approvals tab might not be showing');

// Check if user is properly loaded from localStorage
const userFromStorage = JSON.parse(localStorage.getItem('user') || '{}');
console.log('👤 User from localStorage:', {
  user: userFromStorage,
  role: userFromStorage.role,
  hasRole: !!userFromStorage.role,
  isAdmin: userFromStorage.role === 'admin',
  isHR: userFromStorage.role === 'hr',
  isManager: userFromStorage.role === 'manager',
  canApprove: userFromStorage.role === 'admin' || userFromStorage.role === 'hr' || userFromStorage.role === 'manager'
});

// Simulate the canApprove function logic
const canApprove = () => {
  const result = userFromStorage.role === 'manager' || userFromStorage.role === 'hr' || userFromStorage.role === 'admin';
  console.log('🔍 canApprove() result:', {
    userRole: userFromStorage.role,
    result,
    shouldShowTab: result
  });
  return result;
};

// Test the function
const shouldShowPendingApprovalsTab = canApprove();
console.log('📋 Should show "Pending Approvals" tab:', shouldShowPendingApprovalsTab);

// Check URL parameters
const urlParams = new URLSearchParams(window.location.search);
const viewParam = urlParams.get('view');
console.log('🌐 URL parameters:', {
  view: viewParam,
  fullUrl: window.location.href,
  shouldNavigateToApprovals: viewParam === 'pending-approvals'
});

// Instructions for manual testing
console.log('\n🧪 MANUAL TESTING INSTRUCTIONS:');
console.log('1. Open browser console (F12)');
console.log('2. Navigate to /leave?view=pending-approvals');
console.log('3. Check console for these debug messages');
console.log('4. Look for "Pending Approvals" tab in navigation');
console.log('5. If tab is visible, click it');
console.log('6. Check if ApprovalDashboard component renders');

// Common issues to check
console.log('\n⚠️  COMMON ISSUES TO CHECK:');
console.log('1. User not logged in properly');
console.log('2. User role not set correctly in localStorage');
console.log('3. Component not re-rendering after user data loads');
console.log('4. CSS hiding the tab');
console.log('5. JavaScript errors preventing component from rendering');

console.log('\n🎯 EXPECTED BEHAVIOR:');
console.log('- User role: admin');
console.log('- canApprove() should return: true');
console.log('- "Pending Approvals" tab should be visible');
console.log('- Clicking tab should show ApprovalDashboard component');
