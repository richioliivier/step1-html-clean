// Frontend Test Script
// This script tests all frontend functionality without using live data or network calls

// Import Playwright for browser automation
const { chromium } = require('playwright');

// Test configuration
const testConfig = {
    testTimeout: 30000,
    headless: true,
    viewport: { width: 1280, height: 720 },
    baseUrl: 'file:///C:/Users/ASUS TUF/Documents/project/hybrid hosting methode/local_test_environment.html'
};

// Test results storage
const testResults = {
    passed: 0,
    failed: 0,
    total: 0,
    tests: []
};

// Test suite
const testSuite = {
    // Form Validation Tests
    'Email Validation': {
        test: async (page) => {
            await page.fill('#loginEmail', 'invalid-email');
            await page.click('#loginForm button[type="submit"]');
            
            const hasError = await page.$('#emailError.show');
            return hasError !== null;
        },
        expected: true,
        description: 'Should show error for invalid email format'
    },
    
    'Valid Email Validation': {
        test: async (page) => {
            await page.fill('#loginEmail', 'test@example.com');
            await page.fill('#loginPassword', 'password123');
            
            const hasError = await page.$('#emailError.show');
            return hasError === null;
        },
        expected: true,
        description: 'Should not show error for valid email format'
    },
    
    'Password Validation': {
        test: async (page) => {
            await page.fill('#loginEmail', 'test@example.com');
            await page.fill('#loginPassword', 'short');
            await page.click('#loginForm button[type="submit"]');
            
            const hasError = await page.$('#passwordError.show');
            return hasError !== null;
        },
        expected: true,
        description: 'Should show error for password less than 8 characters'
    },
    
    'Valid Password Validation': {
        test: async (page) => {
            await page.fill('#loginEmail', 'test@example.com');
            await page.fill('#loginPassword', 'password123');
            
            const hasError = await page.$('#passwordError.show');
            return hasError === null;
        },
        expected: true,
        description: 'Should not show error for valid password'
    },
    
    'Card Number Validation': {
        test: async (page) => {
            // Go to card form
            await page.click('#cardBtn');
            await page.fill('#cardNumber', '1234');
            await page.click('#processCardBtn');
            
            const hasError = await page.$('#cardNumberError.show');
            return hasError !== null;
        },
        expected: true,
        description: 'Should show error for invalid card number'
    },
    
    'Valid Card Number Validation': {
        test: async (page) => {
            await page.fill('#cardNumber', '4111111111111111');
            await page.fill('#cardName', 'Test User');
            await page.fill('#cardExpiry', '12/25');
            await page.fill('#cardCVV', '123');
            
            const hasError = await page.$('#cardNumberError.show');
            return hasError === null;
        },
        expected: true,
        description: 'Should not show error for valid card number'
    },
    
    'Expiry Date Validation': {
        test: async (page) => {
            await page.fill('#cardExpiry', '13/25');
            await page.click('#processCardBtn');
            
            const hasError = await page.$('#cardExpiryError.show');
            return hasError !== null;
        },
        expected: true,
        description: 'Should show error for invalid expiry date'
    },
    
    'Valid Expiry Date Validation': {
        test: async (page) => {
            await page.fill('#cardExpiry', '12/25');
            
            const hasError = await page.$('#cardExpiryError.show');
            return hasError === null;
        },
        expected: true,
        description: 'Should not show error for valid expiry date'
    },
    
    'CVV Validation': {
        test: async (page) => {
            await page.fill('#cardCVV', '12');
            await page.click('#processCardBtn');
            
            const hasError = await page.$('#cardCVVError.show');
            return hasError !== null;
        },
        expected: true,
        description: 'Should show error for invalid CVV'
    },
    
    'Valid CVV Validation': {
        test: async (page) => {
            await page.fill('#cardCVV', '123');
            
            const hasError = await page.$('#cardCVVError.show');
            return hasError === null;
        },
        expected: true,
        description: 'Should not show error for valid CVV'
    },
    
    // Page Navigation Tests
    'Login to OTP Page Navigation': {
        test: async (page) => {
            await page.fill('#loginEmail', 'test@example.com');
            await page.fill('#loginPassword', 'password123');
            await page.click('#loginForm button[type="submit"]');
            
            await page.waitForTimeout(1500); // Wait for navigation
            
            const otpPageVisible = await page.$('#otpPage.active');
            return otpPageVisible !== null;
        },
        expected: true,
        description: 'Should navigate to OTP page after login'
    },
    
    'OTP to Panel Page Navigation': {
        test: async (page) => {
            // Fill OTP
            for (let i = 0; i < 6; i++) {
                await page.fill(`#otp${i}`, '1');
            }
            await page.click('#verifyOtpBtn');
            
            await page.waitForTimeout(1500); // Wait for navigation
            
            const panelPageVisible = await page.$('#panelPage.active');
            return panelPageVisible !== null;
        },
        expected: true,
        description: 'Should navigate to panel page after OTP verification'
    },
    
    'Panel to Email Form Navigation': {
        test: async (page) => {
            await page.click('#emailBtn');
            
            const emailFormVisible = await page.$('#emailForm[style*="display: block"]');
            return emailFormVisible !== null;
        },
        expected: true,
        description: 'Should show email form when email button is clicked'
    },
    
    'Panel to Card Form Navigation': {
        test: async (page) => {
            await page.click('#cardBtn');
            
            const cardFormVisible = await page.$('#cardForm[style*="display: block"]');
            return cardFormVisible !== null;
        },
        expected: true,
        description: 'Should show card form when card button is clicked'
    },
    
    'Panel to Error Page Navigation': {
        test: async (page) => {
            await page.click('#cardErrorBtn');
            
            const errorPageVisible = await page.$('#errorPage[style*="display: block"]');
            return errorPageVisible !== null;
        },
        expected: true,
        description: 'Should show error page when card error button is clicked'
    },
    
    'Error Page to Card Form Navigation': {
        test: async (page) => {
            await page.click('#retryBtn');
            
            const cardFormVisible = await page.$('#cardForm[style*="display: block"]');
            return cardFormVisible !== null;
        },
        expected: true,
        description: 'Should navigate back to card form from error page'
    },
    
    'Error Page to Panel Navigation': {
        test: async (page) => {
            await page.click('#backToPanelBtn');
            
            const panelButtonsVisible = await page.$('.panel-buttons');
            return panelButtonsVisible !== null;
        },
        expected: true,
        description: 'Should navigate back to panel from error page'
    },
    
    // Socket Event Handling Tests
    'Socket Connection Status': {
        test: async (page) => {
            const socketStatus = await page.textContent('#socketStatus');
            return socketStatus.includes('Connected');
        },
        expected: true,
        description: 'Should show socket connected status after login'
    },
    
    'Socket Disconnection': {
        test: async (page) => {
            // Simulate socket disconnection
            await page.evaluate(() => {
                if (window.socket) {
                    window.socket.disconnect();
                }
            });
            
            await page.waitForTimeout(500);
            
            const socketStatus = await page.textContent('#socketStatus');
            return socketStatus.includes('Disconnected');
        },
        expected: true,
        description: 'Should show socket disconnected status after disconnection'
    },
    
    // Button Interaction Tests
    'Login Button Click': {
        test: async (page) => {
            await page.fill('#loginEmail', 'test@example.com');
            await page.fill('#loginPassword', 'password123');
            
            // Click login button
            await page.click('#loginForm button[type="submit"]');
            
            await page.waitForTimeout(1500);
            
            // Check if we're on OTP page
            const otpPageVisible = await page.$('#otpPage.active');
            return otpPageVisible !== null;
        },
        expected: true,
        description: 'Login button should trigger navigation to OTP page'
    },
    
    'OTP Verification Button Click': {
        test: async (page) => {
            // Fill OTP
            for (let i = 0; i < 6; i++) {
                await page.fill(`#otp${i}`, '1');
            }
            
            // Click verify button
            await page.click('#verifyOtpBtn');
            
            await page.waitForTimeout(1500);
            
            // Check if we're on panel page
            const panelPageVisible = await page.$('#panelPage.active');
            return panelPageVisible !== null;
        },
        expected: true,
        description: 'OTP verify button should trigger navigation to panel page'
    },
    
    'Email Form Submit': {
        test: async (page) => {
            // Navigate to email form
            await page.click('#emailBtn');
            await page.fill('#emailAddress', 'recipient@example.com');
            await page.fill('#emailAmount', '100.00');
            
            // Click send button
            await page.click('#sendEmailBtn');
            
            await page.waitForTimeout(2000);
            
            // Check if success message is shown
            const successMessage = await page.$('.status-message.success');
            return successMessage !== null;
        },
        expected: true,
        description: 'Email form submit should show success message'
    },
    
    'Card Form Submit': {
        test: async (page) => {
            // Navigate to card form
            await page.click('#cardBtn');
            await page.fill('#cardName', 'Test User');
            await page.fill('#cardNumber', '4111111111111111');
            await page.fill('#cardExpiry', '12/25');
            await page.fill('#cardCVV', '123');
            
            // Click process button
            await page.click('#processCardBtn');
            
            await page.waitForTimeout(2000);
            
            // Check if success message is shown
            const successMessage = await page.$('.status-message.success');
            return successMessage !== null;
        },
        expected: true,
        description: 'Card form submit should show success message'
    },
    
    'Clear Form Buttons': {
        test: async (page) => {
            // Fill login form
            await page.fill('#loginEmail', 'test@example.com');
            await page.fill('#loginPassword', 'password123');
            
            // Click clear button
            await page.click('#clearLoginBtn');
            
            // Check if form is cleared
            const emailValue = await page.inputValue('#loginEmail');
            const passwordValue = await page.inputValue('#loginPassword');
            
            return emailValue === '' && passwordValue === '';
        },
        expected: true,
        description: 'Clear button should clear form fields'
    },
    
    'Card Number Formatting': {
        test: async (page) => {
            // Navigate to card form
            await page.click('#cardBtn');
            
            // Fill card number
            await page.fill('#cardNumber', '4111111111111111');
            
            // Check if it's formatted
            const cardNumberValue = await page.inputValue('#cardNumber');
            return cardNumberValue === '4111 1111 1111 1111';
        },
        expected: true,
        description: 'Card number should be automatically formatted'
    },
    
    'Expiry Date Formatting': {
        test: async (page) => {
            // Navigate to card form
            await page.click('#cardBtn');
            
            // Fill expiry date
            await page.fill('#cardExpiry', '1225');
            
            // Check if it's formatted
            const expiryValue = await page.inputValue('#cardExpiry');
            return expiryValue === '12/25';
        },
        expected: true,
        description: 'Expiry date should be automatically formatted'
    },
    
    'OTP Input Navigation': {
        test: async (page) => {
            // Fill first OTP field
            await page.fill('#otp0', '1');
            
            // Wait for auto-focus to next field
            await page.waitForTimeout(100);
            
            // Check if second field is focused
            const secondFieldFocused = await page.evaluate(() => {
                const input = document.getElementById('otp1');
                return document.activeElement === input;
            });
            
            return secondFieldFocused;
        },
        expected: true,
        description: 'OTP input should auto-navigate to next field'
    },
    
    'Progress Bar Updates': {
        test: async (page) => {
            // Navigate to email form
            await page.click('#emailBtn');
            
            // Check if progress bar is updated
            const progressValue = await page.evaluate(() => {
                const progressFill = document.getElementById('progressFill');
                return progressFill.style.width;
            });
            
            return progressValue === '25%';
        },
        expected: true,
        description: 'Progress bar should update when switching forms'
    }
};

// Helper function to run a single test
async function runTest(testName, testConfig) {
    console.log(`\nRunning test: ${testName}`);
    console.log(`Description: ${testConfig.description}`);
    
    const startTime = Date.now();
    let passed = false;
    let error = null;
    
    try {
        const browser = await chromium.launch({ 
            headless: testConfig.headless,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        
        const page = await browser.newPage();
        await page.setViewportSize(testConfig.viewport);
        
        // Navigate to test page
        await page.goto(testConfig.baseUrl, { 
            waitUntil: 'networkidle',
            timeout: 10000 
        });
        
        // Run the test
        passed = await testConfig.test(page);
        
        await browser.close();
    } catch (err) {
        error = err.message;
    }
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    // Update test results
    testResults.total++;
    const testResult = {
        name: testName,
        description: testConfig.description,
        passed: passed,
        expected: testConfig.expected,
        duration: duration,
        error: error
    };
    
    if (passed === testConfig.expected) {
        testResults.passed++;
        console.log(`✅ PASSED (${duration}ms)`);
        testResult.status = 'passed';
    } else {
        testResults.failed++;
        console.log(`❌ FAILED (${duration}ms)`);
        testResult.status = 'failed';
    }
    
    testResults.tests.push(testResult);
    
    return testResult;
}

// Helper function to run all tests
async function runAllTests() {
    console.log('Starting frontend test suite...');
    console.log(`Total tests: ${Object.keys(testSuite).length}`);
    
    // Run each test
    for (const [testName, testConfig] of Object.entries(testSuite)) {
        await runTest(testName, testConfig);
    }
    
    // Generate test report
    generateTestReport();
}

// Helper function to generate test report
function generateTestReport() {
    console.log('\n' + '='.repeat(60));
    console.log('TEST RESULTS SUMMARY');
    console.log('='.repeat(60));
    console.log(`Total tests: ${testResults.total}`);
    console.log(`Passed: ${testResults.passed}`);
    console.log(`Failed: ${testResults.failed}`);
    console.log(`Success rate: ${((testResults.passed / testResults.total) * 100).toFixed(2)}%`);
    console.log('='.repeat(60));
    
    // Print detailed results
    console.log('\nDETAILED RESULTS:');
    console.log('-'.repeat(60));
    
    testResults.tests.forEach((test, index) => {
        const status = test.status === 'passed' ? '✅' : '❌';
        console.log(`${index + 1}. ${status} ${test.name}`);
        console.log(`   Description: ${test.description}`);
        console.log(`   Duration: ${test.duration}ms`);
        
        if (test.error) {
            console.log(`   Error: ${test.error}`);
        }
        
        if (test.status === 'failed') {
            console.log(`   Expected: ${test.expected ? 'true' : 'false'}`);
            console.log(`   Actual: ${test.passed ? 'true' : 'false'}`);
        }
        
        console.log();
    });
    
    // Save test results to file
    const reportContent = {
        timestamp: new Date().toISOString(),
        summary: {
            total: testResults.total,
            passed: testResults.passed,
            failed: testResults.failed,
            successRate: ((testResults.passed / testResults.total) * 100).toFixed(2)
        },
        tests: testResults.tests
    };
    
    const fs = require('fs');
    const reportPath = 'frontend_test_report.json';
    fs.writeFileSync(reportPath, JSON.stringify(reportContent, null, 2));
    console.log(`\nDetailed test report saved to: ${reportPath}`);
    
    // Print recommendations
    console.log('\nRECOMMENDATIONS:');
    console.log('-'.repeat(60));
    
    if (testResults.failed > 0) {
        console.log('The following tests failed:');
        testResults.tests
            .filter(test => test.status === 'failed')
            .forEach(test => {
                console.log(`- ${test.name}: ${test.description}`);
            });
        console.log('\nConsider reviewing and fixing these issues.');
    } else {
        console.log('All tests passed! The frontend functionality is working correctly.');
    }
}

// Main execution
if (require.main === module) {
    runAllTests().catch(error => {
        console.error('Error running tests:', error);
        process.exit(1);
    });
}

module.exports = { runAllTests, testSuite, testResults };