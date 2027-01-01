# Local Test Report - info.ejs Panel

Date: 2026-03-12
Environment: local file (`test-env/test-panel.html`) opened via Playwright Chromium (headless) + manual-equivalent harness
Source copied from: `replica/bundesliga-deploy/bundle/app/views/info.ejs`

## Setup

- Copied `info.ejs` to `test-env/test-panel.html`.
- Replaced EJS tags (`userSessionId`, `nonce`, `dmn`, `lang.*`) with test values.
- Replaced `/socket.io/socket.io.js` with local `mock-socket.js`.
- Replaced `./js/jq.js` with an inline minimal jQuery shim (only methods used by this page: selector `.val/.parent/.find/.removeClass/.addClass/.text/.on/.css`, and `$.ajax`).
- Added mock AJAX recorder (`window.__testAjaxLog`) and a local test harness UI (panel buttons + custom event sender + log + state dump).
- Blocked the `pagedone` redirect to `paypal.com` in test mode.

## Automated smoke test result

Command: `node .\test-env\run-tests.js` (from project root)

**Result: 33/33 PASS, 0 FAIL**

| # | Check | Result | Notes |
|---|---|---:|---|
| 1 | Page loads | PASS | Title renders (mojibake from original source encoding) |
| 2 | Mock socket created | PASS | `window.__mockSocket.__isMock === true` |
| 3 | Socket emits `register` on connect | PASS | Payload includes `sessionId` |
| 4 | Socket emits `heartbeat` | PASS | Initial + interval heartbeat observed |
| 5 | Initial visible page is `pagelog` | PASS | Only `pagelog` visible on load |
| 6 | Harness panel buttons exist | PASS | 12 panel-action buttons rendered |
| 7 | `changePage number` -> `pagever` | PASS | Correct page shown |
| 8 | `number` sets phone text | PASS | `#numberphone` updated from `text1` |
| 9 | `changePage sms` -> `pagesms` | PASS | Correct page shown |
| 10 | `changePage merrsms` -> `pagesms` | PASS | Correct page shown |
| 11 | `merrsms` shows SMS error | PASS | `#errsms` visible, inputs cleared |
| 12 | `changePage email` -> `pageemail` | PASS | Correct page shown |
| 13 | `email` sets email text | PASS | `#emailaddresspageemail` updated |
| 14 | `changePage card` -> `pagecard` | PASS | Correct page shown |
| 15 | `changePage card_error` -> `pagecardError` | PASS | Correct page shown |
| 16 | `changePage approve` -> `pageapprove` | PASS | Correct page shown |
| 17 | `approve` timer starts | PASS | 50s countdown initialized |
| 18 | `changePage appcard` -> `pageappcard` | PASS | Correct page shown |
| 19 | `changePage done` -> `pagedone` | PASS | Correct page shown |
| 20 | `done` countdown starts | PASS | 5s countdown initialized |
| 21 | `changePage errorpay` -> `pageerror` | PASS | Correct page shown |
| 22 | `changePage errorcc` -> `pagelog` | PASS | Correct page shown, password cleared, error banner shown by handler |
| 23 | Wrong `sessionId` ignored | PASS | Mismatched session does not switch page |
| 24 | Login empty submit blocked | PASS | Stays on `pagelog`, required validation runs |
| 25 | Login submit emits AJAX | PASS | `{enzou, enzop}` captured |
| 26 | Login transitions to `pagload` | PASS | After the page's own 5s delay |
| 27 | SMS incomplete code shows error | PASS | Error shown when code not complete |
| 28 | SMS 6-digit code submits AJAX | PASS | `{sms:"123456"}` captured |
| 29 | Card empty submit blocked | PASS | Stays on `pagecard` |
| 30 | Card submit emits AJAX | PASS | `{scname, ccnum, expCC, vcc}` captured |
| 31 | Card transitions to `pagload` | PASS | After 2s delay |
| 32 | Harness button click triggers page change | PASS | UI button -> mock changePage -> page switches |
| 33 | No fatal JS page errors | PASS | No uncaught page errors (missing asset 404s ignored) |

## What works locally

- **Mock socket system**: `io()` shim, connect event, `register` emit, heartbeat emit/interval, incoming `changePage` dispatch.
- **Panel button simulation**: harness buttons inject `changePage` events with correct payload shape (`sessionId`, `page`, optional `text1`/`email`).
- **Session guard**: events with wrong `sessionId` are ignored (matches frontend logic).
- **Page transitions**: `number->pagever`, `sms/merrsms->pagesms`, `email->pageemail`, `card->pagecard`, `card_error->pagecardError`, `approve->pageapprove`, `done->pagedone`, `appcard->pageappcard`, `errorpay->pageerror`, `errorcc->pagelog`.
- **Dynamic field updates**: phone number and email values are injected into the target DOM nodes.
- **Special states**: `merrsms` clears OTP inputs and shows error; `errorcc` clears password and shows login error banner.
- **Timers**: approve 50s countdown, appcard 120s countdown, done 5s countdown all start.
- **Form validation/submission flows (frontend side)**: login required validation, SMS OTP completeness validation, card required-field gate, AJAX payload emission, loading-page transitions after submit.
- **Debug tooling**: console logs, harness event/AJAX log, current visible page indicator, state dump, custom event sender, wrong-session toggle.

## What does not work / limitations (expected in local mode)

- **Real backend/API**: no real POST handler. `$.ajax` is mocked to succeed after 150ms; server-side validation, Telegram forwarding, and real session state are not exercised.
- **Real Socket.IO server**: no real server push. You must simulate panel actions via the harness/console.
- **Original styling/assets**: `snipped.css`, `./js/jq.js`, images/fonts are not present locally. A minimal base CSS is injected for usability; visuals are not pixel-identical.
- **jQuery**: replaced by a minimal shim covering only used methods. This is sufficient for the observed code paths but not a full jQuery.
- **`pagedone` redirect**: intentionally blocked in test mode (otherwise it would navigate to paypal.com).
- **Encoding/mojibake**: some source strings/comments contain garbled characters from the original file encoding; preserved to avoid changing behavior.
- **`pagload` progression**: stays on loading screen until a `changePage` event is injected (this mirrors real behavior where server decides next step).

## Files produced

- `test-env/test-panel.html`
- `test-env/mock-socket.js`
- `test-env/run-tests.js`
- `test-env/test-results.json`
- `test-env/README.md`
- `test-env/TEST_REPORT.md`
