// Complete debugging test for pending approvals issue
console.log('🔍 COMPREHENSIVE PENDING APPROVALS DEBUG TEST\n');

// Test 1: Check if frontend servers are running
console.log('📋 Test 1: Checking server status');
const checkServers = async () => {
  try {
    // Check backend
    const backendResponse = await fetch('http://localhost:5000/api/health');
    console.log('✅ Backend server: Running');
  } catch (error) {
    console.log('❌ Backend server: Not running');
  }
  
  try {
    // Check frontend
    const frontendResponse = await fetch('http://localhost:3000');
    console.log('✅ Frontend server: Running');
  } catch (error) {
    console.log('❌ Frontend server: Not running');
  }
};

// Test 2: Check user login state
console.log('\n📋 Test 2: Checking user login state');
const checkUserState = () => {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  console.log('👤 User data:', user);
  console.log('🔑 User role:', user.role);
  console.log('✅ Can approve:', user.role === 'admin' || user.role === 'hr' || user.role === 'manager');
  
  if (!user.role) {
    console.log('❌ ISSUE: User not logged in or role not set');
  } else if (user.role === 'admin') {
    console.log('✅ User is admin - should see Pending Approvals tab');
  } else if (user.role === 'hr') {
    console.log('✅ User is HR - should see Pending Approvals tab');
  } else if (user.role === 'manager') {
    console.log('✅ User is manager - should see Pending Approvals tab');
  } else {
    console.log('❌ ISSUE: Unknown user role:', user.role);
  }
};

// Test 3: Check API connectivity
console.log('\n📋 Test 3: Checking API connectivity');
const checkAPI = async () => {
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    if (!user.token) {
      console.log('❌ No user token found');
      return;
    }
    
    const response = await fetch('http://localhost:5000/api/leave/pending-approval', {
      headers: {
        'Authorization': `Bearer ${user.token}`,
        'Content-Type': 'application/json'
      }
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('✅ API call successful');
      console.log(`📊 Found ${data.leaves.length} pending requests`);
      
      if (data.leaves.length > 0) {
        console.log('📋 Pending requests:');
        data.leaves.forEach((leave, index) => {
          console.log(`   ${index + 1}. ${leave.employee?.profile?.firstName} ${leave.employee?.profile?.lastName} - ${leave.type}`);
        });
      }
    } else {
      console.log('❌ API call failed:', response.status, response.statusText);
    }
  } catch (error) {
    console.log('❌ API error:', error.message);
  }
};

// Test 4: Check navigation flow
console.log('\n📋 Test 4: Checking navigation flow');
const checkNavigation = () => {
  const url = window.location.href;
  const params = new URLSearchParams(window.location.search);
  const view = params.get('view');
  
  console.log('🌐 Current URL:', url);
  console.log('🔍 View parameter:', view);
  
  if (view === 'pending-approvals') {
    console.log('✅ Correct URL parameter for pending approvals');
  } else {
    console.log('⚠️  Not on pending approvals URL');
    console.log('💡 Navigate to: /leave?view=pending-approvals');
  }
};

// Run all tests
const runAllTests = async () => {
  await checkServers();
  checkUserState();
  await checkAPI();
  checkNavigation();
  
  console.log('\n🎯 TROUBLESHOOTING STEPS:');
  console.log('1. Make sure both servers are running');
  console.log('2. Login as admin/HR/manager user');
  console.log('3. Navigate to /leave?view=pending-approvals');
  console.log('4. Check browser console for debug messages');
  console.log('5. Look for "Pending Approvals" tab in navigation');
  console.log('6. If tab is visible, click it');
  console.log('7. Check if ApprovalDashboard component renders');
  console.log('8. Look for pending requests in the component');
  
  console.log('\n🔧 COMMON FIXES:');
  console.log('- Clear browser cache and reload');
  console.log('- Check browser console for JavaScript errors');
  console.log('- Verify user is logged in with correct role');
  console.log('- Ensure URL parameter is correct');
  console.log('- Check network tab for failed API calls');
};

// Instructions for manual testing
console.log('🧪 MANUAL TESTING INSTRUCTIONS:');
console.log('Copy and paste this entire script into browser console on the Leave page');
console.log('Then run: runAllTests()');

// Make function available globally
window.runAllTests = runAllTests;
window.checkUserState = checkUserState;
window.checkAPI = checkAPI;
window.checkNavigation = checkNavigation;

console.log('\n✅ Debug functions loaded. Run runAllTests() to start debugging.');
