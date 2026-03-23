#!/usr/bin/env node

/**
 * API Setup Verification Script
 * 
 * This script verifies that the API configuration is properly set up
 * for both development and production environments.
 */

const fs = require('fs');
const path = require('path');

// ANSI color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, 'green');
}

function logWarning(message) {
  log(`⚠️  ${message}`, 'yellow');
}

function logError(message) {
  log(`❌ ${message}`, 'red');
}

function logInfo(message) {
  log(`ℹ️  ${message}`, 'blue');
}

function logHeader(message) {
  log(`\n${colors.bright}${colors.cyan}${message}${colors.reset}`);
  log('='.repeat(message.length), 'cyan');
}

// Read and parse environment files
function readEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  
  const content = fs.readFileSync(filePath, 'utf8');
  const env = {};
  
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...values] = trimmed.split('=');
      if (key && values.length > 0) {
        env[key.trim()] = values.join('=').trim();
      }
    }
  });
  
  return env;
}

// Check package.json proxy configuration
function checkPackageProxy() {
  const packagePath = path.join(__dirname, '../package.json');
  
  if (!fs.existsSync(packagePath)) {
    logError('package.json not found');
    return false;
  }
  
  const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  const proxy = packageJson.proxy;
  
  if (proxy) {
    logInfo(`Found proxy configuration: ${proxy}`);
    return proxy;
  }
  
  logWarning('No proxy configuration found in package.json');
  return null;
}

// Main verification function
function runVerification() {
  logHeader('API Configuration Verification');
  log('This script verifies your API setup for development and production\n');
  
  // Check package.json proxy
  const proxy = checkPackageProxy();
  
  // Define expected configurations
  const devExpectedConfigs = {
    'REACT_APP_BYPASS_AUTH': {
      required: false,
      validValues: ['true', 'false'],
      description: 'Authentication bypass (development)'
    },
    'REACT_APP_API_URL': {
      required: false,
      description: 'API base URL (development)'
    },
    'REACT_APP_ENV': {
      required: true,
      validValues: ['development'],
      description: 'Environment identifier'
    },
    'REACT_APP_DEBUG_API': {
      required: false,
      validValues: ['true', 'false'],
      description: 'API debug mode'
    }
  };
  
  const prodExpectedConfigs = {
    'REACT_APP_BYPASS_AUTH': {
      required: true,
      validValues: ['false'],
      description: 'Authentication bypass (production)'
    },
    'REACT_APP_API_URL': {
      required: true,
      description: 'API base URL (production)'
    },
    'REACT_APP_ENV': {
      required: true,
      validValues: ['production'],
      description: 'Environment identifier'
    },
    'REACT_APP_DEBUG_API': {
      required: true,
      validValues: ['false'],
      description: 'API debug mode'
    }
  };
  
  // Read environment files
  const devEnvPath = path.join(__dirname, '../.env.development');
  const prodEnvPath = path.join(__dirname, '../.env.production');
  
  const devEnv = readEnvFile(devEnvPath) || {};
  const prodEnv = readEnvFile(prodEnvPath) || {};
  
  // Verify development environment
  logHeader('Verifying Development Environment');
  let devValid = true;
  
  Object.entries(devExpectedConfigs).forEach(([key, config]) => {
    const value = devEnv[key];
    const { required, validValues, description } = config;
    
    log(`\n📋 ${description}:`, 'blue');
    log(`   Variable: ${key}`);
    log(`   Value: ${value || 'Not set'}`);
    
    if (required && !value) {
      logError(`   Required variable ${key} is not set`);
      devValid = false;
      return;
    }
    
    if (validValues && value && !validValues.includes(value)) {
      logError(`   Invalid value for ${key}. Expected: ${validValues.join(', ')}`);
      devValid = false;
      return;
    }
    
    if (value) {
      logSuccess(`   ${key} is properly configured`);
    }
  });
  
  // Verify production environment
  logHeader('Verifying Production Environment');
  let prodValid = true;
  
  Object.entries(prodExpectedConfigs).forEach(([key, config]) => {
    const value = prodEnv[key];
    const { required, validValues, description } = config;
    
    log(`\n📋 ${description}:`, 'blue');
    log(`   Variable: ${key}`);
    log(`   Value: ${value || 'Not set'}`);
    
    if (required && !value) {
      logError(`   Required variable ${key} is not set`);
      prodValid = false;
      return;
    }
    
    if (validValues && value && !validValues.includes(value)) {
      logError(`   Invalid value for ${key}. Expected: ${validValues.join(', ')}`);
      prodValid = false;
      return;
    }
    
    if (value) {
      logSuccess(`   ${key} is properly configured`);
    }
  });
  
  // Check for conflicts
  logHeader('Checking for Configuration Conflicts');
  let conflicts = [];
  
  // Check if both environments have absolute URLs
  if (devEnv.REACT_APP_API_URL && !devEnv.REACT_APP_API_URL.startsWith('/')) {
    if (proxy) {
      conflicts.push({
        type: 'proxy-conflict',
        message: 'Development has absolute API URL but proxy is also configured',
        solution: 'Either remove proxy from package.json or set REACT_APP_API_URL to empty in development'
      });
    }
  }
  
  // Check if production has relative URL
  if (prodEnv.REACT_APP_API_URL && prodEnv.REACT_APP_API_URL.startsWith('/')) {
    conflicts.push({
      type: 'production-relative',
      message: 'Production is using relative URL',
      solution: 'Set REACT_APP_API_URL to absolute URL in production'
    });
  }
  
  // Check if production API URL is placeholder
  if (prodEnv.REACT_APP_API_URL && prodEnv.REACT_APP_API_URL.includes('yourdomain.com')) {
    conflicts.push({
      type: 'placeholder',
      message: 'Production API URL is still a placeholder',
      solution: 'Update REACT_APP_API_URL to your actual production API URL'
    });
  }
  
  if (conflicts.length === 0) {
    logSuccess('No configuration conflicts detected');
  } else {
    logWarning(`Found ${conflicts.length} configuration conflicts:`);
    conflicts.forEach((conflict, index) => {
      log(`\n${index + 1}. ${conflict.message}`, 'yellow');
      log(`   Solution: ${conflict.solution}`, 'blue');
    });
  }
  
  // Generate recommendations
  logHeader('Setup Recommendations');
  const recommendations = [];
  
  // Development recommendations
  if (devEnv.REACT_APP_API_URL && !devEnv.REACT_APP_API_URL.startsWith('/')) {
    recommendations.push({
      env: 'development',
      type: 'best-practice',
      message: 'Consider using relative URL with proxy for development',
      action: 'Set REACT_APP_API_URL to empty and use proxy configuration'
    });
  }
  
  if (!devEnv.REACT_APP_DEBUG_API) {
    recommendations.push({
      env: 'development',
      type: 'debugging',
      message: 'Enable API debugging in development',
      action: 'Set REACT_APP_DEBUG_API=true'
    });
  }
  
  // Production recommendations
  if (!prodEnv.REACT_APP_API_URL) {
    recommendations.push({
      env: 'production',
      type: 'required',
      message: 'Production API URL is required',
      action: 'Set REACT_APP_API_URL to your production API URL'
    });
  }
  
  if (prodEnv.REACT_APP_DEBUG_API === 'true') {
    recommendations.push({
      env: 'production',
      type: 'security',
      message: 'Debug mode should be disabled in production',
      action: 'Set REACT_APP_DEBUG_API=false'
    });
  }
  
  if (recommendations.length === 0) {
    logSuccess('No additional recommendations - setup looks good!');
  } else {
    logInfo(`Found ${recommendations.length} recommendations:`);
    recommendations.forEach((rec, index) => {
      log(`\n${index + 1}. [${rec.env.toUpperCase()}] ${rec.message}`, 'cyan');
      log(`   Action: ${rec.action}`, 'blue');
    });
  }
  
  // Final summary
  logHeader('Verification Summary');
  
  const allValid = devValid && prodValid && conflicts.length === 0;
  
  if (allValid) {
    logSuccess('🎉 API configuration is properly set up!');
    log('Your application should work correctly in both environments.');
  } else {
    logWarning('⚠️  API configuration needs attention');
    log('Please address the issues listed above for optimal functionality.');
  }
  
  log('\nNext steps:');
  log('1. Restart your development server after making changes');
  log('2. Test API connectivity in both environments');
  log('3. Monitor console for API configuration debug information');
  
  return allValid;
}

// Run the verification
if (require.main === module) {
  const success = runVerification();
  process.exit(success ? 0 : 1);
}

module.exports = { runVerification };
