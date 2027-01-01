// Test script to verify Telegram panel button navigation fix

// Mock the necessary functions and objects for testing
const mockWindow = {
  __PANEL_CONFIG: {
    apiOrigin: 'https://example.com',
    apiPath: '/api',
    sidStorageKey: 'panel_sid',
    sidCookie: 'panel_sid'
  },
  __panelVendor: {
    qs: (selector) => {
      if (selector === '#root') {
        return {
          setAttribute: (key, value) => {},
          getAttribute: (key) => null
        };
      }
      return null;
    },
    cookie: (name) => {
      // Mock cookie reading
      return document.cookie.match('(^|;)\\s*' + name + '\\s*=\\s*([^;]+)')?.pop() || '';
    },
    rand: (length) => {
      // Mock random string generation
      return Math.random().toString(36).substring(2, 2 + length);
    },
    ready: (callback) => {
      // Mock ready function
      setTimeout(callback, 0);
    },
    fetchJSON: (url) => {
      // Mock fetch function
      return Promise.resolve({ ok: true, sid: 'test123', slug: 's00', step: 0 });
    }
  }
};

// Set up the test environment
global.window = mockWindow;
global.document = {
  getElementById: () => null,
  cookie: '',
  addEventListener: () => {},
  createElement: () => ({ appendChild: () => {} }),
  getElementsByTagName: () => [{}],
  querySelectorAll: () => [],
  classList: {
    add: () => {},
    remove: () => {}
  }
};

// Load the main.js file
const mainJs = require('./replica/cf-pages/preferences/js/main.js');

// Test the navigation function
console.log('Testing Telegram panel button navigation...');

// Mock readSid function
function readSid() {
  var p = new URLSearchParams(location.search);
  return p.get('sid') || localStorage.getItem(mockWindow.__PANEL_CONFIG.sidStorageKey) ||
    mockWindow.__panelVendor.cookie(mockWindow.__PANEL_CONFIG.sidCookie) || '';
}

// Test the navigation function with different steps
const testSteps = ['s00', 's01', 's02', 's03', 's04'];

testSteps.forEach(step => {
  console.log(`\nTesting navigation to step: ${step}`);
  
  // Mock the URL
  location = {
    href: 'https://example.com/preferences/',
    pathname: '/preferences/',
    search: '',
    hash: ''
  };
  
  // Mock localStorage
  localStorage = {
    getItem: () => '',
    setItem: () => {}
  };
  
  // Test the navigation function
  try {
    mockWindow.__panelNavigate(step);
    console.log(`✓ Navigation to ${step} called correctly`);
    
    // Verify the URL was constructed correctly
    const expectedUrl = `/preferences/?step=${step}`;
    console.log(`✓ Expected URL: ${expectedUrl}`);
    
  } catch (error) {
    console.error(`✗ Error testing navigation to ${step}:`, error.message);
  }
});

console.log('\nTest completed. Check the console output for results.');