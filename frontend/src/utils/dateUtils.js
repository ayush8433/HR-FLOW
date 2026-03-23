// Date utility functions for HRFlow application

/**
 * Safely parses a date string or object and returns a formatted time string
 * @param {string|Date} dateInput - The date to parse
 * @param {Object} options - Formatting options
 * @returns {string} Formatted time string or fallback message
 */
export const safeFormatTime = (dateInput, options = {}) => {
  const {
    locale = 'en-US',
    hour = '2-digit',
    minute = '2-digit',
    second = undefined,
    hour12 = true,
    fallback = 'Invalid Date'
  } = options;

  try {
    if (!dateInput) return fallback;
    
    let date;
    
    // Handle different input types
    if (dateInput instanceof Date) {
      date = dateInput;
    } else if (typeof dateInput === 'string') {
      // Try parsing the string
      date = new Date(dateInput);
    } else if (typeof dateInput === 'number') {
      // Unix timestamp
      date = new Date(dateInput);
    } else {
      return fallback;
    }
    
    // Check if the date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date detected:', dateInput);
      return fallback;
    }
    
    // Format the date
    return date.toLocaleTimeString(locale, {
      hour,
      minute,
      second,
      hour12
    });
  } catch (error) {
    console.error('Error formatting time:', error, dateInput);
    return fallback;
  }
};

/**
 * Safely parses a date string or object and returns a formatted date string
 * @param {string|Date} dateInput - The date to parse
 * @param {Object} options - Formatting options
 * @returns {string} Formatted date string or fallback message
 */
export const safeFormatDate = (dateInput, options = {}) => {
  const {
    locale = 'en-US',
    weekday = 'short',
    month = 'short',
    day = 'numeric',
    year = 'numeric',
    fallback = 'Invalid Date'
  } = options;

  try {
    if (!dateInput) return fallback;
    
    let date;
    
    // Handle different input types
    if (dateInput instanceof Date) {
      date = dateInput;
    } else if (typeof dateInput === 'string') {
      date = new Date(dateInput);
    } else if (typeof dateInput === 'number') {
      date = new Date(dateInput);
    } else {
      return fallback;
    }
    
    // Check if the date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date detected:', dateInput);
      return fallback;
    }
    
    // Format the date
    return date.toLocaleDateString(locale, {
      weekday,
      month,
      day,
      year
    });
  } catch (error) {
    console.error('Error formatting date:', error, dateInput);
    return fallback;
  }
};

/**
 * Safely parses a date string or object and returns a formatted date-time string
 * @param {string|Date} dateInput - The date to parse
 * @param {Object} options - Formatting options
 * @returns {string} Formatted date-time string or fallback message
 */
export const safeFormatDateTime = (dateInput, options = {}) => {
  const {
    locale = 'en-US',
    dateOptions = {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    },
    timeOptions = {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    },
    separator = ' ',
    fallback = 'Invalid Date'
  } = options;

  try {
    if (!dateInput) return fallback;
    
    let date;
    
    // Handle different input types
    if (dateInput instanceof Date) {
      date = dateInput;
    } else if (typeof dateInput === 'string') {
      date = new Date(dateInput);
    } else if (typeof dateInput === 'number') {
      date = new Date(dateInput);
    } else {
      return fallback;
    }
    
    // Check if the date is valid
    if (isNaN(date.getTime())) {
      console.warn('Invalid date detected:', dateInput);
      return fallback;
    }
    
    // Format the date and time
    const dateStr = date.toLocaleDateString(locale, dateOptions);
    const timeStr = date.toLocaleTimeString(locale, timeOptions);
    
    return `${dateStr}${separator}${timeStr}`;
  } catch (error) {
    console.error('Error formatting date-time:', error, dateInput);
    return fallback;
  }
};

/**
 * Validates if a given input is a valid date
 * @param {string|Date|number} dateInput - The date to validate
 * @returns {boolean} True if valid date, false otherwise
 */
export const isValidDate = (dateInput) => {
  try {
    if (!dateInput) return false;
    
    let date;
    
    if (dateInput instanceof Date) {
      date = dateInput;
    } else if (typeof dateInput === 'string' || typeof dateInput === 'number') {
      date = new Date(dateInput);
    } else {
      return false;
    }
    
    return !isNaN(date.getTime());
  } catch (error) {
    console.error('Error validating date:', error, dateInput);
    return false;
  }
};

/**
 * Calculates the duration between two dates in hours
 * @param {string|Date} startTime - Start time
 * @param {string|Date} endTime - End time
 * @returns {number} Duration in hours (decimal)
 */
export const calculateDuration = (startTime, endTime) => {
  try {
    const start = new Date(startTime);
    const end = new Date(endTime);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      console.warn('Invalid dates in duration calculation:', { startTime, endTime });
      return 0;
    }
    
    const durationMs = end - start;
    return durationMs / (1000 * 60 * 60); // Convert to hours
  } catch (error) {
    console.error('Error calculating duration:', error, { startTime, endTime });
    return 0;
  }
};

/**
 * Checks if a date is today
 * @param {string|Date} dateInput - Date to check
 * @returns {boolean} True if the date is today
 */
export const isToday = (dateInput) => {
  try {
    const date = new Date(dateInput);
    const today = new Date();
    
    if (isNaN(date.getTime())) {
      return false;
    }
    
    return date.toDateString() === today.toDateString();
  } catch (error) {
    console.error('Error checking if date is today:', error, dateInput);
    return false;
  }
};

/**
 * Gets a relative time string (e.g., "2 hours ago", "in 30 minutes")
 * @param {string|Date} dateInput - Date to get relative time for
 * @returns {string} Relative time string
 */
export const getRelativeTime = (dateInput) => {
  try {
    const date = new Date(dateInput);
    const now = new Date();
    
    if (isNaN(date.getTime())) {
      return 'Invalid Date';
    }
    
    const diffMs = now - date;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffMinutes < 1) {
      return 'just now';
    } else if (diffMinutes < 60) {
      return `${diffMinutes} minute${diffMinutes !== 1 ? 's' : ''} ago`;
    } else if (diffHours < 24) {
      return `${diffHours} hour${diffHours !== 1 ? 's' : ''} ago`;
    } else if (diffDays < 7) {
      return `${diffDays} day${diffDays !== 1 ? 's' : ''} ago`;
    } else {
      return safeFormatDate(dateInput);
    }
  } catch (error) {
    console.error('Error getting relative time:', error, dateInput);
    return 'Invalid Date';
  }
};
