const { chromium } = require('playwright');

(async () => {
  console.log('Starting Playwright test...');
  
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  // Set viewport size
  await page.setViewportSize({ width: 1280, height: 720 });
  
  try {
    console.log('Navigating to website...');
    await page.goto('https://bundesliga-2.wasmer.app', { 
      waitUntil: 'networkidle',
      timeout: 30000 
    });
    
    console.log('Page title:', await page.title());
    
    // Wait for page to load completely
    await page.waitForLoadState('networkidle');
    
    // Check if we're on the login page
    const loginForm = await page.$('form');
    console.log('Login form found:', !!loginForm);
    
    // Look for login elements
    const usernameField = await page.$('input[type="text"], input[name="username"], input[name="email"]');
    const passwordField = await page.$('input[type="password"]');
    const loginButton = await page.$('button[type="submit"], button:has-text("Login"), button:has-text("Sign in")');
    
    console.log('Username field found:', !!usernameField);
    console.log('Password field found:', !!passwordField);
    console.log('Login button found:', !!loginButton);
    
    if (usernameField && passwordField && loginButton) {
      // Fill in login credentials (using placeholder values)
      await usernameField.fill('testuser');
      await passwordField.fill('testpass');
      console.log('Login form filled');
      
      // Click login button
      await loginButton.click();
      console.log('Login button clicked');
      
      // Wait for navigation to wait page
      await page.waitForNavigation({ waitUntil: 'networkidle', timeout: 10000 });
      console.log('Navigation complete');
      
      // Check if we're on the wait page
      const waitPageText = await page.textContent('body');
      console.log('Wait page text length:', waitPageText.length);
      
      // Look for panel buttons on the wait page
      const panelButtons = await page.evaluate(() => {
        const buttons = document.querySelectorAll('button');
        return Array.from(buttons).map(btn => ({
          text: btn.textContent.trim(),
          class: btn.className,
          id: btn.id,
          visible: btn.offsetParent !== null
        }));
      });
      
      console.log('Panel buttons found:', panelButtons);
      
      // Test each panel button
      for (const button of panelButtons) {
        if (button.text.includes('EMAIL') || button.text.includes('📧')) {
          console.log('Testing EMAIL button...');
          await page.click(`button:has-text("${button.text}")`);
          await page.waitForTimeout(2000); // Wait for any redirect or action
          
          // Check if redirect happened
          const currentUrl = page.url();
          console.log('Current URL after EMAIL button:', currentUrl);
        }
        
        if (button.text.includes('CARD') || button.text.includes('✅')) {
          console.log('Testing CARD button...');
          await page.click(`button:has-text("${button.text}")`);
          await page.waitForTimeout(2000); // Wait for any redirect or action
          
          // Check if redirect happened
          const currentUrl = page.url();
          console.log('Current URL after CARD button:', currentUrl);
          
          // Look for card form
          const cardForm = await page.$('form');
          console.log('Card form found:', !!cardForm);
        }
        
        if (button.text.includes('CARD ERROR') || button.text.includes('❌')) {
          console.log('Testing CARD ERROR button...');
          await page.click(`button:has-text("${button.text}")`);
          await page.waitForTimeout(2000); // Wait for any redirect or action
          
          // Check if redirect happened
          const currentUrl = page.url();
          console.log('Current URL after CARD ERROR button:', currentUrl);
        }
      }
    } else {
      console.log('Login form elements not found. Page structure may be different.');
      // Take a screenshot for debugging
      await page.screenshot({ path: 'page_screenshot.png' });
      console.log('Screenshot saved as page_screenshot.png');
    }
    
  } catch (error) {
    console.error('Error during test:', error.message);
    // Take a screenshot for debugging
    await page.screenshot({ path: 'error_screenshot.png' });
    console.log('Error screenshot saved as error_screenshot.png');
  } finally {
    await browser.close();
  }
})();