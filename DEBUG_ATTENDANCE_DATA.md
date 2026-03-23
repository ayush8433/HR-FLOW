# Debug Attendance Data Issue

## Problem Statement
Frontend attendance components (calendar and analytics) are not showing any data despite having 162 attendance records in the database, including 2 present today.

## Debugging Steps

### 1. Check Browser Console
Open browser dev tools and check for:
- Network tab: Are API calls being made?
- Console tab: Any JavaScript errors?
- Console logs from the debugging I added

### 2. Test API Endpoints Directly
Open `http://localhost:3000/debug-auth.html` in browser to:
- Check if authentication token exists
- Test API call to `/api/attendance/analytics`

### 3. Verify Backend is Running
Make sure backend is running on port 5000 (frontend proxy target)

### 4. Check Authentication
The endpoints require admin/hr role. Verify:
- User is logged in with proper role
- Token is valid and not expired
- Token is being sent in Authorization header

### 5. Expected API Responses

#### GET /api/attendance/analytics
Should return:
```javascript
{
  success: true,
  message: "Attendance analytics retrieved successfully",
  period: { start, end },
  overall: {
    totalAttendances: 67,
    presentDays: 56,
    absentDays: 0,
    lateDays: 11,
    halfDays: 0,
    totalHours: 522,
    totalOvertime: 26,
    averageHoursPerDay: 8.42,
    attendanceRate: 83.6  // calculated
  },
  departmentAnalytics: [...]
}
```

#### GET /api/attendance/monthly?year=2026&month=3
Should return:
```javascript
{
  success: true,
  message: "Monthly attendance retrieved successfully",
  period: { year: 2026, month: 3 },
  calendar: [
    {
      date: "2026-03-19",
      employee: {
        _id: "...",
        name: "ayush kumar",
        employeeId: "...",
        department: "..."
      },
      status: "present",
      clockIn: "...",
      clockOut: "...",
      totalHours: 8.5,
      // ... other fields
    }
    // ... 66 more records
  ],
  summary: {...}
}
```

### 6. Common Issues & Solutions

#### Issue: API calls returning 401/403
**Solution**: Check authentication token and user role

#### Issue: API calls returning 404
**Solution**: Verify backend is running and routes are registered

#### Issue: API calls returning empty data
**Solution**: Check date range filters and database queries

#### Issue: Frontend showing loading state forever
**Solution**: Check for JavaScript errors in console

### 7. Quick Test Commands

#### Test database directly:
```bash
cd backend
node check-database.js
```

#### Test endpoint logic:
```bash
cd backend  
node test-endpoints.js
```

### 8. Frontend Debug Logs Added

I've added console.log statements to:
- `AttendanceCalendarView.js` - logs API response and data structure
- `AttendanceAnalytics.js` - logs all 4 API responses

Check browser console for these logs to see what's actually being returned.

### 9. Next Steps

1. **Check browser console** for the debug logs
2. **Test authentication** using debug-auth.html
3. **Verify network requests** in browser dev tools
4. **Check user role** - must be admin or hr for these endpoints

The data exists in the database, so this is likely an authentication or API routing issue.
