const puppeteer = require('puppeteer');

(async () => {
  console.log('Starting website test...');
  
  const browser = await puppeteer.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  try {
    console.log('Navigating to website...');
    await page.goto('https://bundesliga-2.wasmer.app', { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });
    
    console.log('Page title:', await page.title());
    
    // Check if page loaded successfully
    const bodyText = await page.evaluate(() => document.body.innerText);
    console.log('Page body length:', bodyText.length);
    console.log('First 500 characters:', bodyText.substring(0, 500));
    
    // Look for login form
    const loginForm = await page.$('form');
    console.log('Login form found:', !!loginForm);
    
    // Look for panel buttons
    const panelButtons = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      return Array.from(buttons).map(btn => ({
        text: btn.textContent.trim(),
        class: btn.className,
        id: btn.id
      }));
    });
    
    console.log('Panel buttons found:', panelButtons);
    
  } catch (error) {
    console.error('Error accessing website:', error.message);
    console.error('Error details:', error);
  } finally {
    await browser.close();
  }
})();