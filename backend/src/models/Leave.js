const mongoose = require('mongoose');

const LeaveSchema = new mongoose.Schema({
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    type: {
      type: String,
      enum: ['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'unpaid', 'compensatory'],
      required: true
    },
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    },
    days: {
      requested: { type: Number, required: true },
      approved: Number,
      deducted: Number
    },
    reason: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'cancelled'],
      default: 'pending'
    },
    currentApprovalStage: {
      type: String,
      enum: ['manager', 'hr', 'completed'],
      default: 'manager'
    },
    managerApproval: {
      status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
      approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      date: Date,
      notes: String
    },
    hrApproval: {
      status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
      approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      date: Date,
      notes: String
    },
    approvalHistory: [{
      stage: String,
      action: String,
      approver: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      date: Date,
      notes: String
    }],
    approver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    approvalDate: Date,
    rejectionReason: String,
    attachments: [{
      filename: String,
      path: String,
      uploadDate: Date
    }],
    balance: {
      before: Number,
      after: Number
    },
    emergencyContact: {
      name: String,
      phone: String
    },
    handoverNotes: String,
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

  // Calculate leave days
  LeaveSchema.methods.calculateDays = function() {
    const start = new Date(this.startDate);
    const end = new Date(this.endDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    
    // Exclude weekends
    let workingDays = 0;
    for (let i = 0; i < diffDays; i++) {
      const currentDate = new Date(start);
      currentDate.setDate(start.getDate() + i);
      const dayOfWeek = currentDate.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Exclude Sunday (0) and Saturday (6)
        workingDays++;
      }
    }
    
    this.days.requested = workingDays;
    return workingDays;
  };

  const Leave = mongoose.model('Leave', LeaveSchema);
  module.exports = Leave;
