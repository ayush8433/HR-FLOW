const mongoose = require('mongoose');

const jobPostingSchema = new mongoose.Schema({
  title: { type: String, required: true },
  department: { type: String, required: true },
  location: { type: String, required: true },
  employmentType: { 
    type: String, 
    enum: ['full-time', 'part-time', 'contract', 'intern', 'temporary'],
    required: true 
  },
  experienceLevel: {
    type: String,
    enum: ['entry-level', 'junior', 'mid-level', 'senior', 'lead', 'manager'],
    required: true
  },
  salary: {
    min: Number,
    max: Number,
    currency: { type: String, default: 'USD' },
    type: { type: String, enum: ['hourly', 'monthly', 'annual'], default: 'annual' }
  },
  description: { type: String, required: true },
  requirements: [String],
  responsibilities: [String],
  benefits: [String],
  skills: {
    required: [String],
    preferred: [String]
  },
  education: {
    level: String,
    field: String
  },
  experience: {
    years: Number,
    description: String
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'closed', 'on-hold'],
    default: 'draft'
  },
  postedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  postedDate: Date,
  closingDate: Date,
  applicationCount: { type: Number, default: 0 },
  views: { type: Number, default: 0 },
  isRemote: { type: Boolean, default: false },
  isHybrid: { type: Boolean, default: false }
}, {
  timestamps: true
});

const applicationSchema = new mongoose.Schema({
  jobPosting: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'JobPosting',
    required: true
  },
  applicant: {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true },
    phone: String,
    address: String,
    dateOfBirth: Date,
    gender: { type: String, enum: ['male', 'female', 'other', 'prefer-not-to-say'] }
  },
  education: [{
    institution: String,
    degree: String,
    field: String,
    startDate: Date,
    endDate: Date,
    gpa: Number,
    description: String
  }],
  experience: [{
    company: String,
    position: String,
    startDate: Date,
    endDate: Date,
    current: { type: Boolean, default: false },
    description: String,
    achievements: [String]
  }],
  skills: [String],
  resume: {
    filename: String,
    path: String,
    uploadDate: Date,
    size: Number,
    fileType: String
  },
  coverLetter: {
    filename: String,
    path: String,
    uploadDate: Date,
    size: Number,
    fileType: String
  },
  portfolio: String,
  linkedin: String,
  github: String,
  website: String,
  expectedSalary: {
    min: Number,
    max: Number,
    currency: { type: String, default: 'USD' }
  },
  availableStartDate: Date,
  noticePeriod: String,
  source: {
    type: String,
    enum: ['website', 'linkedin', 'referral', 'job-board', 'social-media', 'other'],
    default: 'website'
  },
  referral: {
    name: String,
    email: String,
    relationship: String
  },
  status: {
    type: String,
    enum: ['received', 'screening', 'under-review', 'shortlisted', 'interview-scheduled', 'interviewed', 'offer-extended', 'accepted', 'rejected', 'withdrawn'],
    default: 'received'
  },
  stage: {
    type: String,
    enum: ['application', 'screening', 'assessment', 'interview-1', 'interview-2', 'interview-3', 'technical', 'final', 'offer'],
    default: 'application'
  },
  rating: {
    score: { type: Number, min: 1, max: 10 },
    notes: String
  },
  feedback: [{
    interviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    date: Date,
    type: { type: String, enum: ['phone-screen', 'technical', 'behavioral', 'final'] },
    rating: { type: Number, min: 1, max: 10 },
    strengths: [String],
    weaknesses: [String],
    comments: String,
    recommendation: { type: String, enum: ['proceed', 'reject', 'hold'] }
  }],
  notes: String,
  appliedDate: { type: Date, default: Date.now },
  lastUpdated: { type: Date, default: Date.now }
}, {
  timestamps: true
});

const interviewSchema = new mongoose.Schema({
  application: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Application',
    required: true
  },
  type: {
    type: String,
    enum: ['phone-screen', 'technical', 'behavioral', 'panel', 'final'],
    required: true
  },
  scheduledDate: { type: Date, required: true },
  duration: { type: Number, default: 60 }, // in minutes
  location: {
    type: { type: String, enum: ['in-person', 'phone', 'video', 'onsite'], default: 'video' },
    address: String,
    meetingLink: String,
    meetingId: String,
    password: String
  },
  interviewers: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String
  }],
  status: {
    type: String,
    enum: ['scheduled', 'completed', 'cancelled', 'rescheduled'],
    default: 'scheduled'
  },
  feedback: {
    overallRating: { type: Number, min: 1, max: 10 },
    technicalSkills: { type: Number, min: 1, max: 10 },
    communication: { type: Number, min: 1, max: 10 },
    culturalFit: { type: Number, min: 1, max: 10 },
    recommendation: { type: String, enum: ['hire', 'strong-hire', 'no-hire', 'hold'] },
    notes: String,
    strengths: [String],
    weaknesses: [String],
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    submittedAt: Date
  },
  notes: String,
  reminderSent: { type: Boolean, default: false },
  followUpRequired: { type: Boolean, default: false }
}, {
  timestamps: true
});

const JobPosting = mongoose.model('JobPosting', jobPostingSchema);
const Application = mongoose.model('Application', applicationSchema);
const Interview = mongoose.model('Interview', interviewSchema);

module.exports = { JobPosting, Application, Interview };
