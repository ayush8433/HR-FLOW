const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    console.log('🔗 Connecting to MongoDB...');
    
    // Updated MongoDB connection options with retry logic
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000, // Timeout after 5s
      socketTimeoutMS: 45000, // Close sockets after 45s
      maxPoolSize: 10, // Maintain up to 10 socket connections
      retryWrites: true, // Retry write operations if they fail
      retryReads: true, // Retry read operations if they fail
    });

    if (process.env.NODE_ENV === 'development') {
      console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
    }

    // Add connection event listeners
    mongoose.connection.on('error', (err) => {
      console.error('❌ MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB reconnected');
    });

  } catch (error) {
    console.error('❌ Database connection error:', error.message);
    console.log('💡 Make sure MongoDB is running on the specified URI');
    console.log('🔍 Current MONGODB_URI:', process.env.MONGODB_URI);
    
    // Implement retry logic with exponential backoff
    let retryCount = 0;
    const maxRetries = 5;
    const retryDelay = 5000; // 5 seconds initial delay
    
    const retryConnection = async () => {
      retryCount++;
      console.log(`🔄 Retrying database connection (${retryCount}/${maxRetries}) in ${retryDelay/1000} seconds...`);
      
      setTimeout(async () => {
        try {
          await connectDB();
        } catch (retryError) {
          if (retryCount < maxRetries) {
            // Exponential backoff
            const nextDelay = retryDelay * Math.pow(2, retryCount - 1);
            console.log(`⏳ Next retry in ${nextDelay/1000} seconds...`);
            retryConnection();
          } else {
            console.error('❌ Max retry attempts reached. Exiting...');
            process.exit(1);
          }
        }
      }, retryDelay * Math.pow(2, retryCount - 1));
    };
    
    retryConnection();
  }
};

module.exports = { connectDB };
