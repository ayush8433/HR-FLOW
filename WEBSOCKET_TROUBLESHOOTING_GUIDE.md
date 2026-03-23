# WebSocket Connection Troubleshooting Guide

## Issue: Real-time updates disconnected

### 🔍 Quick Diagnosis
The WebSocket connection is showing as disconnected because the backend server is not running or not accessible.

### 🛠️ Step-by-Step Solution

#### 1. Start the Backend Server
```bash
cd backend
npm run dev
```

You should see output similar to:
```
🚀 Server is running on port 5000
📝 Environment: development
🔗 Health check: http://localhost:5000/api/health
🔌 Socket.IO enabled for real-time updates
```

#### 2. Verify Backend is Running
Open your browser and navigate to: `http://localhost:5000/api/health`

You should see:
```json
{
  "status": "OK",
  "message": "HRFlow API is running",
  "timestamp": "2026-03-20T..."
}
```

#### 3. Start the Frontend
```bash
cd frontend
npm start
```

#### 4. Test the Connection
1. Login as admin, HR, or manager
2. Go to Attendance Management page
3. Click the "Debug" button in the top right
4. Check the connection status in the debug panel

#### 5. Check Browser Console
Open browser developer tools (F12) and look for WebSocket logs:
- ✅ "Attempting to connect to WebSocket server at: http://localhost:5000"
- ✅ "Connected to WebSocket server: [socket-id]"
- ✅ "Joined WebSocket rooms for role: [your-role]"

### 🔧 Common Issues and Solutions

#### Issue 1: Backend not running
**Symptoms**: "Real-time updates disconnected"
**Solution**: Start the backend server with `npm run dev` in the backend folder

#### Issue 2: Port blocked
**Symptoms**: Connection timeout errors
**Solution**: 
- Check if port 5000 is blocked by firewall
- Try a different port by setting `PORT=5001 npm run dev`

#### Issue 3: Invalid user role
**Symptoms**: WebSocket not initialized
**Solution**: Ensure you're logged in as admin, HR, or manager

#### Issue 4: Token expired
**Symptoms**: Authentication errors
**Solution**: Logout and login again to get a fresh token

### 🧪 Testing Commands

#### Test Backend Health
```bash
curl http://localhost:5000/api/health
```

#### Test WebSocket Connection
```bash
cd HRFLOW
node test-websocket-connection.js
```

### 📊 Expected Behavior

When everything is working correctly:
1. **Connection Status**: Green dot with "Real-time updates active"
2. **Socket ID**: Shows partial socket ID (e.g., "ID: abc12345...")
3. **Real-time Updates**: When employees clock in/out, dashboard updates automatically
4. **Console Logs**: Shows successful WebSocket connection and room joining

### 🔄 Automatic Reconnection

The WebSocket service will automatically try to reconnect if the connection is lost:
- Up to 5 reconnection attempts
- Exponential backoff delay
- Visual indicator showing reconnection status

### 📱 Debug Features

The attendance dashboard now includes:
- **Debug Button**: Runs connection diagnostics
- **Reconnect Button**: Manual reconnection when disconnected
- **Debug Panel**: Shows detailed connection information and troubleshooting steps

### 🎯 Final Verification

To verify everything is working:
1. ✅ Backend server running on port 5000
2. ✅ Frontend can access backend health endpoint
3. ✅ WebSocket connection established
4. ✅ User joined appropriate role-based room
5. ✅ Real-time updates working when employees clock in/out

### 🆘 If Still Not Working

1. **Check backend logs** for Socket.IO connection messages
2. **Verify CORS settings** in server.js allow your frontend URL
3. **Clear browser cache** and cookies
4. **Restart both servers** (backend and frontend)
5. **Check network tab** in browser dev tools for WebSocket connection errors

### 📞 Support

If you continue to experience issues:
1. Check the browser console for specific error messages
2. Use the Debug button to get detailed connection information
3. Verify the backend server logs show WebSocket connection attempts
4. Ensure you're logged in with the correct user role (admin/HR/manager)

---

**Note**: The WebSocket connection is only established for admin, HR, and manager roles. Regular employees do not need real-time updates.
