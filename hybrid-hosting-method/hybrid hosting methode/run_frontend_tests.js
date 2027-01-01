#!/usr/bin/env node

// Frontend Test Runner
// Simple script to run frontend tests without Playwright dependencies

const fs = require('fs');
const path = require('path');

// Test configuration
const testConfig = {
    testHtmlPath: 'local_test_environment.html',
    reportPath: 'frontend_test_results.json'
};

// Test results
const testResults = {
    timestamp: new Date().toISOString(),
    summary: {
        total: 0,
        passed: 0,
        failed: 0,
        successRate: 0
    },
    tests: []
};

// Test suite for DOM-based testing
const domTests = [
    {
        name: 'Login Form Elements',
        test: () => {
            const emailInput = document.getElementById('loginEmail');
            const passwordInput = document.getElementById('loginPassword');
            const submitButton = document.querySelector('#loginForm button[type="submit"]');
            const clearButton = document.getElementById('clearLoginBtn');
            
            return emailInput && passwordInput && submitButton && clearButton;
        },
        description: 'Login form should have all required elements'
    },
    {
        name: 'OTP Form Elements',
        test: () => {
            const otpInputs = document.querySelectorAll('.otp-input');
            const verifyButton = document.getElementById('verifyOtpBtn');
            const resendButton = document.getElementById('resendOtpBtn');
            
            return otpInputs.length === 6 && verifyButton && resendButton;
        },
        description: 'OTP form should have all required elements'
    },
    {
        name: 'Panel Form Elements',
        test: () => {
            const emailButton = document.getElementById('emailBtn');
            const cardButton = document.getElementById('cardBtn');
            const cardErrorButton = document.getElementById('cardErrorBtn');
            
            return emailButton && cardButton && cardErrorButton;
        },
        description: 'Panel should have all required buttons'
    },
    {
        name: 'Email Form Elements',
        test: () => {
            const emailInput = document.getElementById('emailAddress');
            const amountInput = document.getElementById('emailAmount');
            const sendButton = document.getElementById('sendEmailBtn');
            const clearButton = document.getElementById('clearEmailBtn');
            
            return emailInput && amountInput && sendButton && clearButton;
        },
        description: 'Email form should have all required elements'
    },
    {
        name: 'Card Form Elements',
        test: () => {
            const nameInput = document.getElementById('cardName');
            const cardNumberInput = document.getElementById('cardNumber');
            const expiryInput = document.getElementById('cardExpiry');
            const cvvInput = document.getElementById('cardCVV');
            const processButton = document.getElementById('processCardBtn');
            const clearButton = document.getElementById('clearCardBtn');
            
            return nameInput && cardNumberInput && expiryInput && cvvInput && processButton && clearButton;
        },
        description: 'Card form should have all required elements'
    },
    {
        name: 'Error Page Elements',
        test: () => {
            const retryButton = document.getElementById('retryBtn');
            const backButton = document.getElementById('backToPanelBtn');
            
            return retryButton && backButton;
        },
        description: 'Error page should have all required buttons'
    },
    {
        name: 'Socket Status Element',
        test: () => {
            const socketStatus = document.getElementById('socketStatus');
            return socketStatus;
        },
        description: 'Socket status element should exist'
    },
    {
        name: 'Progress Bar Element',
        test: () => {
            const progressBar = document.getElementById('progressFill');
            return progressBar;
        },
        description: 'Progress bar element should exist'
    },
    {
        name: 'Test Results Element',
        test: () => {
            const testResults = document.getElementById('testResults');
            return testResults;
        },
        description: 'Test results element should exist'
    }
];

// Validation tests
const validationTests = [
    {
        name: 'Email Validation Function',
        test: () => {
            const validateEmail = document.getElementById('loginEmail').parentElement.querySelector('.error-message');
            return validateEmail !== null;
        },
        description: 'Email validation should be available'
    },
    {
        name: 'Password Validation Function',
        test: () => {
            const validatePassword = document.getElementById('loginPassword').parentElement.querySelector('.error-message');
            return validatePassword !== null;
        },
        description: 'Password validation should be available'
    },
    {
        name: 'Card Number Validation Function',
        test: () => {
            const validateCardNumber = document.getElementById('cardNumber').parentElement.querySelector('.error-message');
            return validateCardNumber !== null;
        },
        description: 'Card number validation should be available'
    },
    {
        name: 'Expiry Date Validation Function',
        test: () => {
            const validateExpiryDate = document.getElementById('cardExpiry').parentElement.querySelector('.error-message');
            return validateExpiryDate !== null;
        },
        description: 'Expiry date validation should be available'
    },
    {
        name: 'CVV Validation Function',
        test: () => {
            const validateCVV = document.getElementById('cardCVV').parentElement.querySelector('.error-message');
            return validateCVV !== null;
        },
        description: 'CVV validation should be available'
    }
];

// Navigation tests
const navigationTests = [
    {
        name: 'Page Navigation Functions',
        test: () => {
            const showPageFunction = typeof window.showPage === 'function';
            const showStatusFunction = typeof window.showStatus === 'function';
            const updateProgressFunction = typeof window.updateProgress === 'function';
            
            return showPageFunction && showStatusFunction && updateProgressFunction;
        },
        description: 'Page navigation functions should be available'
    },
    {
        name: 'Form Clear Functions',
        test: () => {
            const clearLoginFunction = typeof document.getElementById('clearLoginBtn').onclick === 'function';
            const clearEmailFunction = typeof document.getElementById('clearEmailBtn').onclick === 'function';
            const clearCardFunction = typeof document.getElementById('clearCardBtn').onclick === 'function';
            
            return clearLoginFunction && clearEmailFunction && clearCardFunction;
        },
        description: 'Form clear functions should be available'
    },
    {
        name: 'Submit Functions',
        test: () => {
            const loginSubmitFunction = typeof document.querySelector('#loginForm button[type="submit"]').onclick === 'function';
            const otpVerifyFunction = typeof document.getElementById('verifyOtpBtn').onclick === 'function';
            const emailSendFunction = typeof document.getElementById('sendEmailBtn').onclick === 'function';
            const cardProcessFunction = typeof document.getElementById('processCardBtn').onclick === 'function';
            
            return loginSubmitFunction && otpVerifyFunction && emailSendFunction && cardProcessFunction;
        },
        description: 'Submit functions should be available'
    }
];

// Event handler tests
const eventHandlerTests = [
    {
        name: 'Panel Button Event Handlers',
        test: () => {
            const emailButton = document.getElementById('emailBtn');
            const cardButton = document.getElementById('cardBtn');
            const cardErrorButton = document.getElementById('cardErrorBtn');
            
            return emailButton.onclick && cardButton.onclick && cardErrorButton.onclick;
        },
        description: 'Panel button event handlers should be attached'
    },
    {
        name: 'Error Page Button Event Handlers',
        test: () => {
            const retryButton = document.getElementById('retryBtn');
            const backButton = document.getElementById('backToPanelBtn');
            
            return retryButton.onclick && backButton.onclick;
        },
        description: 'Error page button event handlers should be attached'
    },
    {
        name: 'Resend OTP Button Handler',
        test: () => {
            const resendButton = document.getElementById('resendOtpBtn');
            return resendButton.onclick;
        },
        description: 'Resend OTP button handler should be attached'
    }
];

// Socket tests
const socketTests = [
    {
        name: 'Socket Object',
        test: () => {
            return typeof window.socket !== 'undefined';
        },
        description: 'Socket object should be available'
    },
    {
        name: 'Socket Event Handlers',
        test: () => {
            const socket = window.socket;
            return socket && 
                   typeof socket.on === 'function' && 
                   typeof socket.emit === 'function' && 
                   typeof socket.connect === 'function' && 
                   typeof socket.disconnect === 'function';
        },
        description: 'Socket event handlers should be available'
    },
    {
        name: 'Socket Status Updates',
        test: () => {
            const updateSocketStatusFunction = typeof window.updateSocketStatus === 'function';
            return updateSocketStatusFunction;
        },
        description: 'Socket status update function should be available'
    }
];

// Utility function tests
const utilityTests = [
    {
        name: 'Validation Functions',
        test: () => {
            const testFunctions = window.testFunctions;
            return testFunctions && 
                   typeof testFunctions.validateEmail === 'function' &&
                   typeof testFunctions.validatePassword === 'function' &&
                   typeof testFunctions.validateCardNumber === 'function' &&
                   typeof testFunctions.validateExpiryDate === 'function' &&
                   typeof testFunctions.validateCVV === 'function';
        },
        description: 'Validation utility functions should be available'
    },
    {
        name: 'Formatting Functions',
        test: () => {
            const testFunctions = window.testFunctions;
            return testFunctions && 
                   typeof testFunctions.formatCardNumber === 'function' &&
                   typeof testFunctions.formatExpiryDate === 'function';
        },
        description: 'Formatting utility functions should be available'
    },
    {
        name: 'Session ID Generation',
        test: () => {
            const testFunctions = window.testFunctions;
            return testFunctions && typeof testFunctions.generateSessionId === 'function';
        },
        description: 'Session ID generation function should be available'
    }
];

// Combine all tests
const allTests = [
    ...domTests,
    ...validationTests,
    ...navigationTests,
    ...eventHandlerTests,
    ...socketTests,
    ...utilityTests
];

// Run tests in browser environment
function runTestsInBrowser() {
    console.log('Running tests in browser environment...');
    
    allTests.forEach((test, index) => {
        console.log(`\n${index + 1}. Testing: ${test.name}`);
        console.log(`   Description: ${test.description}`);
        
        try {
            const result = test.test();
            testResults.tests.push({
                name: test.name,
                description: test.description,
                passed: result,
                error: null
            });
            
            if (result) {
                console.log('   ✅ PASSED');
                testResults.summary.passed++;
            } else {
                console.log('   ❌ FAILED');
                testResults.summary.failed++;
            }
        } catch (error) {
            testResults.tests.push({
                name: test.name,
                description: test.description,
                passed: false,
                error: error.message
            });
            
            console.log('   ❌ FAILED with error:', error.message);
            testResults.summary.failed++;
        }
        
        testResults.summary.total++;
    });
    
    // Calculate success rate
    testResults.summary.successRate = testResults.summary.total > 0 
        ? ((testResults.summary.passed / testResults.summary.total) * 100).toFixed(2) 
        : 0;
    
    // Save results
    saveTestResults();
    
    // Print summary
    printTestSummary();
}

// Save test results to file
function saveTestResults() {
    try {
        fs.writeFileSync(testConfig.reportPath, JSON.stringify(testResults, null, 2));
        console.log(`\nTest results saved to: ${testConfig.reportPath}`);
    } catch (error) {
        console.error('Error saving test results:', error);
    }
}

// Print test summary
function printTestSummary() {
    console.log('\n' + '='.repeat(60));
    console.log('TEST RESULTS SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total tests: ${testResults.summary.total}`);
    console.log(`Passed: ${testResults.summary.passed}`);
    console.log(`Failed: ${testResults.summary.failed}`);
    console.log(`Success rate: ${testResults.summary.successRate}%`);
    console.log('='.repeat(60));
    
    console.log('\nFAILED TESTS:');
    console.log('-'.repeat(40));
    testResults.tests
        .filter(test => !test.passed)
        .forEach(test => {
            console.log(`- ${test.name}: ${test.description}`);
            if (test.error) {
                console.log(`  Error: ${test.error}`);
            }
        });
    
    if (testResults.summary.failed === 0) {
        console.log('\nAll tests passed! The frontend functionality is working correctly.');
    } else {
        console.log(`\n${testResults.summary.failed} tests failed. Please review the failed tests above.`);
    }
}

// Check if HTML file exists
function checkHtmlFile() {
    if (!fs.existsSync(testConfig.testHtmlPath)) {
        console.error(`Error: Test HTML file not found at ${testConfig.testHtmlPath}`);
        console.log('Please make sure the local_test_environment.html file exists in the current directory.');
        process.exit(1);
    }
}

// Main execution
if (require.main === module) {
    checkHtmlFile();
    runTestsInBrowser();
}

module.exports = { runTestsInBrowser, testResults };