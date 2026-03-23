const { body, validationResult } = require('express-validator');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

const validateUserRegistration = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('profile.firstName')
    .notEmpty()
    .withMessage('First name is required'),
  body('profile.lastName')
    .notEmpty()
    .withMessage('Last name is required'),
  body('employment.department')
    .notEmpty()
    .withMessage('Department is required'),
  body('employment.position')
    .notEmpty()
    .withMessage('Position is required'),
  handleValidationErrors
];

const validateUserLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
  handleValidationErrors
];

const validateLeaveRequest = [
  body('type')
    .isIn(['annual', 'sick', 'maternity', 'paternity', 'bereavement', 'unpaid', 'compensatory'])
    .withMessage('Invalid leave type'),
  body('startDate')
    .isISO8601()
    .withMessage('Invalid start date format'),
  body('endDate')
    .isISO8601()
    .withMessage('Invalid end date format'),
  body('reason')
    .notEmpty()
    .withMessage('Reason is required'),
  handleValidationErrors
];

const validateJobPosting = [
  body('title')
    .notEmpty()
    .withMessage('Job title is required'),
  body('department')
    .notEmpty()
    .withMessage('Department is required'),
  body('location')
    .notEmpty()
    .withMessage('Location is required'),
  body('employmentType')
    .isIn(['full-time', 'part-time', 'contract', 'intern', 'temporary'])
    .withMessage('Invalid employment type'),
  body('experienceLevel')
    .isIn(['entry-level', 'junior', 'mid-level', 'senior', 'lead', 'manager'])
    .withMessage('Invalid experience level'),
  body('description')
    .notEmpty()
    .withMessage('Job description is required'),
  handleValidationErrors
];

const validateApplication = [
  body('applicant.firstName')
    .notEmpty()
    .withMessage('First name is required'),
  body('applicant.lastName')
    .notEmpty()
    .withMessage('Last name is required'),
  body('applicant.email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email address'),
  handleValidationErrors
];

const validatePerformanceReview = [
  body('type')
    .isIn(['quarterly', 'semi-annual', 'annual', 'probation', 'project-based'])
    .withMessage('Invalid review type'),
  body('reviewPeriod.startDate')
    .isISO8601()
    .withMessage('Invalid review period start date'),
  body('reviewPeriod.endDate')
    .isISO8601()
    .withMessage('Invalid review period end date'),
  handleValidationErrors
];

module.exports = {
  validateUserRegistration,
  validateUserLogin,
  validateLeaveRequest,
  validateJobPosting,
  validateApplication,
  validatePerformanceReview,
  handleValidationErrors
};
