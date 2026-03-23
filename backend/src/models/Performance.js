const mongoose = require('mongoose');

const performanceSchema = new mongoose.Schema({
  employee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reviewer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reviewPeriod: {
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true }
  },
  type: {
    type: String,
    enum: ['quarterly', 'semi-annual', 'annual', 'probation', 'project-based'],
    required: true
  },
  overallRating: {
    score: { type: Number, min: 1, max: 5 },
    grade: { type: String, enum: ['A', 'B', 'C', 'D', 'F'] }
  },
  categories: [{
    name: { type: String, required: true },
    weight: { type: Number, default: 1 },
    rating: { type: Number, min: 1, max: 5, required: true },
    comments: String,
    kpis: [{
      name: String,
      target: String,
      actual: String,
      achieved: Boolean,
      score: Number
    }]
  }],
  goals: [{
    title: { type: String, required: true },
    description: String,
    category: String,
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    status: { type: String, enum: ['not-started', 'in-progress', 'completed', 'on-hold'], default: 'not-started' },
    dueDate: Date,
    completedDate: Date,
    progress: { type: Number, min: 0, max: 100, default: 0 },
    notes: String
  }],
  achievements: [{
    title: String,
    description: String,
    date: Date,
    impact: String,
    recognition: String
  }],
  areasForImprovement: [{
    area: String,
    description: String,
    actionPlan: String,
    timeline: String,
    resources: String
  }],
  employeeComments: String,
  reviewerComments: String,
  status: {
    type: String,
    enum: ['draft', 'submitted', 'under-review', 'approved', 'rejected'],
    default: 'draft'
  },
  submittedAt: Date,
  reviewedAt: Date,
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: Date,
  nextReviewDate: Date,
  recommendations: [{
    type: { type: String, enum: ['promotion', 'bonus', 'training', 'warning', 'termination'] },
    description: String,
    priority: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' },
    dueDate: Date,
    status: { type: String, enum: ['pending', 'in-progress', 'completed'], default: 'pending' }
  }]
}, {
  timestamps: true
});

// Calculate overall rating
performanceSchema.methods.calculateOverallRating = function() {
  if (this.categories.length === 0) return;
  
  let totalScore = 0;
  let totalWeight = 0;
  
  this.categories.forEach(category => {
    totalScore += category.rating * category.weight;
    totalWeight += category.weight;
  });
  
  this.overallRating.score = totalScore / totalWeight;
  
  // Convert score to grade
  if (this.overallRating.score >= 4.5) this.overallRating.grade = 'A';
  else if (this.overallRating.score >= 3.5) this.overallRating.grade = 'B';
  else if (this.overallRating.score >= 2.5) this.overallRating.grade = 'C';
  else if (this.overallRating.score >= 1.5) this.overallRating.grade = 'D';
  else this.overallRating.grade = 'F';
};

module.exports = mongoose.model('Performance', performanceSchema);
