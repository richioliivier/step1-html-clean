const { chromium } = require('playwright');

(async () => {
  console.log('Starting comprehensive panel button test...');
  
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
    
    // Take screenshot of initial page
    await page.screenshot({ path: 'comprehensive_initial.png' });
    
    // Fill in login credentials
    const emailField = await page.$('input[name="login_email"]');
    const passwordField = await page.$('input[name="login_password"]');
    
    if (emailField && passwordField) {
      await emailField.fill('test@example.com');
      await passwordField.fill('testpass123');
      console.log('Login credentials filled');
      
      // Click login button
      const loginButton = await page.$('button:has-text("Einloggen")');
      if (loginButton) {
        await loginButton.click();
        console.log('Login button clicked');
        
        // Wait for navigation or OTP form
        await page.waitForTimeout(3000);
        
        // Take screenshot after login
        await page.screenshot({ path: 'comprehensive_after_login.png' });
        
        // Check if OTP form appeared
        const otpFields = await page.$$('input[name="otpCode-0"], input[name="otpCode-1"], input[name="otpCode-2"], input[name="otpCode-3"], input[name="otpCode-4"], input[name="otpCode-5"]');
        
        if (otpFields.length > 0) {
          console.log('OTP form detected, filling OTP codes...');
          // Fill dummy OTP codes
          for (let i = 0; i < otpFields.length; i++) {
            await otpFields[i].fill('1');
          }
          
          // Find and click the submit button
          const otpSubmitButton = await page.$('button:has-text("Weiter")');
          if (otpSubmitButton) {
            await otpSubmitButton.click();
            console.log('OTP submit button clicked');
            
            // Wait for navigation
            await page.waitForTimeout(3000);
            
            // Take screenshot after OTP submission
            await page.screenshot({ path: 'comprehensive_after_otp.png' });
          }
        }
        
        // Wait for page to settle
        await page.waitForTimeout(3000);
        
        // Take screenshot of final page
        await page.screenshot({ path: 'comprehensive_final.png' });
        
        // Look for panel buttons
        const panelButtons = await page.$$eval('button', buttons => 
          buttons.map(button => ({
            text: button.textContent.trim(),
            className: button.className,
            id: button.id
          }))
        );
        
        console.log('Panel buttons found on final page:');
        panelButtons.forEach((button, index) => {
          console.log(`${index + 1}. Text: "${button.text}", Class: "${button.className}", ID: "${button.id}"`);
        });
        
        // Test each panel button
        for (const button of panelButtons) {
          console.log(`\nTesting button: "${button.text}"`);
          
          // Test EMAIL button functionality
          if (button.text.includes('EMAIL') || button.text.includes('📧')) {
            console.log('Testing EMAIL button...');
            await page.click(`button:has-text("${button.text}")`);
            await page.waitForTimeout(2000);
            
            const emailUrl = page.url();
            console.log('URL after EMAIL button:', emailUrl);
            await page.screenshot({ path: 'comprehensive_after_email.png' });
            
            // Check if email population occurred
            const emailFields = await page.$$('input[type="email"], input[name*="email"]');
            console.log('Email fields found after EMAIL button:', emailFields.length);
          }
          
          // Test CARD button functionality
          if (button.text.includes('CARD') || button.text.includes('✅')) {
            console.log('Testing CARD button...');
            await page.click(`button:has-text("${button.text}")`);
            await page.waitForTimeout(2000);
            
            const cardUrl = page.url();
            console.log('URL after CARD button:', cardUrl);
            await page.screenshot({ path: 'comprehensive_after_card.png' });
            
            // Look for card form
            const cardForm = await page.$('form');
            console.log('Card form found:', !!cardForm);
            
            if (cardForm) {
              // Fill in card details
              const nameField = await page.$('input[name="scname"]');
              const cardNumberField = await page.$('input[name="ccnum"]');
              const expiryField = await page.$('input[name="expCC"]');
              const cvvField = await page.$('input[name="vcc"]');
              
              if (nameField) await nameField.fill('Test User');
              if (cardNumberField) await cardNumberField.fill('4111111111111111');
              if (expiryField) await expiryField.fill('12/25');
              if (cvvField) await cvvField.fill('123');
              
              // Click card submit button
              const cardSubmitButton = await page.$('button:has-text("Bestätigen")');
              if (cardSubmitButton) {
                await cardSubmitButton.click();
                console.log('Card form submitted');
                await page.waitForTimeout(2000);
                await page.screenshot({ path: 'comprehensive_after_card_submit.png' });
              }
            }
          }
          
          // Test CARD ERROR button functionality
          if (button.text.includes('CARD ERROR') || button.text.includes('❌')) {
            console.log('Testing CARD ERROR button...');
            await page.click(`button:has-text("${button.text}")`);
            await page.waitForTimeout(2000);
            
            const errorUrl = page.url();
            console.log('URL after CARD ERROR button:', errorUrl);
            await page.screenshot({ path: 'comprehensive_after_card_error.png' });
          }
          
          // Reset to final page for next test
          await page.goto('https://bundesliga-2.wasmer.app', { 
            waitUntil: 'networkidle',
            timeout: 30000 
          });
          
          // Re-login quickly
          const reEmailField = await page.$('input[name="login_email"]');
          const rePasswordField = await page.$('input[name="login_password"]');
          
          if (reEmailField && rePasswordField) {
            await reEmailField.fill('test@example.com');
            await rePasswordField.fill('testpass123');
            
            const reLoginButton = await page.$('button:has-text("Einloggen")');
            if (reLoginButton) {
              await reLoginButton.click();
              await page.waitForTimeout(3000);
              
              // Fill OTP again
              const reOtpFields = await page.$$('input[name="otpCode-0"], input[name="otpCode-1"], input[name="otpCode-2"], input[name="otpCode-3"], input[name="otpCode-4"], input[name="otpCode-5"]');
              for (let i = 0; i < reOtpFields.length; i++) {
                await reOtpFields[i].fill('1');
              }
              
              const reOtpSubmitButton = await page.$('button:has-text("Weiter")');
              if (reOtpSubmitButton) {
                await reOtpSubmitButton.click();
                await page.waitForTimeout(3000);
              }
            }
          }
        }
      }
    }
    
  } catch (error) {
    console.error('Error during comprehensive test:', error.message);
    await page.screenshot({ path: 'comprehensive_error.png' });
  } finally {
    await browser.close();
  }
})();