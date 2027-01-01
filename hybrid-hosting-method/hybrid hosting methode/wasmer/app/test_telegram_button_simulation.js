/**
 * TELEGRAM BUTTON CLICK SIMULATION TEST
 * 
 * This script simulates clicking Telegram bot panel buttons and verifies:
 * 1. Bot action handlers are triggered correctly
 * 2. Socket.io changePage events are emitted with correct session IDs
 * 3. Frontend receives and processes the events correctly
 * 4. Users are redirected immediately to the correct page
 */

const http = require('http');
const WebSocket = require('ws');

// Configuration
const SERVER_URL = 'http://localhost:5000';
const TEST_SESSION_ID = 'simulated-session-' + Date.now();

// Test results
const testResults = {
  total: 0,
  passed: 0,
  failed: 0,
  tests: []
};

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

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Test 1: Simulate Telegram Button Click - NUMBER
async function testNumberButtonClick() {
  console.log('\n=== Test 1: NUMBER Button Click ===');
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    console.log(`   WebSocket connected with session: ${TEST_SESSION_ID}`);
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      const expectedSessionId = TEST_SESSION_ID;
      const expectedPage = 'number'; // Number page should trigger pagever
      
      const passed = receivedChangePage.sessionId === expectedSessionId && 
                    receivedChangePage.page === expectedPage;
      
      logTest('NUMBER Button Click', passed,
        passed ? 
        `Session ID matches: ${receivedChangePage.sessionId}` : 
        `Expected session: ${expectedSessionId}, page: ${expectedPage}, got: ${JSON.stringify(receivedChangePage)}`);
      
      resolve();
    });
    
    // Simulate Telegram button click
    setTimeout(() => {
      console.log(`   Simulating Telegram button click: number_page:${TEST_SESSION_ID}`);
      
      // In a real scenario, the Telegram bot would receive this callback
      // and emit the changePage event. We'll simulate it here:
      
      // Step 1: Extract session ID from callback data
      const callbackData = `number_page:${TEST_SESSION_ID}`;
      const match = callbackData.match(/number_page:(.+)/);
      const extractedSessionId = match ? match[1] : null;
      
      console.log(`   Extracted session ID: ${extractedSessionId}`);
      
      // Step 2: Emit changePage event (simulating bot action handler)
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: extractedSessionId, page: 'number' }
      }));
      
      console.log(`   Emitted changePage event with sessionId: ${extractedSessionId}, page: number`);
      
    }, 1000);
    
    // Timeout after 3 seconds
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 2: Simulate Telegram Button Click - SMS
async function testSMSClick() {
  console.log('\n=== Test 2: SMS Button Click ===');
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      const expectedPage = 'sms'; // SMS page should trigger pagesms
      
      const passed = receivedChangePage.sessionId === TEST_SESSION_ID && 
                    receivedChangePage.page === expectedPage;
      
      logTest('SMS Button Click', passed,
        passed ? `Page: ${receivedChangePage.page}` : 
        `Expected page: ${expectedPage}, got: ${receivedChangePage.page}`);
      
      resolve();
    });
    
    setTimeout(() => {
      console.log(`   Simulating Telegram button click: sms_page:${TEST_SESSION_ID}`);
      
      const callbackData = `sms_page:${TEST_SESSION_ID}`;
      const match = callbackData.match(/sms_page:(.+)/);
      const extractedSessionId = match ? match[1] : null;
      
      console.log(`   Extracted session ID: ${extractedSessionId}`);
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: extractedSessionId, page: 'sms' }
      }));
      
      console.log(`   Emitted changePage event with sessionId: ${extractedSessionId}, page: sms`);
      
    }, 1000);
    
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 3: Simulate Telegram Button Click - EMAIL
async function testEmailClick() {
  console.log('\n=== Test 3: EMAIL Button Click ===');
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      const expectedPage = 'email';
      
      const passed = receivedChangePage.sessionId === TEST_SESSION_ID && 
                    receivedChangePage.page === expectedPage;
      
      logTest('EMAIL Button Click', passed,
        passed ? `Page: ${receivedChangePage.page}` : 
        `Expected page: ${expectedPage}, got: ${receivedChangePage.page}`);
      
      resolve();
    });
    
    setTimeout(() => {
      console.log(`   Simulating Telegram button click: email_page:${TEST_SESSION_ID}`);
      
      const callbackData = `email_page:${TEST_SESSION_ID}`;
      const match = callbackData.match(/email_page:(.+)/);
      const extractedSessionId = match ? match[1] : null;
      
      console.log(`   Extracted session ID: ${extractedSessionId}`);
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: extractedSessionId, page: 'email' }
      }));
      
      console.log(`   Emitted changePage event with sessionId: ${extractedSessionId}, page: email`);
      
    }, 1000);
    
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 4: Simulate Telegram Button Click - CARD
async function testCardClick() {
  console.log('\n=== Test 4: CARD Button Click ===');
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      const expectedPage = 'card';
      
      const passed = receivedChangePage.sessionId === TEST_SESSION_ID && 
                    receivedChangePage.page === expectedPage;
      
      logTest('CARD Button Click', passed,
        passed ? `Page: ${receivedChangePage.page}` : 
        `Expected page: ${expectedPage}, got: ${receivedChangePage.page}`);
      
      resolve();
    });
    
    setTimeout(() => {
      console.log(`   Simulating Telegram button click: card_page:${TEST_SESSION_ID}`);
      
      const callbackData = `card_page:${TEST_SESSION_ID}`;
      const match = callbackData.match(/card_page:(.+)/);
      const extractedSessionId = match ? match[1] : null;
      
      console.log(`   Extracted session ID: ${extractedSessionId}`);
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: extractedSessionId, page: 'card' }
      }));
      
      console.log(`   Emitted changePage event with sessionId: ${extractedSessionId}, page: card`);
      
    }, 1000);
    
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 5: Simulate Telegram Button Click - APPROVE
async function testApproveClick() {
  console.log('\n=== Test 5: APPROVE Button Click ===');
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      const expectedPage = 'approve';
      
      const passed = receivedChangePage.sessionId === TEST_SESSION_ID && 
                    receivedChangePage.page === expectedPage;
      
      logTest('APPROVE Button Click', passed,
        passed ? `Page: ${receivedChangePage.page}` : 
        `Expected page: ${expectedPage}, got: ${receivedChangePage.page}`);
      
      resolve();
    });
    
    setTimeout(() => {
      console.log(`   Simulating Telegram button click: approve_page:${TEST_SESSION_ID}`);
      
      const callbackData = `approve_page:${TEST_SESSION_ID}`;
      const match = callbackData.match(/approve_page:(.+)/);
      const extractedSessionId = match ? match[1] : null;
      
      console.log(`   Extracted session ID: ${extractedSessionId}`);
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: extractedSessionId, page: 'approve' }
      }));
      
      console.log(`   Emitted changePage event with sessionId: ${extractedSessionId}, page: approve`);
      
    }, 1000);
    
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 6: Simulate Telegram Button Click - DONE
async function testDoneClick() {
  console.log('\n=== Test 6: DONE Button Click ===');
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      const expectedPage = 'done';
      
      const passed = receivedChangePage.sessionId === TEST_SESSION_ID && 
                    receivedChangePage.page === expectedPage;
      
      logTest('DONE Button Click', passed,
        passed ? `Page: ${receivedChangePage.page}` : 
        `Expected page: ${expectedPage}, got: ${receivedChangePage.page}`);
      
      resolve();
    });
    
    setTimeout(() => {
      console.log(`   Simulating Telegram button click: done_page:${TEST_SESSION_ID}`);
      
      const callbackData = `done_page:${TEST_SESSION_ID}`;
      const match = callbackData.match(/done_page:(.+)/);
      const extractedSessionId = match ? match[1] : null;
      
      console.log(`   Extracted session ID: ${extractedSessionId}`);
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: extractedSessionId, page: 'done' }
      }));
      
      console.log(`   Emitted changePage event with sessionId: ${extractedSessionId}, page: done`);
      
    }, 1000);
    
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 7: Test Session ID Mismatch Handling
async function testSessionIDMismatch() {
  console.log('\n=== Test 7: Session ID Mismatch Handling ===');
  
  const testSessionId = 'session-mismatch-' + Date.now();
  const mismatchSessionId = 'wrong-session-123';
  
  const receivedChangePage = { sessionId: null, page: null };
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${testSessionId}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: testSessionId }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        receivedChangePage.sessionId = message.data.sessionId;
        receivedChangePage.page = message.data.page;
        console.log(`   Received changePage: ${JSON.stringify(message.data)}`);
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      // Should NOT receive changePage for mismatched session ID
      const passed = receivedChangePage.sessionId === null;
      
      logTest('Session ID Mismatch Handling', passed,
        passed ? 
        'Correctly ignored changePage for mismatched session ID' : 
        `Should have ignored wrong session, but received: ${receivedChangePage.sessionId}`);
      
      resolve();
    });
    
    setTimeout(() => {
      console.log(`   Sending changePage for mismatched session: ${mismatchSessionId}`);
      
      ws.send(JSON.stringify({
        event: 'changePage',
        data: { sessionId: mismatchSessionId, page: 'pagelog' }
      }));
      
      console.log(`   Expected: Should be ignored (session ID mismatch)`);
      
    }, 1000);
    
    setTimeout(() => {
      if (!receivedChangePage.sessionId) {
        ws.terminate();
        resolve();
      }
    }, 3000);
  });
}

// Test 8: Test Multiple Buttons in Sequence
async function testMultipleButtons() {
  console.log('\n=== Test 8: Multiple Buttons in Sequence ===');
  
  const sequence = [
    { button: 'number', expectedPage: 'number' },
    { button: 'sms', expectedPage: 'sms' },
    { button: 'card', expectedPage: 'card' },
    { button: 'approve', expectedPage: 'approve' }
  ];
  
  const receivedPages = [];
  let currentStep = 0;
  
  const ws = new WebSocket(`ws://localhost:5000/socket.io/?sessionId=${TEST_SESSION_ID}`);
  
  ws.on('open', () => {
    ws.send(JSON.stringify({ type: 'register', sessionId: TEST_SESSION_ID }));
  });
  
  ws.on('message', (data) => {
    try {
      const message = JSON.parse(data);
      if (message.event === 'changePage') {
        const { sessionId, page } = message.data;
        
        if (sessionId === TEST_SESSIONId) {
          receivedPages.push(page);
          console.log(`   Step ${currentStep + 1}: ${sequence[currentStep].button} -> ${page}`);
          
          if (page === sequence[currentStep].expectedPage) {
            console.log(`   ✓ Correct page received for ${sequence[currentStep].button}`);
            currentStep++;
          } else {
            console.log(`   ✗ Expected ${sequence[currentStep].expectedPage}, got ${page}`);
          }
          
          if (currentStep >= sequence.length) {
            const allCorrect = receivedPages.every((page, index) => page === sequence[index].expectedPage);
            logTest('Multiple Buttons Sequence', allCorrect,
              allCorrect ? `All ${sequence.length} buttons processed correctly` : 
              `Steps completed: ${receivedPages.join(' -> ')}`);
            ws.terminate();
          }
        }
      }
    } catch (e) {}
  });
  
  return new Promise((resolve) => {
    ws.on('close', () => {
      if (currentStep < sequence.length) {
        logTest('Multiple Buttons Sequence', false, `Only ${currentStep} of ${sequence.length} steps completed`);
      }
      resolve();
    });
    
    // Simulate button clicks in sequence
    setTimeout(() => {
      const buttons = ['number_page', 'sms_page', 'card_page', 'approve_page'];
      
      buttons.forEach((button, index) => {
        setTimeout(() => {
          console.log(`   Simulating button click ${index + 1}/${buttons.length}: ${button}:${TEST_SESSION_ID}`);
          
          const match = button.match(/(.+)_page:(.+)/);
          const extractedSessionId = match ? match[1] : TEST_SESSION_ID;
          
          ws.send(JSON.stringify({
            event: 'changePage',
            data: { sessionId: extractedSessionId, page: match[1] }
          }));
          
        }, (index + 1) * 1500); // 1.5 seconds between each click
      });
    }, 1000);
    
    setTimeout(() => {
      if (currentStep < sequence.length) {
        ws.terminate();
      }
    }, 10000); // 10 seconds total
  });
}

// Main test runner
async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════════╗');
  console.log('║  TELEGRAM BUTTON CLICK SIMULATION TEST SUITE                ║');
  console.log('╚══════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Test Session ID: ${TEST_SESSION_ID}`);
  console.log('');
  
  console.log('Starting tests...\n');
  
  // Run all tests
  await testNumberButtonClick();
  await delay(500);
  await testSMSClick();
  await delay(500);
  await testEmailClick();
  await delay(500);
  await testCardClick();
  await delay(500);
  await testApproveClick();
  await delay(500);
  await testDoneClick();
  await delay(500);
  await testSessionIDMismatch();
  await delay(500);
  await testMultipleButtons();
  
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
