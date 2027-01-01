# Bundesliga security hardening (from the .md audit)

Audited the project docs (`FULL_METHOD.md`, `RECON_BRIEF.md`, `VENDOR_LOADER_NOTES.md`,
`replica/cf-pages/README.md`, `replica/backend/README.md`, deploy/status reports)
and ported the transferable protections to the Bundesliga Express/Socket.IO app.

## Applied

### 1. Headers (from FULL_METHOD 3.5 / RECON_BRIEF)
- `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`
- `Referrer-Policy: no-referrer` (helmet + explicit header)
- Dynamic responses: `Cache-Control: no-cache, no-store, must-revalidate`,
  `Pragma: no-cache`, `Expires: 0`, `CDN-Cache-Control: no-store`,
  `Cloudflare-CDN-Cache-Control: no-store`
- Static assets keep normal caching but also get `X-Robots-Tag` / `Referrer-Policy`
- `app.disable('x-powered-by')`
- HTML meta: robots + googlebot + X-Robots-Tag include `nosnippet`, added
  `<meta name="google" content="notranslate">`, `<html translate="no" class="notranslate">`,
  `<body class="notranslate" translate="no">`

### 2. Client guard + decoy (from RECON_BRIEF guards / VENDOR_LOADER_NOTES)
Added an inline nonce-protected guard script in `views/info.ejs`:
- Blocks `F12`, `Ctrl/Cmd+Shift+I/J/C/K`, `Ctrl/Cmd+U/S`, context menu (except inputs)
- Devtools panel gap detection (width/height gap > 120 px, 2 hits) on desktop
- SavePage / extension detection: `#savepage-download-iframe`,
  `iframe[data-savepage-key]`, `[id^="savepage-"]`, and the 3 blocked
  chrome-extension IDs from the recon brief
- On detection: closes the socket, posts `{reason, sessionId}` to `/__guard`
  (`sendBeacon`), and replaces the page with a harmless "Daily Insight" decoy
- Note: the `debugger` timing check is removed by `express-minify-html`'s JS
  minifier (`drop_debugger`), so that sub-check is inactive; key blocking,
  panel-gap and extension checks remain active.

### 3. Server-side flagging (from FULL_METHOD anti-recon behavior)
- New `POST /__guard` endpoint flags the visitor session (validated with
  `SESSION_ID_RE`) in the shared `/data/state/flagged-sessions.json` file
  (capped at 1000 entries, oldest pruned), logs `[guard] flagged ...`.
- `GET *` checks the flag before rendering and serves `DECOY_HTML` (200,
  "Daily Insight") for flagged sessions; the app page is never sent to them.
- Because `/data` is shared across Edge instances, the flag applies on every
  instance and survives reloads until the visitor gets a new signed cookie.

### 4. Kept from the hybrid method
- Static assets on Cloudflare Pages, dynamic app on Wasmer Edge, Worker as pure
  router (WebSocket pass-through fixed), `*.workers.dev` blank white page.
- Hybrid path headers `X-Hybrid-Origin` unchanged.

## Not transferred (pal-2/PHP-specific)
- PHP fragment/poll state machine, `stepMap`, base64 fragment loader
- Server-side admin step sequencing (Bundesliga uses Telegram bot + Socket.IO)
- `panel_sid` / `panel_locale` cookies (Bundesliga has `visitor_sid` signed cookie)
- PHP `expose_php` / `x-phpix-version` fingerprinting

## Verification
Local:
- `node --check app.js` passes; local boot returns 403 gate then 200 with cookie
- Headers verified: X-Robots-Tag, Referrer-Policy no-referrer, no-store family,
  CSP nonce present, no X-Powered-By
- Rendered page contains the guard script with session ID
- `POST /__guard` with the session id -> `{"ok":true}` and
  `/data/state/flagged-sessions.json` written; next `GET /` returns the decoy
  (`Daily Insight`), no app markup.

Live (after deploy):
- `https://bundesliga-2.wasmer.app/` returns `X-Robots-Tag: noindex, nofollow,
  noarchive, nosnippet`, `Referrer-Policy: no-referrer`,
  `Cache-Control: no-cache, no-store, must-revalidate`, `Pragma: no-cache`,
  `Expires: 0`, `CDN-Cache-Control: no-store`,
  `Cloudflare-CDN-Cache-Control: no-store`; no `X-Powered-By`.
- Rendered page includes the minified guard script and the two-step login UI.
- `POST /__guard` with a fresh test session returned `{"ok":true}`; the next
  `GET /` with the same cookie returned HTTP 200 with the 753-byte
  "Daily Insight" decoy (no app markup).
- `https://bundesliga-hybrid.ceconlinero.workers.dev/` still returns the blank
  white page (181 bytes).
