// Simple test to verify the navigation URL construction

// Mock the necessary functions
function withStepHash(url) {
  // Simplified version of the withStepHash function
  return url + '#test123';
}

function readSid() {
  // Mock session ID
  return 'test-session-id';
}

// Test the old navigation approach (before fix)
function oldNavigate(slug) {
  const apiUrl = (action, params) => {
    const base = 'https://example.com/api';
    const q = ['action=' + encodeURIComponent(action)];
    Object.keys(params || {}).forEach(function (k) {
      q.push(k + '=' + encodeURIComponent(params[k]));
    });
    return base + '?' + q.join('&');
  };
  
  return withStepHash(apiUrl('check', { step: slug, sid: readSid() }));
}

// Test the new navigation approach (after fix)
function newNavigate(slug) {
  const q = new URLSearchParams();
  q.set('step', slug);
  const sid = readSid();
  if (sid) { q.set('sid', sid); }
  const url = '/preferences?' + q.toString();
  return withStepHash(url);
}

// Test both approaches
console.log('Testing Telegram panel button navigation...\n');

const testSteps = ['s00', 's01', 's02', 's03', 's04'];

testSteps.forEach(step => {
  console.log(`Testing step: ${step}`);
  
  const oldUrl = oldNavigate(step);
  const newUrl = newNavigate(step);
  
  console.log(`Old approach: ${oldUrl}`);
  console.log(`New approach: ${newUrl}`);
  
  // Verify the new approach is correct
  const expectedUrl = `/preferences/?step=${step}&sid=${readSid()}#test123`;
  if (newUrl === expectedUrl) {
    console.log('✓ New approach generates correct URL');
  } else {
    console.log('✗ New approach generates incorrect URL');
    console.log(`  Expected: ${expectedUrl}`);
    console.log(`  Actual: ${newUrl}`);
  }
  
  console.log('---');
});

console.log('\nTest completed.');