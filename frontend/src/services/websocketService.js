import { io } from 'socket.io-client';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
    this.connectionPromise = null;
  }

  async connect(token, userData) {
    // If already connected, return existing promise
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    // If already connected, don't reconnect
    if (this.socket && this.isConnected) {
      console.log('WebSocket already connected');
      return Promise.resolve();
    }

    this.connectionPromise = new Promise((resolve, reject) => {
      const serverUrl = process.env.REACT_APP_WS_URL || (process.env.NODE_ENV === 'production' ? window.location.origin : 'http://localhost:5000');
      console.log('Attempting to connect to WebSocket server at:', serverUrl);
      
      this.socket = io(serverUrl, {
        auth: {
          token: token
        },
        transports: ['websocket', 'polling'],
        timeout: 5000,
        forceNew: true
      });

      this.setupEventListeners(userData, resolve, reject);
    });

    return this.connectionPromise;
  }

  setupEventListeners(userData, resolve, reject) {
    const timeout = setTimeout(() => {
      console.error('WebSocket connection timeout');
      this.isConnected = false;
      this.connectionPromise = null;
      reject(new Error('Connection timeout'));
    }, 10000);

    this.socket.on('connect', () => {
      clearTimeout(timeout);
      console.log('✅ Connected to WebSocket server:', this.socket.id);
      this.isConnected = true;
      this.reconnectAttempts = 0;
      this.connectionPromise = null;
      
      // Join role-based rooms
      if (userData) {
        this.joinRooms(userData);
      }
      
      resolve();
    });

    this.socket.on('disconnect', (reason) => {
      clearTimeout(timeout);
      console.log('❌ Disconnected from WebSocket server:', reason);
      this.isConnected = false;
      this.connectionPromise = null;
      
      // Auto-reconnect if not manually disconnected
      if (reason !== 'io client disconnect') {
        this.handleReconnect(userData);
      }
    });

    this.socket.on('connect_error', (error) => {
      clearTimeout(timeout);
      console.error('❌ WebSocket connection error:', error);
      this.isConnected = false;
      this.connectionPromise = null;
      
      // Don't reject on first error, allow reconnection attempts
      if (this.reconnectAttempts === 0) {
        this.handleReconnect(userData);
      }
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        reject(error);
      }
    });

    // Attendance update events
    this.socket.on('attendance-update', (data) => {
      console.log('📡 Received attendance update:', data);
      this.handleAttendanceUpdate(data);
    });

    // Debug events
    this.socket.onAny((eventName, ...args) => {
      if (eventName !== 'attendance-update') {
        console.log('📡 WebSocket event:', eventName, args);
      }
    });
  }

  joinRooms(userData) {
    if (!this.socket || !this.isConnected) {
      console.log('Cannot join rooms - not connected');
      return;
    }

    const roomData = {
      role: userData.role,
      managerId: userData.id || userData._id, // Support both id and _id
      userId: userData.id || userData._id
    };
    
    console.log('🏠 Joining WebSocket rooms:', roomData);
    this.socket.emit('join-rooms', roomData);

    console.log('✅ Joined WebSocket rooms for role:', userData.role);
  }

  handleAttendanceUpdate(data) {
    // Emit custom event that components can listen to
    const event = new CustomEvent('attendance-update', {
      detail: data
    });
    window.dispatchEvent(event);

    // Also call any registered callbacks
    if (this.attendanceUpdateCallbacks) {
      this.attendanceUpdateCallbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in attendance update callback:', error);
        }
      });
    }
  }

  onAttendanceUpdate(callback) {
    if (!this.attendanceUpdateCallbacks) {
      this.attendanceUpdateCallbacks = [];
    }
    this.attendanceUpdateCallbacks.push(callback);
  }

  offAttendanceUpdate(callback) {
    if (this.attendanceUpdateCallbacks) {
      this.attendanceUpdateCallbacks = this.attendanceUpdateCallbacks.filter(cb => cb !== callback);
    }
  }

  handleReconnect(userData) {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('❌ Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    console.log(`🔄 Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    setTimeout(() => {
      if (!this.isConnected && userData) {
        this.connect(userData.token, userData);
      }
    }, this.reconnectDelay * this.reconnectAttempts);
  }

  disconnect() {
    if (this.socket) {
      console.log('🔌 Manually disconnecting from WebSocket server');
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.connectionPromise = null;
      this.reconnectAttempts = 0;
    }
  }

  // Get connection status
  getConnectionStatus() {
    return {
      connected: this.isConnected,
      socketId: this.socket?.id || null,
      reconnectAttempts: this.reconnectAttempts,
      connectedRooms: this.socket?.rooms || new Set()
    };
  }

  // Test connection
  async testConnection() {
    if (!this.socket || !this.isConnected) {
      return false;
    }
    
    return new Promise((resolve) => {
      const timeout = setTimeout(() => resolve(false), 3000);
      
      this.socket.emit('ping', () => {
        clearTimeout(timeout);
        resolve(true);
      });
    });
  }
}

// Create singleton instance
const websocketService = new WebSocketService();

export default websocketService;
