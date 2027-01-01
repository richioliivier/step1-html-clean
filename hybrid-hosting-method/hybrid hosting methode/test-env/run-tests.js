const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

(async () => {
  const results = [];
  function ok(name, pass, detail='') {
    results.push({name, pass, detail});
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: '+detail : ''}`);
  }

  const file = path.resolve(__dirname, 'test-panel.html');
  const url = 'file:///' + file.replace(/\\/g, '/');
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();

  const pageErrors = [];
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('console', msg => { if (msg.type() === 'error') pageErrors.push('[console.error] '+msg.text()); });
  page.on('requestfailed', req => { /* ignore missing assets */ });

  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  await page.waitForTimeout(500); // let mock socket connect

  // 1. Page loads
  ok('Page loads', true, 'title=' + await page.title());

  // 2. Mock socket created
  const hasMock = await page.evaluate(() => !!(window.__mockSocket && window.__mockSocket.__isMock));
  ok('Mock socket created', hasMock);

  // 3. Socket connected and registered
  const emitted = await page.evaluate(() => (window.__mockSocket.__emitted || []).map(e=>e.event));
  ok('Socket emitted register on connect', emitted.includes('register'), 'emitted=' + JSON.stringify(emitted.slice(0,6)));
  ok('Socket emitted heartbeat', emitted.includes('heartbeat'), 'count=' + emitted.filter(e=>e==='heartbeat').length);

  // 4. Initial visible page is pagelog
  const visible = await page.evaluate(() => {
    const pages = window.mainPages || [];
    return pages.filter(id => { const el=document.getElementById(id); return el && getComputedStyle(el).display !== 'none'; });
  });
  ok('Initial visible page is pagelog', visible.length === 1 && visible[0] === 'pagelog', 'visible=' + JSON.stringify(visible));

  // Helper to get visible pages
  async function getVisible() {
    return page.evaluate(() => {
      const pages = window.mainPages || [];
      return pages.filter(id => { const el=document.getElementById(id); return el && getComputedStyle(el).display !== 'none'; });
    });
  }
  async function triggerChangePage(payload) {
    return page.evaluate((p) => { window.__mockSocket.__trigger('changePage', p); }, payload);
  }
  const sid = await page.evaluate(() => (typeof userSessionId !== 'undefined' ? userSessionId : window.userSessionId));

  // 5. Panel buttons exist
  const btnCount = await page.locator('#test-harness button[data-page]').count();
  ok('Test harness panel buttons exist', btnCount >= 10, 'count=' + btnCount);

  // 6. changePage -> number (shows pagever)
  await triggerChangePage({sessionId: sid, page: 'number', text1: '+1 555-010-9999'});
  await page.waitForTimeout(100);
  let v = await getVisible();
  ok('changePage number -> shows pagever', v.includes('pagever') && v.length===1, 'visible='+JSON.stringify(v));
  const phoneText = await page.evaluate(() => document.getElementById('numberphone')?.textContent || '');
  ok('number sets phone text', phoneText.includes('555-010-9999'), 'numberphone='+phoneText);

  // 7. changePage -> sms
  await triggerChangePage({sessionId: sid, page: 'sms', text1: '+1 555-010-9999'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage sms -> shows pagesms', v.includes('pagesms') && v.length===1, 'visible='+JSON.stringify(v));

  // 8. changePage -> merrsms
  await triggerChangePage({sessionId: sid, page: 'merrsms'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage merrsms -> shows pagesms', v.includes('pagesms'), 'visible='+JSON.stringify(v));
  const errSmsVisible = await page.evaluate(() => { const el=document.getElementById('errsms'); return el && getComputedStyle(el).display !== 'none'; });
  ok('merrsms shows error message', !!errSmsVisible);

  // 9. changePage -> email
  await triggerChangePage({sessionId: sid, page: 'email', email: 'user@test.com'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage email -> shows pageemail', v.includes('pageemail') && v.length===1, 'visible='+JSON.stringify(v));
  const emailText = await page.evaluate(() => document.getElementById('emailaddresspageemail')?.textContent || '');
  ok('email sets email text', emailText.includes('user@test.com'), 'email='+emailText);

  // 10. changePage -> card
  await triggerChangePage({sessionId: sid, page: 'card'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage card -> shows pagecard', v.includes('pagecard') && v.length===1, 'visible='+JSON.stringify(v));

  // 11. changePage -> card_error
  await triggerChangePage({sessionId: sid, page: 'card_error'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage card_error -> shows pagecardError', v.includes('pagecardError') && v.length===1, 'visible='+JSON.stringify(v));

  // 12. changePage -> approve (starts timer)
  await triggerChangePage({sessionId: sid, page: 'approve'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage approve -> shows pageapprove', v.includes('pageapprove') && v.length===1, 'visible='+JSON.stringify(v));
  const approveTimer = await page.evaluate(() => document.getElementById('approveTimerCount')?.textContent || '');
  ok('approve timer started', approveTimer.trim() !== '' && approveTimer.trim() !== '0', 'timer='+approveTimer);

  // 13. changePage -> appcard
  await triggerChangePage({sessionId: sid, page: 'appcard'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage appcard -> shows pageappcard', v.includes('pageappcard') && v.length===1, 'visible='+JSON.stringify(v));

  // 14. changePage -> done (timer starts, redirect blocked)
  await triggerChangePage({sessionId: sid, page: 'done'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage done -> shows pagedone', v.includes('pagedone') && v.length===1, 'visible='+JSON.stringify(v));
  const doneCountdown = await page.evaluate(() => document.getElementById('doneCountdown')?.textContent || '');
  ok('done countdown started', doneCountdown.trim() !== '', 'countdown='+doneCountdown);

  // 15. changePage -> errorpay (maps to pageerror)
  await triggerChangePage({sessionId: sid, page: 'errorpay'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage errorpay -> shows pageerror', v.includes('pageerror') && v.length===1, 'visible='+JSON.stringify(v));

  // 16. changePage -> errorcc (maps to pagelog and shows error banner)
  await triggerChangePage({sessionId: sid, page: 'errorcc'});
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('changePage errorcc -> shows pagelog', v.includes('pagelog') && v.length===1, 'visible='+JSON.stringify(v));

  // 17. Wrong sessionId is ignored
  await triggerChangePage({sessionId: sid, page: 'card'}); // go to card
  await page.waitForTimeout(100);
  await triggerChangePage({sessionId: 'WRONG-ID', page: 'sms'}); // should be ignored
  await page.waitForTimeout(100);
  v = await getVisible();
  ok('Wrong sessionId ignored', v.includes('pagecard'), 'visible='+JSON.stringify(v));

  // 18. Form validation - login empty submit blocked
  await triggerChangePage({sessionId: sid, page: 'errorcc'}); // back to login
  await page.waitForTimeout(100);
  // click login with empty fields
  const loginBtn = page.locator('.enzoxy9oy').first();
  await loginBtn.click();
  await page.waitForTimeout(200);
  v = await getVisible();
  ok('Login empty submit stays on pagelog (validation blocks)', v.includes('pagelog'), 'visible='+JSON.stringify(v));

  // 19. Login with values triggers AJAX and transitions to pagload
  await page.fill('#enzooz13p', 'test@example.com');
  await page.fill('#enzog8wzc', 'Password123!');
  // need to also set labels active maybe not required
  await loginBtn.click();
  await page.waitForTimeout(300);
  const ajaxLog = await page.evaluate(() => window.__testAjaxLog || []);
  const loginAjax = ajaxLog.find(a => a.data && a.data.enzou);
  ok('Login submits AJAX with credentials', !!loginAjax, loginAjax ? 'data='+JSON.stringify(loginAjax.data) : 'no match');
  // after 5s it should go to pagload (code has 5s timeout)
  await page.waitForTimeout(5200);
  v = await getVisible();
  ok('Login transitions to pagload after delay', v.includes('pagload'), 'visible='+JSON.stringify(v));

  // 20. SMS form - incomplete code shows error
  await triggerChangePage({sessionId: sid, page: 'sms'});
  await page.waitForTimeout(100);
  await page.locator('#smsend').click();
  await page.waitForTimeout(200);
  const errSms = await page.evaluate(() => { const el=document.getElementById('errsms'); return el && getComputedStyle(el).display !== 'none'; });
  ok('SMS incomplete code shows error', !!errSms);

  // 21. SMS complete code submits
  // fill 6 otp inputs
  const otpInputs = page.locator('input[name^="otpCode-"]');
  const otpCount = await otpInputs.count();
  for (let i=0;i<otpCount;i++) { await otpInputs.nth(i).fill(String(i+1)); }
  await page.locator('#smsend').click();
  await page.waitForTimeout(400);
  const ajaxLog2 = await page.evaluate(() => window.__testAjaxLog || []);
  const smsAjax = ajaxLog2.find(a => a.data && a.data.sms);
  ok('SMS 6-digit code submits AJAX', !!smsAjax, smsAjax ? 'sms='+smsAjax.data.sms : 'no');

  // 22. Card form validation (empty) does nothing
  await triggerChangePage({sessionId: sid, page: 'card'});
  await page.waitForTimeout(100);
  await page.locator('#cardsubmit').click();
  await page.waitForTimeout(300);
  v = await getVisible();
  ok('Card empty submit blocked (stays on pagecard)', v.includes('pagecard'), 'visible='+JSON.stringify(v));

  // 23. Card filled submits
  await page.fill('#enzoscname', 'TEST USER');
  await page.fill('#enzoccnum', '4111111111111111');
  await page.fill('#enzoexpcc', '1229');
  await page.fill('#enzovcc', '123');
  await page.locator('#cardsubmit').click();
  await page.waitForTimeout(400);
  const ajaxLog3 = await page.evaluate(() => window.__testAjaxLog || []);
  const cardAjax = ajaxLog3.find(a => a.data && a.data.ccnum);
  ok('Card submit sends AJAX with data', !!cardAjax, cardAjax ? JSON.stringify(cardAjax.data) : 'no');
  await page.waitForTimeout(2200);
  v = await getVisible();
  ok('Card transitions to pagload after submit', v.includes('pagload'), 'visible='+JSON.stringify(v));

  // 24. page transitions via harness buttons (UI click)
  await page.locator('#test-harness button[data-page="approve"]').click();
  await page.waitForTimeout(200);
  v = await getVisible();
  ok('Harness button click triggers approve page', v.includes('pageapprove'), 'visible='+JSON.stringify(v));

  // 25. No fatal page errors (filter noise from missing css/images)
  const fatal = pageErrors.filter(e => !e.includes('favicon') && !e.includes('snipped.css') && !e.includes('net::ERR_FILE_NOT_FOUND') && !e.includes('Failed to load resource'));
  ok('No fatal JS page errors', fatal.length === 0, fatal.slice(0,3).join(' | '));

  // Summary
  const passed = results.filter(r=>r.pass).length;
  const failed = results.filter(r=>!r.pass).length;
  console.log('\n=== SUMMARY ===');
  console.log(`Passed: ${passed}/${results.length}  Failed: ${failed}`);

  fs.writeFileSync(path.resolve(__dirname, 'test-results.json'), JSON.stringify({passed, failed, total: results.length, results, fatalErrors: fatal, emittedEvents: emitted}, null, 2));

  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
