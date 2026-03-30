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

    // Set the plain password (pre-save hook will hash it)
    admin.password = 'admin123';
    await admin.save();
    
    console.log('✅ Admin password reset successfully');
    console.log('Email: admin@hrflow.com');
    console.log('Password: admin123');
    
    // Verify the password using the model method
    const isValid = await admin.comparePassword('admin123');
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
        user.password = 'admin123';  // Plain text, will be hashed by pre-save hook
        await user.save();
        console.log(`✅ Updated password for ${email}`);
        
        // Verify each user
        const userValid = await user.comparePassword('admin123');
        console.log(`Verification for ${email}:`, userValid ? '✅ PASS' : '❌ FAIL');
      }
    }
    
    console.log('\nAll test user passwords updated to: admin123');
    console.log('\nYou can now login with:');
    console.log('admin@hrflow.com / admin123');
    console.log('hr.manager@hrflow.com / admin123');
    console.log('team.lead@hrflow.com / admin123');
    console.log('developer1@hrflow.com / admin123');

  } catch (error) {
    console.error('Error resetting password:', error);
  } finally {
    await mongoose.connection.close();
  }
};

resetAdminPassword();
