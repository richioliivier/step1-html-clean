const { chromium } = require('playwright');

(async () => {
  console.log('Checking website status...');
  
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  try {
    console.log('Attempting to access website...');
    const response = await page.goto('https://bundesliga-2.wasmer.app', { 
      waitUntil: 'networkidle',
      timeout: 10000 
    });
    
    console.log('Response status:', response.status());
    console.log('Response URL:', response.url());
    console.log('Page title:', await page.title());
    
    // Take a screenshot
    await page.screenshot({ path: 'status_check.png' });
    
    // Check for error messages
    const bodyText = await page.textContent('body');
    console.log('Body text length:', bodyText.length);
    console.log('First 200 characters:', bodyText.substring(0, 200));
    
  } catch (error) {
    console.error('Error accessing website:', error.message);
  } finally {
    await browser.close();
  }
})();