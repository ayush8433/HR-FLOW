const mongoose = require('mongoose');
const User = require('./backend/src/models/User');
const Leave = require('./backend/src/models/Leave');

// Test script to verify hierarchy filtering
async function testHierarchyFiltering() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/hrflow');

    console.log('🔍 Testing Hierarchy Filtering Logic\n');

    // 1. Find all managers
    const managers = await User.find({ role: 'manager' }).select('_id profile.firstName profile.lastName');
    console.log(`📊 Found ${managers.length} managers:`);
    managers.forEach(m => {
      console.log(`  - ${m.profile.firstName} ${m.profile.lastName} (${m._id})`);
    });

    // 2. For each manager, find their direct reports
    for (const manager of managers) {
      const directReports = await User.find({ 
        'employment.manager': manager._id,
        'status': 'active'
      }).select('_id profile.firstName profile.lastName employment.department');

      console.log(`\n👥 Manager ${manager.profile.firstName} ${manager.profile.lastName} has ${directReports.length} direct reports:`);
      directReports.forEach(dr => {
        console.log(`  - ${dr.profile.firstName} ${dr.profile.lastName} (${dr.employment.department})`);
      });

      // 3. Find pending leave requests for this manager's direct reports
      if (directReports.length > 0) {
        const pendingLeaves = await Leave.find({
          status: 'pending',
          currentApprovalStage: 'manager',
          employee: { $in: directReports.map(dr => dr._id) }
        })
        .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
        .sort({ createdAt: -1 });

        console.log(`  📝 Pending leave requests for manager's approval: ${pendingLeaves.length}`);
        pendingLeaves.forEach(leave => {
          console.log(`    - ${leave.employee.profile.firstName} ${leave.employee.profile.lastName}: ${leave.type} leave (${leave.days.requested} days)`);
        });
      }
    }

    // 4. Test admin/HR view (all pending requests)
    const allPendingLeaves = await Leave.find({ status: 'pending' })
      .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
      .populate('employee.employment.manager', 'profile.firstName profile.lastName')
      .sort({ createdAt: -1 });

    console.log(`\n🌐 All pending leave requests (Admin/HR view): ${allPendingLeaves.length}`);
    allPendingLeaves.forEach(leave => {
      const managerName = leave.employee?.employment?.manager 
        ? `${leave.employee.employment.manager.profile.firstName} ${leave.employee.employment.manager.profile.lastName}`
        : 'Unassigned';
      console.log(`  - ${leave.employee.profile.firstName} ${leave.employee.profile.lastName} -> Manager: ${managerName} (${leave.currentApprovalStage})`);
    });

    // 5. Test HR stage filtering
    const hrStageLeaves = await Leave.find({
      status: 'pending',
      currentApprovalStage: 'hr',
      'managerApproval.status': 'approved'
    })
    .populate('employee', 'profile.firstName profile.lastName employment.employeeId')
    .populate('managerApproval.approver', 'profile.firstName profile.lastName')
    .sort({ createdAt: -1 });

    console.log(`\n✅ HR stage pending requests: ${hrStageLeaves.length}`);
    hrStageLeaves.forEach(leave => {
      console.log(`  - ${leave.employee.profile.firstName} ${leave.employee.profile.lastName} (Approved by: ${leave.managerApproval.approver?.profile.firstName} ${leave.managerApproval.approver?.profile.lastName})`);
    });

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from database');
  }
}

// Run the test
testHierarchyFiltering();
