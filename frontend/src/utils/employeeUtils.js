/**
 * Utility functions for employee data handling
 */

/**
 * Extracts the MongoDB ObjectId from an employee object
 * @param {Object} employee - The employee object
 * @returns {string|null} - The MongoDB ObjectId or null if not found
 */
export const extractEmployeeId = (employee) => {
  if (!employee) {
    return null;
  }

  // Extract correct MongoDB ObjectId
  let employeeId = employee._id;
  
  // If employee._id is not a valid ObjectId format, try other fields
  if (!employeeId || typeof employeeId !== 'string' || !employeeId.match(/^[0-9a-fA-F]{24}$/)) {
    console.log('Invalid _id format, checking for other ID fields:', {
      _id: employee._id,
      id: employee.id,
      employeeId: employee.employment?.employeeId
    });
    
    // Try using id field if _id is not valid
    if (employee.id && typeof employee.id === 'string' && employee.id.match(/^[0-9a-fA-F]{24}$/)) {
      employeeId = employee.id;
      console.log('Using employee.id as MongoDB ObjectId:', employeeId);
    } else {
      console.error('No valid MongoDB ObjectId found in employee object');
      return null;
    }
  }
  
  return employeeId;
};

/**
 * Validates if a string is a valid MongoDB ObjectId
 * @param {string} id - The ID to validate
 * @returns {boolean} - True if valid ObjectId, false otherwise
 */
export const isValidObjectId = (id) => {
  return id && typeof id === 'string' && id.match(/^[0-9a-fA-F]{24}$/);
};

/**
 * Gets employee display name
 * @param {Object} employee - The employee object
 * @returns {string} - The formatted display name
 */
export const getEmployeeDisplayName = (employee) => {
  if (!employee || !employee.profile) {
    return 'Unknown Employee';
  }
  
  const firstName = employee.profile.firstName || '';
  const lastName = employee.profile.lastName || '';
  
  if (firstName && lastName) {
    return `${firstName} ${lastName}`;
  } else if (firstName) {
    return firstName;
  } else if (lastName) {
    return lastName;
  } else {
    return 'Unknown Employee';
  }
};

/**
 * Gets employee display ID
 * @param {Object} employee - The employee object
 * @returns {string} - The employee ID or 'N/A'
 */
export const getEmployeeDisplayId = (employee) => {
  return employee?.employment?.employeeId || 'N/A';
};
