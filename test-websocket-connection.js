// Simple WebSocket connection test
const { io } = require('socket.io-client');

console.log('🧪 Testing WebSocket Connection to Backend Server');
console.log('===============================================');

async function testConnection() {
  try {
    console.log('📡 Connecting to WebSocket server at http://localhost:5000...');
    
    const socket = io('http://localhost:5000', {
      transports: ['websocket', 'polling'],
      timeout: 5000
    });

    socket.on('connect', () => {
      console.log('✅ Successfully connected to WebSocket server!');
      console.log('📝 Socket ID:', socket.id);
      
      // Test ping/pong
      console.log('🏓 Testing ping/pong...');
      socket.emit('ping', (response) => {
        console.log('📡 Ping response:', response);
        
        // Test room joining
        console.log('🏠 Testing room joining...');
        socket.emit('join-rooms', {
          role: 'admin',
          userId: 'test-user'
        });
        
        // Disconnect after tests
        setTimeout(() => {
          socket.disconnect();
          console.log('🔌 Disconnected from WebSocket server');
          console.log('✅ All tests completed successfully!');
          process.exit(0);
        }, 1000);
      });
    });

    socket.on('connect_error', (error) => {
      console.error('❌ Failed to connect to WebSocket server:', error.message);
      console.log('\n🔧 Troubleshooting:');
      console.log('1. Make sure the backend server is running: npm run dev');
      console.log('2. Check that port 5000 is not blocked by firewall');
      console.log('3. Verify Socket.IO is properly configured in server.js');
      process.exit(1);
    });

    socket.on('disconnect', (reason) => {
      console.log('❌ Disconnected from WebSocket server:', reason);
    });

    // Timeout after 10 seconds
    setTimeout(() => {
      console.error('❌ Connection test timed out');
      socket.disconnect();
      process.exit(1);
    }, 10000);

  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Test backend health first
async function testBackendHealth() {
  try {
    console.log('🏥 Testing backend health endpoint...');
    const response = await fetch('http://localhost:5000/api/health');
    
    if (response.ok) {
      const health = await response.json();
      console.log('✅ Backend server is healthy:', health);
      testConnection();
    } else {
      console.error('❌ Backend server returned error:', response.status);
      process.exit(1);
    }
  } catch (error) {
    console.error('❌ Cannot reach backend server:', error.message);
    console.log('\n🔧 Make sure the backend server is running:');
    console.log('cd backend && npm run dev');
    process.exit(1);
  }
}

testBackendHealth();
