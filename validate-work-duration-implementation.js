/**
 * Work Duration Validation Implementation Validator
 * 
 * This script validates that all the required files and code changes
 * have been properly implemented for the work duration validation system.
 */

const fs = require('fs');
const path = require('path');

let validationResults = {
  passed: 0,
  failed: 0,
  checks: []
};

// Helper function to log validation results
const logValidation = (checkName, passed, message, details = null) => {
  const result = {
    check: checkName,
    passed,
    message,
    details,
    timestamp: new Date().toISOString()
  };
  
  validationResults.checks.push(result);
  
  if (passed) {
    validationResults.passed++;
    console.log(`✅ ${checkName}: ${message}`);
  } else {
    validationResults.failed++;
    console.log(`❌ ${checkName}: ${message}`);
    if (details) {
      console.log(`   Details: ${details}`);
    }
  }
};

// Helper function to check if file contains specific content
const fileContains = (filePath, content, description) => {
  try {
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const contains = fileContent.includes(content);
    logValidation(description, contains, 
      contains ? 'Content found' : 'Content missing',
      { filePath, searchContent: content });
    return contains;
  } catch (error) {
    logValidation(description, false, `Error reading file: ${error.message}`);
    return false;
  }
};

// Helper function to check if file exists
const fileExists = (filePath, description) => {
  const exists = fs.existsSync(filePath);
  logValidation(description, exists, 
    exists ? 'File exists' : 'File missing',
    { filePath });
  return exists;
};

// Helper function to parse and validate JSON structure
const validateJSONStructure = (filePath, requiredFields, description) => {
  try {
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const jsonData = JSON.parse(fileContent);
    
    const missingFields = requiredFields.filter(field => {
      const fieldPath = field.split('.');
      let current = jsonData;
      
      for (const path of fieldPath) {
        if (current[path] === undefined) {
          return true;
        }
        current = current[path];
      }
      return false;
    });
    
    const isValid = missingFields.length === 0;
    logValidation(description, isValid, 
      isValid ? 'JSON structure is valid' : 'Missing required fields',
      { filePath, missingFields });
    
    return isValid;
  } catch (error) {
    logValidation(description, false, `Error parsing JSON: ${error.message}`);
    return false;
  }
};

// 1. Validate Backend Implementation
const validateBackendImplementation = () => {
  console.log('\n🔧 Validating Backend Implementation...');
  
  // Check attendanceValidation.js
  const validationPath = path.join(__dirname, 'backend/src/middleware/attendanceValidation.js');
  fileExists(validationPath, 'Backend attendanceValidation.js exists');
  
  // Check work duration configuration
  fileContains(validationPath, 'workDuration: {', 'Work duration configuration added');
  fileContains(validationPath, 'minimumHours: 9', '9-hour minimum work duration configured');
  fileContains(validationPath, 'enforceMinimumDuration: true', 'Work duration enforcement enabled');
  
  // Check work duration validation functions
  fileContains(validationPath, 'calculateWorkDuration', 'Work duration calculation function exists');
  fileContains(validationPath, 'validateWorkDuration', 'Work duration validation function exists');
  fileContains(validationPath, 'generateWorkDurationWarnings', 'Work duration warnings function exists');
  fileContains(validationPath, 'validateClockOutWithWorkDuration', 'Enhanced clock-out validation exists');
  
  // Check attendanceController.js
  const controllerPath = path.join(__dirname, 'backend/src/controllers/attendanceController.js');
  fileExists(controllerPath, 'Backend attendanceController.js exists');
  
  // Check work duration validation imports
  fileContains(controllerPath, 'validateClockOutWithWorkDuration', 'Work duration validation imported');
  fileContains(controllerPath, 'calculateWorkDuration', 'Work duration calculation imported');
  fileContains(controllerPath, 'validateWorkDuration', 'Work duration validation imported');
  
  // Check clock-out enhancement
  fileContains(controllerPath, 'workDurationValidation', 'Clock-out includes work duration validation');
  fileContains(controllerPath, 'isMinimumDurationMet', 'Minimum duration check implemented');
  fileContains(controllerPath, 'durationShortfall', 'Duration shortfall calculation implemented');
  
  // Check work duration status endpoint
  fileContains(controllerPath, 'getWorkDurationStatus', 'Work duration status endpoint exists');
  fileContains(controllerPath, 'workDurationValidation', 'Work duration validation response included');
  
  // Check admin dashboard enhancement
  fileContains(controllerPath, 'workDurationAnalytics', 'Admin dashboard includes work duration analytics');
  fileContains(controllerPath, 'complianceRate', 'Compliance rate calculation implemented');
  fileContains(controllerPath, 'incompleteShifts', 'Incomplete shifts tracking implemented');
  
  // Check routes
  const routesPath = path.join(__dirname, 'backend/src/routes/attendance.js');
  fileExists(routesPath, 'Backend attendance routes exists');
  fileContains(routesPath, 'getWorkDurationStatus', 'Work duration status route added');
  fileContains(routesPath, '/work-duration-status', 'Work duration endpoint path correct');
  
  // Check Attendance model
  const modelPath = path.join(__dirname, 'backend/src/models/Attendance.js');
  fileExists(modelPath, 'Backend Attendance model exists');
  
  // Check work duration schema fields
  fileContains(modelPath, 'workDuration: {', 'Work duration schema field added');
  fileContains(modelPath, 'workDurationWarnings:', 'Work duration warnings schema field added');
  fileContains(modelPath, 'durationHours:', 'Duration hours field added');
  fileContains(modelPath, 'isMinimumDurationMet:', 'Minimum duration met field added');
  fileContains(modelPath, 'incomplete_shift', 'Incomplete shift status added');
  fileContains(modelPath, 'calculateWorkDurationValidation', 'Work duration validation method added');
};

// 2. Validate Frontend Implementation
const validateFrontendImplementation = () => {
  console.log('\n🎨 Validating Frontend Implementation...');
  
  // Check ClockInOutWidget
  const widgetPath = path.join(__dirname, 'frontend/src/components/Attendance/ClockInOutWidget.js');
  fileExists(widgetPath, 'Frontend ClockInOutWidget exists');
  
  // Check work duration status query
  fileContains(widgetPath, 'getWorkDurationStatus', 'Work duration status query added');
  fileContains(widgetPath, 'workDurationData', 'Work duration data state added');
  fileContains(widgetPath, 'refetchInterval: 30000', 'Real-time work duration updates enabled');
  
  // Check work duration display
  fileContains(widgetPath, 'Work Duration', 'Work duration section added');
  fileContains(widgetPath, 'currentWorkDuration?.duration', 'Current work duration display');
  fileContains(widgetPath, 'isMinimumMet', 'Minimum duration status display');
  fileContains(widgetPath, 'timeUntilMinimum', 'Time until minimum display');
  
  // Check clock-out enhancement
  fileContains(widgetPath, 'workDuration:', 'Clock-out includes work duration info');
  fileContains(widgetPath, 'isMinimumMet', 'Clock-out shows minimum duration status');
  fileContains(widgetPath, 'shortfall', 'Clock-out shows duration shortfall');
  
  // Check EmployeeAttendanceView
  const employeeViewPath = path.join(__dirname, 'frontend/src/components/Attendance/EmployeeAttendanceView.js');
  fileExists(employeeViewPath, 'Frontend EmployeeAttendanceView exists');
  
  // Check work duration summary
  fileContains(employeeViewPath, 'workDurationSummary', 'Work duration summary calculation added');
  fileContains(employeeViewPath, 'complianceRate', 'Compliance rate calculation added');
  fileContains(employeeViewPath, 'incompleteShifts', 'Incomplete shifts tracking added');
  
  // Check work duration summary card
  fileContains(employeeViewPath, 'Work Duration Summary', 'Work duration summary card added');
  fileContains(employeeViewPath, 'Total Work Days', 'Total work days display');
  fileContains(employeeViewPath, 'Compliance Rate', 'Compliance rate display');
  
  // Check attendance table enhancement
  fileContains(employeeViewPath, 'Work Duration', 'Work duration column added');
  fileContains(employeeViewPath, 'Duration Status', 'Duration status column added');
  fileContains(employeeViewPath, 'workDuration?.formattedDuration', 'Formatted duration display');
  fileContains(employeeViewPath, '✗ < 9 hours', 'Duration compliance indicator');
  
  // Check AdminAttendanceDashboard
  const adminDashboardPath = path.join(__dirname, 'frontend/src/components/Attendance/AdminAttendanceDashboard.js');
  fileExists(adminDashboardPath, 'Frontend AdminAttendanceDashboard exists');
  
  // Check work duration analytics
  fileContains(adminDashboardPath, 'Work Duration Analytics', 'Work duration analytics section added');
  fileContains(adminDashboardPath, 'workDurationAnalytics', 'Work duration analytics data display');
  fileContains(adminDashboardPath, 'Average Work Hours', 'Average work hours display');
  fileContains(adminDashboardPath, 'Compliance Rate', 'Compliance rate display');
  fileContains(adminDashboardPath, 'Incomplete Shifts', 'Incomplete shifts display');
  
  // Check API service
  const apiPath = path.join(__dirname, 'frontend/src/services/api.js');
  fileExists(apiPath, 'Frontend API service exists');
  fileContains(apiPath, 'getWorkDurationStatus', 'Work duration status API method added');
  fileContains(apiPath, '/work-duration-status', 'Work duration status endpoint path');
};

// 3. Validate Configuration Files
const validateConfiguration = () => {
  console.log('\n⚙️ Validating Configuration...');
  
  // Check package.json for required dependencies
  const packagePath = path.join(__dirname, 'package.json');
  if (fileExists(packagePath, 'Root package.json exists')) {
    const requiredDeps = ['moment', 'axios'];
    requiredDeps.forEach(dep => {
      fileContains(packagePath, `"${dep}"`, `Required dependency ${dep} found`);
    });
  }
  
  // Check backend package.json
  const backendPackagePath = path.join(__dirname, 'backend/package.json');
  if (fileExists(backendPackagePath, 'Backend package.json exists')) {
    fileContains(backendPackagePath, '"mongoose"', 'Mongoose dependency found');
    fileContains(backendPackagePath, '"moment"', 'Moment dependency found');
  }
  
  // Check frontend package.json
  const frontendPackagePath = path.join(__dirname, 'frontend/package.json');
  if (fileExists(frontendPackagePath, 'Frontend package.json exists')) {
    fileContains(frontendPackagePath, '"react-query"', 'React Query dependency found');
    fileContains(frontendPackagePath, '"axios"', 'Axios dependency found');
  }
};

// 4. Validate File Structure
const validateFileStructure = () => {
  console.log('\n📁 Validating File Structure...');
  
  const requiredFiles = [
    'backend/src/middleware/attendanceValidation.js',
    'backend/src/controllers/attendanceController.js',
    'backend/src/models/Attendance.js',
    'backend/src/routes/attendance.js',
    'frontend/src/components/Attendance/ClockInOutWidget.js',
    'frontend/src/components/Attendance/EmployeeAttendanceView.js',
    'frontend/src/components/Attendance/AdminAttendanceDashboard.js',
    'frontend/src/services/api.js'
  ];
  
  requiredFiles.forEach(file => {
    fileExists(path.join(__dirname, file), `Required file: ${file}`);
  });
};

// 5. Validate Key Implementation Features
const validateKeyFeatures = () => {
  console.log('\n🚀 Validating Key Implementation Features...');
  
  // Check 9-hour minimum enforcement
  const validationPath = path.join(__dirname, 'backend/src/middleware/attendanceValidation.js');
  fileContains(validationPath, 'minimumHours: 9', '9-hour minimum work duration enforced');
  fileContains(validationPath, 'shouldBlockClockOut', 'Clock-out blocking implemented');
  
  // Check real-time updates
  const widgetPath = path.join(__dirname, 'frontend/src/components/Attendance/ClockInOutWidget.js');
  fileContains(widgetPath, 'refetchInterval: 30000', 'Real-time work duration updates (30s interval)');
  
  // Check admin analytics
  const controllerPath = path.join(__dirname, 'backend/src/controllers/attendanceController.js');
  fileContains(controllerPath, 'complianceRate', 'Admin compliance rate analytics');
  fileContains(controllerPath, 'totalShortfall', 'Admin total shortfall tracking');
  
  // Check employee notifications
  fileContains(widgetPath, 'workDuration?.isMinimumMet', 'Employee minimum duration notifications');
  fileContains(widgetPath, 'shortfall', 'Employee shortfall notifications');
  
  // Check status tracking
  const modelPath = path.join(__dirname, 'backend/src/models/Attendance.js');
  fileContains(modelPath, 'incomplete_shift', 'Incomplete shift status tracking');
  fileContains(modelPath, 'calculateWorkDurationValidation', 'Automatic work duration validation');
};

// Main validation runner
const runValidation = () => {
  console.log('🔍 Work Duration Validation System Implementation Validator');
  console.log('================================================================');
  
  validateFileStructure();
  validateBackendImplementation();
  validateFrontendImplementation();
  validateConfiguration();
  validateKeyFeatures();
  
  // Print final results
  console.log('\n📊 Validation Results Summary:');
  console.log(`Total Checks: ${validationResults.checks.length}`);
  console.log(`✅ Passed: ${validationResults.passed}`);
  console.log(`❌ Failed: ${validationResults.failed}`);
  console.log(`Success Rate: ${((validationResults.passed / validationResults.checks.length) * 100).toFixed(1)}%`);
  
  if (validationResults.failed > 0) {
    console.log('\n🔧 Failed Checks:');
    validationResults.checks
      .filter(check => !check.passed)
      .forEach(check => {
        console.log(`- ${check.check}: ${check.message}`);
      });
  }
  
  // Save results to file
  const resultsPath = './work-duration-validation-results.json';
  fs.writeFileSync(resultsPath, JSON.stringify(validationResults, null, 2));
  console.log(`\n💾 Detailed results saved to: ${resultsPath}`);
  
  console.log('\n🎯 Implementation Status:');
  if (validationResults.failed === 0) {
    console.log('✅ All work duration validation features have been successfully implemented!');
    console.log('\n📋 Next Steps:');
    console.log('1. Start the backend server');
    console.log('2. Start the frontend development server');
    console.log('3. Test the work duration validation functionality');
    console.log('4. Verify real-time updates and notifications');
  } else {
    console.log('⚠️ Some implementation features are missing or incomplete.');
    console.log('Please review the failed checks and complete the implementation.');
  }
  
  return validationResults.failed === 0;
};

// Run the validation
if (require.main === module) {
  const isComplete = runValidation();
  process.exit(isComplete ? 0 : 1);
}

module.exports = {
  runValidation,
  validationResults
};
