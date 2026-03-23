# Absent Management & Auto Clock-Out - Quick Start Guide

## 🚀 Getting Started

This guide helps you quickly test and use the new absent management and auto clock-out features.

## 📋 Prerequisites

1. **Backend Server Running**: Make sure the backend server is started
2. **Frontend Running**: Make sure the frontend application is running
3. **Admin Access**: You need admin credentials to test all features

## 🛠️ Step 1: Start the System

### Backend
```bash
cd backend
npm start
```
You should see: `⏰ Attendance scheduler initialized`

### Frontend
```bash
cd frontend  
npm start
```

## 🔧 Step 2: Test the Scheduler Status

1. **Login as Admin**
2. Navigate to **Attendance > Absent Management**
3. Look for the **"Scheduler Status"** section
4. You should see:
   - Absent Detection job status
   - Auto Clock-Out job status
   - Last run times

## 🧪 Step 3: Test Manual Triggers (Admin Only)

### Manual Absent Detection
1. In the Absent Management tab
2. Click **"Run Absent Detection"** button
3. Wait for the success message
4. Check the console for process logs

### Manual Auto Clock-Out  
1. Click **"Run Auto Clock-Out"** button
2. Wait for the success message
3. This simulates the 6:00 AM auto clock-out process

## 👥 Step 4: Test Attendance Override

### Create Test Absent Scenario
1. Find an employee who hasn't clocked in today
2. The system should automatically mark them as absent
3. Look for the absent record in the **"Attendance Overrides"** table

### Override to Present
1. Click **"Override to Present"** on any absent record
2. Fill in the override form:
   - **Reason**: "Employee was present but forgot to clock in"
   - **Notes**: "Manager confirmed presence at 8:00 PM"
3. Click **"Confirm Override"**
4. The status should change from `absent` → `present`

### Verify Override
1. Check the override history table
2. You should see the override with:
   - Original status: `absent`
   - New status: `present`
   - Your name as the override author
   - Timestamp and reason

## 🔄 Step 5: Test Real-time Notifications

### WebSocket Notifications
1. Open browser developer console
2. Watch for WebSocket messages when:
   - Absent detection runs
   - Auto clock-out runs  
   - Attendance is overridden

### Notification Types
- `absent-detection`: New absent employee detected
- `auto-clock-out`: Employee auto clocked out
- `attendance-override`: Status override completed

## 📊 Step 6: Test Different User Roles

### Manager Role Testing
1. Login as a Manager
2. Navigate to Absent Management
3. You should only see:
   - Your team members' attendance
   - Cannot override other teams' employees
   - Limited override history

### HR Role Testing  
1. Login as HR
2. Navigate to Absent Management
3. You should see:
   - All employees' attendance
   - Can override any employee
   - Full override history access

## 🧩 Step 7: Test Search and Filtering

### Search Functionality
1. In the override history table
2. Try searching by:
   - Employee name
   - Employee ID
   - Department

### Department Filtering
1. Use the department dropdown
2. Filter by specific departments
3. Verify results update correctly

## 🔍 Step 8: Verify Database Changes

### Check Attendance Records
1. Look at attendance records in the database
2. Verify new fields are populated:
   - `absentDetection.isAutoMarked`
   - `autoClockOut.isAutoClockedOut`  
   - `manualOverride.overriddenBy`

### Audit Trail
1. Check the `manualOverride` field
2. Verify complete audit information:
   - Who made the change
   - When it was made
   - Original and new status
   - Reason and notes

## ⚡ Step 9: Test Error Scenarios

### Invalid Override
1. Try to override without providing a reason
2. Should show validation error
3. Try to override as wrong role
4. Should show permission error

### Scheduler Errors
1. Stop the backend server
2. Scheduler status should show as "Stopped"
3. Restart server and verify recovery

## 🎯 Step 10: Performance Verification

### Response Times
1. Override operations should complete within 2 seconds
2. Scheduler status should load instantly
3. Search/filter should be responsive

### Load Testing
1. Try multiple rapid overrides
2. Verify no errors or conflicts
3. Check database consistency

## 📱 Step 11: Mobile Testing

### Responsive Design
1. Test on mobile browser
2. Verify all buttons and forms work
3. Check table responsiveness

### Touch Interface
1. Test touch interactions
2. Verify modal interactions
3. Check scrolling behavior

## ✅ Step 12: Final Verification Checklist

- [ ] Backend starts with scheduler initialized
- [ ] Frontend loads Absent Management tab
- [ ] Scheduler status displays correctly
- [ ] Manual triggers work without errors
- [ ] Attendance override functions properly
- [ ] Real-time notifications appear
- [ ] Role-based permissions work correctly
- [ ] Search and filtering function
- [ ] Database schema is updated correctly
- [ ] Error handling works as expected
- [ ] Mobile interface is responsive
- [ ] Performance is acceptable

## 🚨 Troubleshooting

### Common Issues

**Scheduler not starting**
- Check if `node-cron` is installed
- Verify server.js includes scheduler initialization
- Check console for error messages

**Override not working**
- Verify user has correct permissions
- Check API endpoint routes are registered
- Verify database connection

**Notifications not appearing**
- Check WebSocket connection
- Verify user is in correct room
- Check browser console for errors

**Database issues**
- Verify MongoDB is running
- Check connection string
- Verify schema updates applied

### Debug Commands

```bash
# Check scheduler status
curl -H "Authorization: Bearer <token>" http://localhost:5000/api/attendance/admin/scheduler-status

# Manual absent detection
curl -X POST -H "Authorization: Bearer <token>" http://localhost:5000/api/attendance/admin/process-absent

# Get override history
curl -H "Authorization: Bearer <token>" http://localhost:5000/api/attendance/admin/absent-overrides
```

## 🎉 Success!

If all steps pass, the absent management and auto clock-out system is working correctly! You now have:

✅ **Automatic absent detection** that runs every 15 minutes
✅ **Manager/HR override capability** with full audit trail  
✅ **Automatic clock-out** at 6:00 AM for forgotten clock-outs
✅ **Real-time notifications** for all attendance events
✅ **Role-based permissions** and security
✅ **Comprehensive logging** and monitoring
✅ **Mobile-responsive interface** for all users

## 📞 Need Help?

- Check the implementation documentation: `ABSENT_MANAGEMENT_IMPLEMENTATION_SUMMARY.md`
- Review the test file: `test-absent-management.js`
- Check console logs for detailed error information
- Verify all prerequisites are met before testing
