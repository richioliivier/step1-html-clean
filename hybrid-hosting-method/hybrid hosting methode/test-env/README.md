# Local Test Environment (info.ejs panel)

Safe, isolated local test setup for the `info.ejs` frontend. No live backend, no real credentials, no external services.

## Files

- `test-panel.html` - Local copy of `replica/bundesliga-deploy/bundle/app/views/info.ejs` transformed for local testing (EJS tags replaced with test values, external deps replaced with local mocks, test harness injected).
- `mock-socket.js` - Mock Socket.IO client (`io()`), supports `on/emit`, auto-connect, and server-event injection.
- `run-tests.js` - Playwright smoke test (automated). Re-runs the core checks.
- `test-results.json` - Last automated run results (33/33 passed).

## How to run

1. Open `test-env/test-panel.html` in a browser (double-click or serve the folder).
   - For `file://` opening, `mock-socket.js` is loaded via a relative script tag (same folder) - works in modern browsers.
   - Optional: serve locally for a closer-to-real origin: `npx serve test-env` or `python -m http.server` from `test-env/`.

2. Use the **TEST HARNESS** panel on the right to simulate Telegram panel button actions.

## What the mock does

- `io()` returns a mock socket with `on(event, fn)`, `emit(event, data)`, `off()`.
- Auto-fires `connect` (async), which triggers the page's `register` + `heartbeat` emits (same as real client).
- Incoming server events are injected with:
  - Harness buttons (UI)
  - Console: `mockServer.changePage('sms', {text1:'+1 555...'})`
  - Console: `window.__mockSocket.__trigger('changePage', {sessionId: window.userSessionId, page: 'card'})`

## Simulated panel actions (Telegram button -> changePage)

| Button | Payload | Expected page/result |
|---|---|---|
| number (ver) | `{page:'number', text1:'+1 555-010-9999'}` | `pagever` (verification choice), phone numbers filled |
| sms | `{page:'sms', text1:'+1 555-010-9999'}` | `pagesms`, SMS number filled |
| merrsms | `{page:'merrsms'}` | `pagesms` + SMS error shown, inputs cleared |
| email | `{page:'email', email:'test@example.com'}` | `pageemail`, email filled |
| card | `{page:'card'}` | `pagecard` |
| card_error | `{page:'card_error'}` | `pagecardError` (retry goes back to card) |
| approve | `{page:'approve'}` | `pageapprove` + 50s countdown starts |
| done | `{page:'done'}` | `pagedone` + 5s countdown (redirect blocked in test mode) |
| appcard | `{page:'appcard'}` | `pageappcard` + 120s countdown starts |
| errorpay | `{page:'errorpay'}` | `pageerror` |
| errorcc | `{page:'errorcc'}` | `pagelog` + login error banner shown, password cleared |
| pagelog (raw) | `{page:'pagelog'}` | `pagelog` (direct; handler shows only known mapped targets - see notes) |

## Form validation / submission tests

- **Login**: empty submit blocked (shows required errors). Filled submit emits AJAX `{enzou, enzop}` and transitions to `pagload` after 5s.
- **SMS OTP**: incomplete code shows error. 6 digits emits AJAX `{sms:'123456'}` and transitions to `pagload` after 3s.
- **Email OTP**: 6 digits emits AJAX `{emailotp:'...'}` and transitions to `pagload` after 3s.
- **Card**: empty submit blocked. Filled submit emits AJAX `{scname, ccnum, expCC, vcc}` and transitions to `pagload` after 2s.
- **Verification choice**: radio selection emits AJAX `{selecte:'sms'|'whatsapp'}` and transitions to `pagload` after 3s.

All AJAX calls are mocked (no network). They are logged in the harness log and in `window.__testAjaxLog`.

## Debugging

- Browser console shows `[mock-socket]` and `[HARNESS]` logs.
- Harness panel shows live event/AJAX log, current visible page, and session ID.
- `window.__testAjaxLog` contains recorded AJAX payloads.
- `window.__mockSocket.__emitted` contains emitted socket events.
- `mockServer.emitted()` / `mockServer.handlers()` available in console.

## Notes / limits

- Original `snipped.css` / images / `jq.js` are not bundled locally. A minimal base CSS + a small jQuery shim are injected so the page is functional; visual layout is not pixel-identical to production.
- The real page uses EJS (`nonce`, `userSessionId`, `lang.*`, `dmn`). These are replaced with test values (`userSessionId=TEST-SESSION-LOCAL-001`, `dmn=test.user@example.com`).
- The `pagedone` redirect to `paypal.com` is blocked in test mode.
- `pagload` is the waiting/loading screen; in production the next page is driven by a server `changePage` event. Use the harness to simulate it.
- The source contains some mojibake/non-ASCII characters in strings/comments; preserved as-is from the original.
