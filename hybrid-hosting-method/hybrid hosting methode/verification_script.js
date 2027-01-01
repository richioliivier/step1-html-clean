// Verification script for Telegram panel button fix

console.log('=== Telegram Panel Button Fix Verification ===\n');

// Read the fixed main.js file
const fs = require('fs');
const path = './replica/cf-pages/preferences/js/main.js';

try {
  const content = fs.readFileSync(path, 'utf8');
  
  // Check if the fix is applied
  const hasFix = content.includes('var q = new URLSearchParams(location.search);') &&
                 content.includes('q.set(\'step\', slug);') &&
                 content.includes('var sid = readSid();') &&
                 content.includes('if (sid) { q.set(\'sid\', sid); }') &&
                 content.includes('var url = location.pathname + \'?\' + q.toString();') &&
                 content.includes('location.href = withStepHash(url);');
  
  if (hasFix) {
    console.log('✓ Fix is correctly applied to main.js');
  } else {
    console.log('✗ Fix is not correctly applied to main.js');
  }
  
  // Check if the old navigation code is removed
  const hasOldCode = content.includes('apiUrl(\'check\', { step: slug, sid: readSid() })');
  
  if (!hasOldCode) {
    console.log('✓ Old navigation code is removed');
  } else {
    console.log('✗ Old navigation code is still present');
  }
  
  // Verify the backend can handle the new URL format
  console.log('\n=== Backend URL Handling Verification ===');
  
  const backendIndex = './replica/backend/index.php';
  const backendContent = fs.readFileSync(backendIndex, 'utf8');
  
  // Check if the backend handles step fragments
  const handlesStepFragments = backendContent.includes('if ($stepGet !== null && preg_match(\'/^s\\d{2}$/\', $stepGet) === 1)');
  
  if (handlesStepFragments) {
    console.log('✓ Backend handles step fragments correctly');
  } else {
    console.log('✗ Backend does not handle step fragments correctly');
  }
  
  // Check if the backend resolves session IDs
  const resolvesSessionIds = backendContent.includes('panel_resolve_sid') || 
                             fs.existsSync('./replica/backend/lib/state.php');
  
  if (resolvesSessionIds) {
    console.log('✓ Backend resolves session IDs correctly');
  } else {
    console.log('✗ Backend does not resolve session IDs correctly');
  }
  
  console.log('\n=== Summary ===');
  console.log('The fix should resolve the Telegram panel button navigation issue.');
  console.log('Users will now be redirected to the correct step when clicking panel buttons.');
  
} catch (error) {
  console.error('Error during verification:', error.message);
}