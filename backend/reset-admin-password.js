const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./src/models/User');

require('dotenv').config();

const resetAdminPassword = async () => {
  try {
    // Connect to MongoDB Atlas
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('Connected to MongoDB Atlas');

    // Find and update admin user
    const admin = await User.findOne({ email: 'admin@hrflow.com' });
    if (!admin) {
      console.log('Admin user not found');
      return;
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Update password
    admin.password = hashedPassword;
    await admin.save();
    
    console.log('✅ Admin password reset successfully');
    console.log('Email: admin@hrflow.com');
    console.log('Password: admin123');
    
    // Verify the password
    const isValid = await bcrypt.compare('admin123', admin.password);
    console.log('Password verification:', isValid ? '✅ PASS' : '❌ FAIL');

    // Also update other test users
    const testUsers = [
      'hr.manager@hrflow.com',
      'team.lead@hrflow.com', 
      'developer1@hrflow.com'
    ];
    
    for (const email of testUsers) {
      const user = await User.findOne({ email });
      if (user) {
        user.password = hashedPassword;
        await user.save();
        console.log(`✅ Updated password for ${email}`);
      }
    }
    
    console.log('\nAll test user passwords updated to: admin123');

  } catch (error) {
    console.error('Error resetting password:', error);
  } finally {
    await mongoose.connection.close();
  }
};

resetAdminPassword();
