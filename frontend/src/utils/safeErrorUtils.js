/**
 * Safe Error Utilities
 * 
 * Provides utilities to safely handle and log errors without circular references
 */

/**
 * Safely serialize an object, removing circular references and DOM elements
 * @param {any} obj - Object to serialize
 * @param {number} depth - Current depth (for recursion)
 * @param {number} maxDepth - Maximum depth to serialize
 * @returns {any} - Safely serialized object
 */
export const safeSerialize = (obj, depth = 0, maxDepth = 3) => {
  if (depth > maxDepth) {
    return '[Max Depth Reached]';
  }

  if (obj === null || obj === undefined) {
    return obj;
  }

  // Handle primitive types
  if (typeof obj !== 'object') {
    return obj;
  }

  // Handle DOM elements
  if (obj instanceof HTMLElement) {
    return `[DOM Element: ${obj.tagName}]`;
  }

  // Handle DOM nodes (text nodes, etc.)
  if (obj instanceof Node) {
    return `[DOM Node: ${obj.nodeName}]`;
  }

  // Enhanced React Fiber node detection
  if (obj && typeof obj === 'object' && (
    obj.hasOwnProperty('stateNode') || 
    obj.hasOwnProperty('return') ||
    obj.hasOwnProperty('child') ||
    obj.hasOwnProperty('sibling') ||
    obj.hasOwnProperty('memoizedState') ||
    obj.hasOwnProperty('tag') ||
    obj.hasOwnProperty('elementType') ||
    obj.hasOwnProperty('type') ||
    obj.hasOwnProperty('key') ||
    obj.hasOwnProperty('ref') ||
    obj.hasOwnProperty('pendingProps') ||
    obj.hasOwnProperty('memoizedProps') ||
    obj.hasOwnProperty('updateQueue') ||
    obj.hasOwnProperty('alternate')
  )) {
    return '[React Fiber Node]';
  }

  // Handle React SyntheticEvent
  if (obj && typeof obj === 'object' && (
    obj.hasOwnProperty('nativeEvent') ||
    obj.hasOwnProperty('type') && obj.hasOwnProperty('target') && obj.hasOwnProperty('currentTarget')
  )) {
    return '[React SyntheticEvent]';
  }

  // Handle functions
  if (typeof obj === 'function') {
    return `[Function: ${obj.name || 'anonymous'}]`;
  }

  // Handle arrays
  if (Array.isArray(obj)) {
    return obj.map(item => safeSerialize(item, depth + 1, maxDepth));
  }

  // Handle regular objects
  try {
    const result = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        // Skip potentially problematic keys
        if (key.startsWith('__react') || 
            key.startsWith('_react') ||
            key.includes('fiber') ||
            key === 'stateNode' ||
            key === 'return' ||
            key === 'child' ||
            key === 'sibling' ||
            key === 'alternate' ||
            key === 'updateQueue') {
          continue;
        }
        result[key] = safeSerialize(obj[key], depth + 1, maxDepth);
      }
    }
    return result;
  } catch (error) {
    return `[Serialization Error: ${error.message}]`;
  }
};

/**
 * Create a safe error object for logging
 * @param {Error} error - Error object
 * @param {Object} context - Additional context
 * @returns {Object} - Safe error object
 */
export const createSafeError = (error, context = {}) => {
  const safeError = {
    message: error?.message || 'Unknown error',
    name: error?.name || 'Error',
    timestamp: new Date().toISOString(),
    ...context
  };

  // Add safe properties from error object
  if (error?.response) {
    safeError.response = {
      status: error.response.status,
      statusText: error.response.statusText,
      data: safeSerialize(error.response.data)
    };
  }

  if (error?.config) {
    safeError.request = {
      method: error.config.method?.toUpperCase(),
      url: error.config.url,
      headers: error.config.headers
    };
  }

  if (error?.stack) {
    safeError.stack = error.stack.split('\n').slice(0, 10); // Limit stack trace
  }

  return safeError;
};

/**
 * Safely log an error to console
 * @param {string} message - Log message
 * @param {Error} error - Error object
 * @param {Object} context - Additional context
 */
export const safeErrorLog = (message, error, context = {}) => {
  const safeError = createSafeError(error, context);
  console.error(message, safeError);
};

/**
 * Check if an object contains circular references
 * @param {any} obj - Object to check
 * @returns {boolean} - True if circular reference detected
 */
export const hasCircularReference = (obj) => {
  try {
    JSON.stringify(obj);
    return false;
  } catch (error) {
    return error.message.includes('circular structure');
  }
};

/**
 * Sanitize request data to prevent circular references in API calls
 * @param {any} data - Request data to sanitize
 * @returns {any} - Sanitized data safe for API requests
 */
export const sanitizeRequestData = (data) => {
  if (data === null || data === undefined) {
    return data;
  }

  // Handle primitive types
  if (typeof data !== 'object') {
    return data;
  }

  // Handle FormData - don't serialize, let browser handle it
  if (data instanceof FormData) {
    return data;
  }

  // Handle File/Blob objects
  if (data instanceof File || data instanceof Blob) {
    return data;
  }

  // Handle ArrayBuffer
  if (data instanceof ArrayBuffer) {
    return data;
  }

  // Use safeSerialize for complex objects
  return safeSerialize(data, 0, 10); // Higher max depth for requests
};

/**
 * Create a safe request transformer for axios
 * @returns {Function} - Request transformer function
 */
export const createSafeRequestTransformer = () => {
  return (data, headers) => {
    // Don't transform FormData, File, Blob, or ArrayBuffer
    if (data instanceof FormData || 
        data instanceof File || 
        data instanceof Blob || 
        data instanceof ArrayBuffer) {
      return data;
    }

    // For JSON content, sanitize the data
    if (headers && headers['Content-Type'] === 'application/json') {
      return sanitizeRequestData(data);
    }

    // For other content types, try to sanitize
    return sanitizeRequestData(data);
  };
};

export default {
  safeSerialize,
  createSafeError,
  safeErrorLog,
  hasCircularReference,
  sanitizeRequestData,
  createSafeRequestTransformer
};
