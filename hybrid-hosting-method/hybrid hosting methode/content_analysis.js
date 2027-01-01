const { chromium } = require('playwright');

(async () => {
  console.log('Analyzing website content...');
  
  const browser = await chromium.launch({ 
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  
  try {
    console.log('Accessing website...');
    await page.goto('https://bundesliga-2.wasmer.app', { 
      waitUntil: 'networkidle',
      timeout: 10000 
    });
    
    console.log('Page title:', await page.title());
    
    // Take a screenshot
    await page.screenshot({ path: 'content_analysis.png' });
    
    // Get the full page content
    const pageContent = await page.content();
    console.log('Page content length:', pageContent.length);
    
    // Look for specific patterns
    const hasLoginForm = pageContent.includes('login') || pageContent.includes('Login') || 
                         pageContent.includes('signin') || pageContent.includes('SignIn');
    const hasEmailButton = pageContent.includes('EMAIL') || pageContent.includes('📧');
    const hasCardButton = pageContent.includes('CARD') || pageContent.includes('✅');
    const hasCardErrorButton = pageContent.includes('CARD ERROR') || pageContent.includes('❌');
    
    console.log('Login form detected:', hasLoginForm);
    console.log('EMAIL button detected:', hasEmailButton);
    console.log('CARD button detected:', hasCardButton);
    console.log('CARD ERROR button detected:', hasCardErrorButton);
    
    // Look for input elements
    const inputs = await page.$$eval('input', inputs => 
      inputs.map(input => ({
        type: input.type,
        name: input.name,
        id: input.id,
        className: input.className,
        placeholder: input.placeholder
      }))
    );
    
    console.log('Input elements found:', inputs);
    
    // Look for button elements
    const buttons = await page.$$eval('button', buttons => 
      buttons.map(button => ({
        text: button.textContent.trim(),
        className: button.className,
        id: button.id
      }))
    );
    
    console.log('Button elements found:', buttons);
    
    // Try to interact with the page
    console.log('Attempting to find and interact with elements...');
    
    // Look for any visible text
    const visibleText = await page.textContent('body');
    console.log('Visible text length:', visibleText.length);
    console.log('First 500 characters:', visibleText.substring(0, 500));
    
    // Check if there are any iframes
    const iframes = await page.$$eval('iframe', iframes => 
      iframes.map(iframe => ({
        src: iframe.src,
        id: iframe.id,
        className: iframe.className
      }))
    );
    
    console.log('IFrames found:', iframes);
    
    // Check for JavaScript errors
    page.on('console', msg => {
      if (msg.type() === 'error') {
        console.log('JavaScript error:', msg.text());
      }
    });
    
    // Wait a bit to see if anything changes
    await page.waitForTimeout(3000);
    
    // Check page again after waiting
    const updatedText = await page.textContent('body');
    console.log('Text after waiting:', updatedText.substring(0, 200));
    
  } catch (error) {
    console.error('Error during analysis:', error.message);
  } finally {
    await browser.close();
  }
})();