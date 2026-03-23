const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    password: {
      type: String,
      required: true,
      minlength: 6
    },
    role: {
      type: String,
      enum: ['admin', 'hr', 'manager', 'employee'],
      default: 'employee'
    },
    profile: {
      firstName: { type: String, required: true },
      lastName: { type: String, required: true },
      phone: String,
      dateOfBirth: Date,
      gender: { type: String, enum: ['male', 'female', 'other'] },
      address: String,
      emergencyContact: {
        name: String,
        relationship: String,
        phone: String
      }
    },
    employment: {
      employeeId: { type: String, unique: true, sparse: true },
      department: { 
        type: String, 
        enum: ['IT', 'Operations', 'Management', 'HR', 'Support'],
        default: 'Operations'
      },
      position: String,
      hireDate: Date,
      employmentType: { type: String, enum: ['full-time', 'part-time', 'contract', 'intern'] },
      salary: Number,
      manager: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      shiftAssignment: {
        type: String,
        enum: ['day', 'night', 'flexible'],
        default: 'flexible'
      },
      shiftEligibility: [{
        type: String,
        enum: ['day', 'night']
      }],
      workSchedule: {
        monday: { start: String, end: String },
        tuesday: { start: String, end: String },
        wednesday: { start: String, end: String },
        thursday: { start: String, end: String },
        friday: { start: String, end: String },
        saturday: { start: String, end: String },
        sunday: { start: String, end: String }
      }
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'on-leave', 'terminated'],
      default: 'active'
    },
    lastLogin: Date,
    permissions: [{
      resource: String,
      actions: [String]
    }],
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  }, {
    timestamps: true
  });

  // Hash password before saving
  userSchema.pre('save', async function(next) {
    if (!this.isModified('password')) return next();
    
    try {
      const bcrypt = require('bcryptjs');
      const salt = await bcrypt.genSalt(10);
      this.password = await bcrypt.hash(this.password, salt);
      next();
    } catch (error) {
      next(error);
    }
  });

  // Compare password method
  userSchema.methods.comparePassword = async function(candidatePassword) {
    const bcrypt = require('bcryptjs');
    return await bcrypt.compare(candidatePassword, this.password);
  };

  // Generate employee ID and set shift eligibility
  userSchema.pre('save', function(next) {
    if (this.isNew && !this.employment.employeeId) {
      this.employment.employeeId = `EMP${Date.now().toString().slice(-6)}`;
    }
    
    // Auto-set shift eligibility based on assignment and department
    if (this.isModified('employment.shiftAssignment') || this.isModified('employment.department')) {
      const { shiftAssignment, department } = this.employment;
      
      if (shiftAssignment === 'day') {
        this.employment.shiftEligibility = ['day'];
      } else if (shiftAssignment === 'night') {
        this.employment.shiftEligibility = ['night'];
      } else if (shiftAssignment === 'flexible') {
        // IT department defaults to day-only even with flexible assignment
        if (department === 'IT') {
          this.employment.shiftEligibility = ['day'];
        } else {
          this.employment.shiftEligibility = ['day', 'night'];
        }
      }
    }
    
    next();
  });

  const User = mongoose.model('User', userSchema);
  module.exports = User;
