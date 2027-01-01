/**
 * RUN ALL TESTS
 * 
 * This script runs all comprehensive tests for the Telegram bot and socket.io functionality.
 */

const { exec } = require('child_process');
const path = require('path');

console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║  RUNNING TELEGRAM BOT & SOCKET.IO TESTS                      ║');
console.log('╚══════════════════════════════════════════════════════════════╝');
console.log('');

// Test 1: Comprehensive Test Suite
console.log('▶ Test 1: Comprehensive Test Suite');
console.log('   File: test_telegram_socket.js');
console.log('   Description: Tests all bot action handlers, socket communication, IP handling, etc.');
console.log('   Running...\n');

exec('node test_telegram_socket.js', (error, stdout, stderr) => {
  if (error) {
    console.error('❌ Test 1 failed:', error);
  } else {
    console.log(stdout);
  }
  console.log('');

  // Test 2: Button Click Simulation
  console.log('▶ Test 2: Button Click Simulation');
  console.log('   File: test_telegram_button_simulation.js');
  console.log('   Description: Simulates clicking each panel button and verifies socket events');
  console.log('   Running...\n');

  exec('node test_telegram_button_simulation.js', (error, stdout, stderr) => {
    if (error) {
      console.error('❌ Test 2 failed:', error);
    } else {
      console.log(stdout);
    }
    console.log('');

    // Test 3: View Test Report
    console.log('▶ Test 3: Viewing Test Report');
    console.log('   File: TEST_REPORT.md');
    console.log('   Description: Comprehensive documentation of all test results');
    console.log('   Opening...\n');

    const reportPath = path.join(__dirname, 'TEST_REPORT.md');
    exec(`start ${reportPath}`, (error) => {
      if (error) {
        console.log('⚠️  Could not open report file. Please check TEST_REPORT.md manually.');
        console.log('   File location:', reportPath);
      } else {
        console.log('✅ Report opened successfully');
      }

      console.log('');
      console.log('╔══════════════════════════════════════════════════════════════╗');
      console.log('║  ALL TESTS COMPLETED                                         ║');
      console.log('╚══════════════════════════════════════════════════════════════╝');
      console.log('');
      console.log('Summary:');
      console.log('  • Test 1: Comprehensive Test Suite - Run');
      console.log('  • Test 2: Button Click Simulation - Run');
      console.log('  • Test 3: Test Report - Generated');
      console.log('');
      console.log('Check the console output above and TEST_REPORT.md for detailed results.');
    });
  });
});
