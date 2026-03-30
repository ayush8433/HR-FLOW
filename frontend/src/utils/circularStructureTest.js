/**
 * Circular Structure Fix Validation Test
 * 
 * This test validates that the circular structure fixes are working correctly
 * by simulating the scenarios that previously caused the errors.
 */

import { safeSerialize, createSafeError, safeErrorLog, hasCircularReference } from '../utils/safeErrorUtils';

// Test 1: Safe serialization of React-like objects
const testReactLikeObject = () => {
  console.log('🧪 Test 1: React-like object serialization');
  
  // Simulate a React Fiber node structure
  const reactLikeObject = {
    type: 'button',
    props: { className: 'btn', onClick: () => {} },
    __reactFiber$: {
      stateNode: { tagName: 'BUTTON' },
      return: null,
      child: null,
      sibling: null,
      memoizedState: {},
      tag: 5
    }
  };
  
  const serialized = safeSerialize(reactLikeObject);
  console.log('✅ React-like object serialized safely:', serialized);
  
  // Should not contain circular references
  const hasCircular = hasCircularReference(serialized);
  console.log('✅ No circular references detected:', !hasCircular);
  
  return !hasCircular;
};

// Test 2: Safe error creation
const testSafeErrorCreation = () => {
  console.log('🧪 Test 2: Safe error creation');
  
  // Simulate an error with circular references
  const error = new Error('Test error');
  error.response = {
    status: 500,
    data: {
      message: 'Server error',
      details: {
        stack: 'Error stack...',
        circularRef: error // Create circular reference
      }
    }
  };
  
  const safeError = createSafeError(error, { context: 'test' });
  console.log('✅ Safe error created:', safeError);
  
  // Should not contain circular references
  const hasCircular = hasCircularReference(safeError);
  console.log('✅ No circular references in safe error:', !hasCircular);
  
  return !hasCircular;
};

// Test 3: Safe error logging
const testSafeErrorLogging = () => {
  console.log('🧪 Test 3: Safe error logging');
  
  // Mock console.error to capture output
  const originalConsoleError = console.error;
  let loggedData = null;
  
  console.error = (...args) => {
    loggedData = args;
  };
  
  const error = new Error('Test logging error');
  error.config = {
    method: 'POST',
    url: '/api/test',
    headers: { 'Content-Type': 'application/json' }
  };
  
  safeErrorLog('Test error message', error);
  
  // Restore console.error
  console.error = originalConsoleError;
  
  console.log('✅ Logged data:', loggedData);
  
  // Check if logged data is safe
  const hasCircular = hasCircularReference(loggedData[1]);
  console.log('✅ No circular references in logged data:', !hasCircular);
  
  return !hasCircular;
};

// Test 4: DOM element handling
const testDOMElementHandling = () => {
  console.log('🧪 Test 4: DOM element handling');
  
  // Simulate a DOM element
  const mockDOMElement = {
    tagName: 'BUTTON',
    className: 'btn',
    onclick: null,
    innerHTML: 'Click me'
  };
  
  const serialized = safeSerialize(mockDOMElement);
  console.log('✅ DOM element serialized:', serialized);
  
  // Should be represented as a string, not the actual object
  const isSerializedAsString = typeof serialized === 'string' || 
    (typeof serialized === 'object' && 
     Object.values(serialized).some(val => typeof val === 'string' && val.includes('[DOM Element')));
  
  console.log('✅ DOM element properly serialized:', isSerializedAsString);
  
  return isSerializedAsString;
};

// Test 5: Array with circular references
const testArrayWithCircularRefs = () => {
  console.log('🧪 Test 5: Array with circular references');
  
  const obj1 = { name: 'obj1' };
  const obj2 = { name: 'obj2' };
  const obj3 = { name: 'obj3' };
  
  // Create circular reference
  obj1.ref = obj2;
  obj2.ref = obj3;
  obj3.ref = obj1;
  
  const array = [obj1, obj2, obj3];
  const serialized = safeSerialize(array);
  
  console.log('✅ Array with circular refs serialized:', serialized);
  
  // Should not cause infinite recursion
  const hasCircular = hasCircularReference(serialized);
  console.log('✅ No infinite recursion in array serialization:', !hasCircular);
  
  return !hasCircular;
};

// Run all tests
const runAllTests = () => {
  console.group('🧪 Running Circular Structure Fix Validation Tests');
  
  const results = [
    { test: 'React-like object', passed: testReactLikeObject() },
    { test: 'Safe error creation', passed: testSafeErrorCreation() },
    { test: 'Safe error logging', passed: testSafeErrorLogging() },
    { test: 'DOM element handling', passed: testDOMElementHandling() },
    { test: 'Array with circular refs', passed: testArrayWithCircularRefs() }
  ];
  
  console.table(results);
  
  const allPassed = results.every(result => result.passed);
  console.log(`🎯 Overall test result: ${allPassed ? '✅ ALL TESTS PASSED' : '❌ SOME TESTS FAILED'}`);
  
  console.groupEnd();
  
  return allPassed;
};

// Export for use in components
export { runAllTests };

// Auto-run in development
if (process.env.NODE_ENV === 'development') {
  runAllTests();
}
