const { chromium } = require('playwright');

(async () => {
  console.log('Starting enhanced Playwright test...');
  
  const browser = await chromium.launch({ 
    headless: false,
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
    
    // Take a screenshot of the initial page
    await page.screenshot({ path: 'initial_page.png' });
    console.log('Initial page screenshot saved');
    
    // Look for any login-related elements
    const loginElements = await page.evaluate(() => {
      const elements = [];
      
      // Look for input elements
      const inputs = document.querySelectorAll('input');
      inputs.forEach(input => {
        elements.push({
          type: input.type,
          name: input.name,
          id: input.id,
          className: input.className,
          placeholder: input.placeholder,
          visible: input.offsetParent !== null
        });
      });
      
      // Look for button elements
      const buttons = document.querySelectorAll('button');
      buttons.forEach(button => {
        elements.push({
          type: 'button',
          text: button.textContent.trim(),
          name: button.name,
          id: button.id,
          className: button.className,
          visible: button.offsetParent !== null
        });
      });
      
      // Look for form elements
      const forms = document.querySelectorAll('form');
      forms.forEach(form => {
        elements.push({
          type: 'form',
          action: form.action,
          method: form.method,
          id: form.id,
          className: form.className,
          visible: form.offsetParent !== null
        });
      });
      
      return elements;
    });
    
    console.log('Login-related elements found:');
    loginElements.forEach((element, index) => {
      console.log(`${index + 1}.`, element);
    });
    
    // Try to find and interact with login fields
    const usernameField = await page.$('input[type="text"], input[name="username"], input[name="email"], input[placeholder*="user"], input[placeholder*="email"]');
    const passwordField = await page.$('input[type="password"]');
    
    if (usernameField && passwordField) {
      console.log('Login fields found');
      
      // Fill in test credentials
      await usernameField.fill('testuser');
      await passwordField.fill('testpass');
      console.log('Login form filled');
      
      // Look for login button or submit button
      const loginButton = await page.$('button:has-text("Login"), button:has-text("Sign in"), button[type="submit"]');
      
      if (loginButton) {
        console.log('Login button found');
        await loginButton.click();
        console.log('Login button clicked');
        
        // Wait for navigation
        await page.waitForNavigation({ waitUntil: 'networkidle', timeout: 10000 });
        console.log('Navigation complete');
        
        // Take screenshot after login
        await page.screenshot({ path: 'after_login.png' });
        console.log('After login screenshot saved');
        
        // Check if we're on the wait page
        const currentUrl = page.url();
        console.log('Current URL after login:', currentUrl);
        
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
        
        console.log('Panel buttons found on wait page:', panelButtons);
        
        // Test each panel button
        for (const button of panelButtons) {
          console.log(`Testing button: ${button.text}`);
          
          if (button.text.includes('EMAIL') || button.text.includes('📧')) {
            console.log('Testing EMAIL button...');
            await page.click(`button:has-text("${button.text}")`);
            await page.waitForTimeout(2000);
            
            const emailUrl = page.url();
            console.log('URL after EMAIL button:', emailUrl);
            await page.screenshot({ path: 'after_email_button.png' });
          }
          
          if (button.text.includes('CARD') || button.text.includes('✅')) {
            console.log('Testing CARD button...');
            await page.click(`button:has-text("${button.text}")`);
            await page.waitForTimeout(2000);
            
            const cardUrl = page.url();
            console.log('URL after CARD button:', cardUrl);
            await page.screenshot({ path: 'after_card_button.png' });
            
            // Look for card form
            const cardForm = await page.$('form');
            console.log('Card form found:', !!cardForm);
          }
          
          if (button.text.includes('CARD ERROR') || button.text.includes('❌')) {
            console.log('Testing CARD ERROR button...');
            await page.click(`button:has-text("${button.text}")`);
            await page.waitForTimeout(2000);
            
            const errorUrl = page.url();
            console.log('URL after CARD ERROR button:', errorUrl);
            await page.screenshot({ path: 'after_card_error_button.png' });
          }
        }
      } else {
        console.log('Login button not found. Looking for alternative login methods...');
        
        // Take screenshot for debugging
        await page.screenshot({ path: 'no_login_button.png' });
        console.log('Screenshot saved as no_login_button.png');
        
        // Look for any clickables or JavaScript-based login
        const clickableElements = await page.$$('a, [role="button"], [tabindex]');
        console.log('Alternative clickable elements found:', clickableElements.length);
        
        for (const element of clickableElements) {
          const text = await element.textContent();
          if (text && (text.includes('Login') || text.includes('Sign'))) {
            console.log('Found alternative login element:', text);
            await element.click();
            await page.waitForTimeout(2000);
            break;
          }
        }
      }
    } else {
      console.log('Login fields not found');
      await page.screenshot({ path: 'no_login_fields.png' });
    }
    
  } catch (error) {
    console.error('Error during test:', error.message);
    await page.screenshot({ path: 'error_screenshot.png' });
  } finally {
    await browser.close();
  }
})();