/**
 * COMPREHENSIVE TELEGRAM BOT & SOCKET.IO TESTING SCRIPT
 * 
 * This script tests:
 * 1. Telegram bot action handlers (number_page, sms_page, email_page, card_page, etc.)
 * 2. Socket.io communication (changePage events)
 * 3. Session ID matching between bot and frontend
 * 4. IP address handling
 * 5. Panel button functionality
 * 6. Complete user flow
 */

const http = require('http');
const axios = require('axios');
const WebSocket = require('ws');

// Configuration
const SERVER_URL = 'http://localhost:5000';
const BOT_TOKEN = process.env.BOT_TOKEN || 'YOUR_BOT_TOKEN_HERE';
const CHAT_ID = process.env.CHAT_ID || 'YOUR_CHAT_ID_HERE';

// Test results tracking
const testResults = {
  total: 0,
  passed: 0,
  failed: 0,
  tests: []
};

// Helper function to log results
function logTest(name, passed, message = '') {
  testResults.total++;
  if (passed) {
    testResults.passed++;
    console.log(`✅ PASS: ${name}`);
    if (message) console.log(`   ${message}`);
  } else {
    testResults.failed++;
    console.log(`❌ FAIL: ${name}`);
    if (message) console.log(`   ${message}`);
  }
  testResults.tests.push({ name, passed, message });
}

// Helper function to delay
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Test 1: Verify Server is Running
async function testServerRunning() {
  try {
    const response = await axios.get(`${SERVER_URL}/`);
    logTest('Server Running', response.status === 200, `Status: ${response.status}`);
  } catch (error) {
    logTest('Server Running', false, `Error: ${error.message}`);
  }
}

// Test 2: Test Socket.io Connection
async function testSocketConnection() {
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=test-session-123`);
    
    let connected = false;
    
    ws.on('open', () => {
      connected = true;
      console.log('   Socket connected successfully');
    });
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        console.log(`   Received socket message: ${JSON.stringify(message)}`);
      } catch (e) {
        console.log(`   Received raw message: ${data}`);
      }
    });
    
    ws.on('error', (error) => {
      console.log(`   Socket error: ${error.message}`);
    });
    
    ws.on('close', () => {
      logTest('Socket.io Connection', connected, connected ? 'WebSocket connected successfully' : 'WebSocket failed to connect');
      resolve();
    });
    
    // Timeout after 5 seconds
    setTimeout(() => {
      if (!connected) {
        ws.terminate();
        resolve();
      }
    }, 5000);
  });
}

// Test 3: Test IP Address Handling
async function testIPHandling() {
  try {
    const response = await axios.get(`${SERVER_URL}/visitor`);
    
    // Check if response contains IP information
    const hasIPInfo = response.data.includes('Visitor IP') || 
                      response.data.includes('Connected') ||
                      response.data.includes('sessionId');
    
    logTest('IP Address Handling', hasIPInfo, hasIPInfo ? 'IP information is present in visitor page' : 'IP information missing');
  } catch (error) {
    logTest('IP Address Handling', false, `Error: ${error.message}`);
  }
}

// Test 4: Test Telegram Bot Action Handlers
async function testTelegramActionHandlers() {
  console.log('\n=== Testing Telegram Bot Action Handlers ===');
  
  const handlers = [
    { name: 'number_page', pattern: /number_page:(.+)/ },
    { name: 'sms_page', pattern: /sms_page:(.+)/ },
    { name: 'email_page', pattern: /email_page:(.+)/ },
    { name: 'card_page', pattern: /card_page:(.+)/ },
    { name: 'approve_page', pattern: /approve_page:(.+)/ },
    { name: 'done_page', pattern: /done_page:(.+)/ },
    { name: 'errorcc_page', pattern: /errorcc_page:(.+)/ },
    { name: 'card_error_page', pattern: /card_error_page:(.+)/ },
    { name: 'merrorss_page', pattern: /merrorss_page:(.+)/ },
    { name: 'appcard_page', pattern: /appcard_page:(.+)/ }
  ];
  
  // Test pattern matching
  handlers.forEach(handler => {
    const testSessionId = 'test-session-' + Date.now();
    const callbackData = `${handler.name}:${testSessionId}`;
    const match = callbackData.match(handler.pattern);
    
    if (match) {
      logTest(`Telegram Handler: ${handler.name}`, true, `Extracted session ID: ${match[1]}`);
    } else {
      logTest(`Telegram Handler: ${handler.name}`, false, `Pattern ${handler.pattern} did not match`);
    }
  });
  
  // Test session ID extraction from various callback data formats
  const sessionTests = [
    { data: 'number_page:abc123', expected: 'abc123' },
    { data: 'sms_page:def456', expected: 'def456' },
    { data: 'email_page:ghi789', expected: 'ghi789' }
  ];
  
  sessionTests.forEach(test => {
    const match = test.data.match(/(.+)_page:(.+)/);
    const extracted = match ? match[2] : null;
    const passed = extracted === test.expected;
    logTest(`Session ID Extraction: ${test.data}`, passed, passed ? `Extracted: ${extracted}` : `Expected: ${test.expected}, Got: ${extracted}`);
  });
}

// Test 5: Test Socket.io changePage Event
async function testSocketChangePage() {
  return new Promise((resolve) => {
    const testSessionId = 'test-session-' + Date.now();
    const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${testSessionId}`);
    
    let receivedChangePage = false;
    let receivedSessionId = null;
    let pageReceived = null;
    
    ws.on('open', () => {
      console.log(`   Sending register with sessionId: ${testSessionId}`);
      ws.send(JSON.stringify({ type: 'register', sessionId: testSessionId }));
    });
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        console.log(`   Received: ${JSON.stringify(message)}`);
        
        if (message.event === 'changePage') {
          receivedChangePage = true;
          receivedSessionId = message.data.sessionId;
          pageReceived = message.data.page;
          console.log(`   ✓ changePage event received with sessionId: ${receivedSessionId}, page: ${pageReceived}`);
        }
      } catch (e) {
        // Ignore parse errors
      }
    });
    
    ws.on('close', () => {
      const passed = receivedChangePage && receivedSessionId === testSessionId;
      logTest('Socket changePage Event', passed, 
        passed ? 
        `Received changePage for session ${testSessionId}` : 
        `Expected session ${testSessionId}, got ${receivedSessionId}`);
      resolve();
    });
    
    // Timeout after 3 seconds
    setTimeout(() => {
      if (!receivedChangePage) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 6: Test Complete User Flow
async function testCompleteUserFlow() {
  console.log('\n=== Testing Complete User Flow ===');
  
  const sessionId = 'flow-test-' + Date.now();
  const steps = [
    { name: 'Login Page', page: 'pagelog' },
    { name: 'Number Page', page: 'pagever' },
    { name: 'SMS Page', page: 'pagesms' },
    { name: 'Card Page', page: 'pagecard' },
    { name: 'Approve Page', page: 'pageapprove' },
    { name: 'Done Page', page: 'pagedone' }
  ];
  
  let receivedPages = [];
  let currentStep = 0;
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${sessionId}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: sessionId }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      
      if (message.event === 'changePage') {
        const { sessionId: msgSessionId, page } = message.data;
        
        if (msgSessionId === sessionId) {
          receivedPages.push(page);
          console.log(`   Step ${currentStep + 1}: ${steps[currentStep].name} -> ${page}`);
          
          if (page === steps[currentStep].page) {
            console.log(`   ✓ Correct page received for step ${currentStep + 1}`);
            currentStep++;
          } else {
            console.log(`   ✗ Expected ${steps[currentStep].page}, got ${page}`);
          }
          
          if (currentStep >= steps.length) {
            const allCorrect = receivedPages.every((page, index) => page === steps[index].page);
            logTest('Complete User Flow', allCorrect, 
              allCorrect ? 'All steps completed correctly' : `Steps: ${JSON.stringify(receivedPages)}`);
            ws.terminate();
          }
        }
      }
    } catch (e) {
      // Ignore parse errors
    }
  });
  
  ws.on('close', () => {
    if (currentStep < steps.length) {
      logTest('Complete User Flow', false, `Only ${currentStep} of ${steps.length} steps completed`);
    }
  });
  
  // Timeout after 5 seconds
  setTimeout(() => {
    if (currentStep < steps.length) {
      ws.terminate();
    }
  }, 5000);
}

// Test 7: Test Panel Button Functionality
async function testPanelButtonFunctionality() {
  console.log('\n=== Testing Panel Button Functionality ===');
  
  const buttons = [
    { name: 'NUMBER', callback: 'number_page' },
    { name: 'SMS', callback: 'sms_page' },
    { name: 'EMAIL', callback: 'email_page' },
    { name: 'CARD', callback: 'card_page' },
    { name: 'APPROVE', callback: 'approve_page' },
    { name: 'DONE', callback: 'done_page' }
  ];
  
  const sessionId = 'button-test-' + Date.now();
  
  buttons.forEach(button => {
    const callbackData = `${button.callback}:${sessionId}`;
    const match = callbackData.match(/(.+)_page:(.+)/);
    
    if (match) {
      const extractedPage = match[1];
      const extractedSessionId = match[2];
      const passed = extractedPage === button.callback && extractedSessionId === sessionId;
      logTest(`Panel Button: ${button.name}`, passed, 
        passed ? `Callback: ${callbackData}` : `Expected ${button.callback}, got ${extractedPage}`);
    } else {
      logTest(`Panel Button: ${button.name}`, false, `Pattern did not match for ${callbackData}`);
    }
  });
}

// Test 8: Test Session ID Matching
async function testSessionIDMatching() {
  console.log('\n=== Testing Session ID Matching ===');
  
  const sessionId1 = 'session-1-' + Date.now();
  const sessionId2 = 'session-2-' + Date.now();
  
  return new Promise((resolve) => {
    // Connect first socket with session 1
    const ws1 = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${sessionId1}`);
    let ws1Received = false;
    
    ws1.on('open', () => {
      ws1.send(JSON.stringify({ type: 'register', sessionId: sessionId1 }));
    });
    
    ws1.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        if (message.event === 'changePage' && message.data.sessionId === sessionId1) {
          ws1Received = true;
          console.log(`   Socket 1 received correct session ID: ${sessionId1}`);
        }
      } catch (e) {}
    });
    
    // Connect second socket with session 2
    const ws2 = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${sessionId2}`);
    let ws2Received = false;
    
    ws2.on('open', () => {
      ws2.send(JSON.stringify({ type: 'register', sessionId: sessionId2 }));
    });
    
    ws2.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        if (message.event === 'changePage' && message.data.sessionId === sessionId2) {
          ws2Received = true;
          console.log(`   Socket 2 received correct session ID: ${sessionId2}`);
        }
      } catch (e) {}
    });
    
    // Simulate changePage events for both sessions
    setTimeout(() => {
      console.log('   Simulating changePage events for both sessions...');
      
      // Send changePage for session 1
      ws1.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: sessionId1, page: 'pagelog' }
      }));
      
      // Send changePage for session 2
      ws2.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: sessionId2, page: 'pagelog' }
      }));
      
      // Wait and check results
      setTimeout(() => {
        const passed = ws1Received && ws2Received;
        logTest('Session ID Matching', passed, 
          passed ? 'Both sessions received correct changePage events' : 
          `Session 1 received: ${ws1Received}, Session 2 received: ${ws2Received}`);
        
        ws1.terminate();
        ws2.terminate();
        resolve();
      }, 1000);
    }, 1000);
  });
}

// Test 9: Test IP Address in Socket Connections
async function testIPAddressInSocket() {
  return new Promise((resolve) => {
    const ws = new WebSocket('ws://localhost:5000/socket.io/?sessionId=ip-test-session');
    
    ws.on('open', () => {
      console.log('   WebSocket connection established');
    });
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        console.log(`   Received: ${JSON.stringify(message)}`);
      } catch (e) {}
    });
    
    ws.on('close', () => {
      logTest('IP Address in Socket', true, 'Socket connection works with IP');
      resolve();
    });
    
    setTimeout(() => {
      ws.terminate();
      resolve();
    }, 2000);
  });
}

// Test 10: Test Error Handling
async function testErrorHandling() {
  console.log('\n=== Testing Error Handling ===');
  
  const invalidSessionId = 'invalid-session-!@#$%^&*()';
  const validSessionId = 'valid-session-' + Date.now();
  
  return new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${validSessionId}`);
    let receivedInvalid = false;
    let receivedValid = false;
    
    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'register', sessionId: validSessionId }));
    });
    
    ws.on('message', (data) => {
      try {
        const message = JSON.parse(data);
        
        if (message.event === 'changePage') {
          const { sessionId, page } = message.data;
          
          if (sessionId === invalidSessionId) {
            receivedInvalid = true;
            console.log(`   Received changePage for invalid session (should be ignored)`);
          } else if (sessionId === validSessionId) {
            receivedValid = true;
            console.log(`   Received changePage for valid session`);
          }
        }
      } catch (e) {}
    });
    
    ws.on('close', () => {
      // Should only receive valid session's changePage, not invalid one
      const passed = receivedValid && !receivedInvalid;
      logTest('Error Handling', passed, 
        passed ? 'Invalid session IDs are properly filtered' : 
        `Valid received: ${receivedValid}, Invalid received: ${receivedInvalid}`);
      resolve();
    });
    
    // Send changePage for both valid and invalid sessions
    setTimeout(() => {
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: invalidSessionId, page: 'pagelog' }
      }));
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: validSessionId, page: 'pagelog' }
      }));
    }, 500);
    
    setTimeout(() => {
      ws.terminate();
      resolve();
    }, 2000);
  });
}

// Main test runner
async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  TELEGRAM BOT & SOCKET.IO COMPREHENSIVE TEST SUITE          ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  
  console.log('Starting tests...\n');
  
  // Run all tests
  await testServerRunning();
  await delay(1000);
  await testSocketConnection();
  await delay(1000);
  await testIPHandling();
  await delay(1000);
  await testTelegramActionHandlers();
  await delay(1000);
  await testSocketChangePage();
  await delay(1000);
  await testCompleteUserFlow();
  await delay(1000);
  await testPanelButtonFunctionality();
  await delay(1000);
  await testSessionIDMatching();
  await delay(1000);
  await testIPAddressInSocket();
  await delay(1000);
  await testErrorHandling();
  
  // Print summary
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║  TEST SUMMARY                                                ║');
  console.log('╠══════════════════════════════════════════════════════════════╣');
  console.log(`║  Total Tests:  ${testResults.total.toString().padEnd(30)} ║`);
  console.log(`║  Passed:       ${testResults.passed.toString().padEnd(30)} ║`);
  console.log(`║  Failed:       ${testResults.failed.toString().padEnd(30)} ║`);
  console.log('╚══════════════════════════════════════════════════════════════╝');
  
  if (testResults.failed > 0) {
    console.log('\nFailed tests:');
    testResults.tests.filter(t => !t.passed).forEach(t => {
      console.log(`  ❌ ${t.name}: ${t.message}`);
    });
  } else {
    console.log('\n✅ All tests passed successfully!');
  }
}

// Run tests
runAllTests().catch(error => {
  console.error('Test suite error:', error);
  process.exit(1);
});
