# Shared recon brief — https://pal-2.wasmer.app/

Read this file once; do NOT re-fetch the full HTML body (~20KB) unless your assignment explicitly asks for a specific remote asset.

## Hosting / headers (verified live)

`https://pal-2.wasmer.app/` → HTTP 200
- `X-Powered-By: PHP/8.3.36`
- `x-phpix-version: 0.3.1`
- `x-wasmer-request-id: c46cd0b9-47cf-425b-b082-a2f6addd1f05`
- `x-edge-request-outcome: success`, `x-edge-rty: w`, `x-edge-region: fr-roub1`, `x-edge-app-version-id: dav_KGzIxtYuYV9r`
- `Content-Type: text/html; charset=utf-8`
- `Set-Cookie: panel_locale=en-EN; expires=...; Max-Age=2592000; path=/; secure; SameSite=Lax` (truncated in console)
- `x-robots-tag: noindex, nofollow, noarchive, nosnippet`, `referrer-policy: no-referrer`

`https://pal-2.wasmer.app/?action=check&sid=test` → HTTP 200 `application/json; charset=utf-8`
- `cdn-cache-control: no-store`, `cloudflare-cdn-cache-control: no-store`
- `Cache-Control: no-cache, no-store, must-revalidate`, `Pragma: no-cache`, `Expires: 0`
- same PHP/Wasmer edge headers and `panel_locale` cookie

Static asset host: `https://piiip.pages.dev/` (Cloudflare Pages)
- `Server: cloudflare`, `CF-RAY: ...-LIS`, `Access-Control-Allow-Origin: *`, `Cache-Control: public, max-age=0, must-revalidate`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`
- Assets referenced by HTML:
  - `https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css` (crossorigin, no-referrer)
  - `https://piiip.pages.dev/preferences/styles-shared.css`
  - `https://piiip.pages.dev/preferences/js/config.js`
  - `https://piiip.pages.dev/preferences/js/main.js`
  - `https://piiip.pages.dev/preferences/vendor.min.js` (defer)
  - `https://piiip.pages.dev/preferences/styles-tips.css` (inside decoy template)

## Front-end HTML structure

- `<html lang="en" translate="no" class="step-loading">`, `<meta name="robots" content="noindex,nofollow,noarchive,nosnippet">`, `<meta name="google" content="notranslate">`, `<meta name="referrer" content="no-referrer">`, empty `<title>` (zero-width char).
- `<style>` hides scrollbars globally; `#panel-boot-splash` fixed white full-screen flex loader (`z-index:2147483645`, `pointer-events:none`); `html:not(.step-ready) #root { visibility:hidden; opacity:0 }`; `html.step-ready #panel-boot-splash { display:none }`, `html.step-ready #root { visibility:visible }`; `@media (max-width:768px),(hover:none) and (pointer:coarse)` mobile overflow overrides.
- `<style id="panel-ext-guard">` hides `iframe#savepage-download-iframe`, `iframe[data-savepage-key]`, `iframe[src^="chrome-extension://dhhpefjklgkmgeafimnjhojgjamoafof"]`, `mooikfkahbdckldjjndioackbalphokd`, `mlomiejdfkolichcflejclcbmpeaniij`, `[id^="savepage-"]`.
- `<div id="root" class="notranslate" translate="no" data-k="20776e357b1e942f0d95189ba140317415769f3dd442c6e5b4fb51e02a95d302" data-dt="1" data-xb="1"></div>`
- `<script>window.__panelBootLoaderMs=2000;window.__panelColdIntro=0;window.__panelPageStart=Date.now();</script>`
- `<body class="notranslate bg-logo-spe" translate="no">`
- Inline script IDs/order: `panel-source-decoy-strip` (removes `#panel-static-source-decoy`), `panel-source-decoy-js`, `panel-ext-guard-js-inline`, `panel-devtools-guard-js-inline`, then hash/locale helpers, then poll shell, then the 3 Cloudflare Pages scripts + vendor.min.js.

## Guard / decoy mechanism

- `panel-source-decoy-js`: defines `DECOY_TIP`, `DECOY_TIPS_CSS`, `KEEP_SCRIPT = '#panel-source-decoy-js,#panel-source-decoy-strip,#panel-ext-guard-js-inline,#panel-devtools-guard-js-inline'`, `DETECT_URL="?action=devtools_detect"`, `TIPS_URL="?step=tips"`. `swapToTipsDecoy()` sets `window.__panelSourcePoisoned`, sets title "Daily Tip", removes head link/script/style except KEEP_SCRIPT, injects decoy CSS, replaces body with `.container/.title("Daily Insight")/.tip`, removes `#root`, savepage nodes, extra scripts. Exposes `__panelPoisonSource`, `__panelGoTips`, `__panelBlockViewSource` (POSTs JSON `{reason:'key_view_source', sw, sh, lang}` then redirects to `?step=tips`).
- `panel-ext-guard-js-inline`: `BLOCK_EXT=1`, `EXT_IDS` = 3 chrome extension IDs above, `PURGE_SEL`; `scanExtensions()` via `MutationObserver` + `setInterval(120)`; `reportExtension(reason, hit)` POSTs `?action=extension_detect` JSON `{reason, hit, sw, sh, lang}` then `window.location.replace(?step=tips)` with random hash after 400ms; click capture on `[id^="savepage-"]`.
- `panel-devtools-guard-js-inline`: `WIDTH_GAP=120`, `HEIGHT_GAP=120`; blocks F12, Ctrl+Shift+I/J/C, Ctrl+U (keydown capture, preventDefault + stopImmediatePropagation), contextmenu (except inputs/contenteditable); `detectPanel()` every 500ms checks `outerWidth-innerWidth` and `outerHeight-innerHeight` gaps >120 twice → `blockDev('devtools_panel')`; `debugger;` timing check every 2500ms (>120ms → `blockDev('devtools_debugger')`); `blockDev` POSTs `?action=devtools_detect` JSON `{reason, sw, sh, vw, vh, ow, oh, lang, platform, mobile}` then poison + redirect after 30ms. Mobile UA skips panel/debugger detection.
- `<template id="panel-static-source-decoy" hidden>` contains a static Daily Tip decoy HTML referencing `styles-tips.css`, tip "Stay patient and trust your journey."

## Poll shell / state machine (inline JS)

- `stepMap.panelToSlug`: `{0:"s00",1:"s01",20:"s11",16:"s02",10:"s03",15:"s04",21:"s05",18:"s10",14:"s06",17:"s07",19:"s08",22:"s09",23:"s12"}`; `slugToPanel` is inverse.
- `POLL_INTERVAL_MS=80`, `POLL_INTERVAL_FAST_MS=35`; watchdog `setInterval(200)`; `visibilitychange`/`focus` trigger immediate poll.
- `panelCheckUrl(sid)` = `<path>?action=check&sid=<sid>&t=<Date.now()>&r=<rand6>`; fetch `cache:'no-store', credentials:'same-origin'`, expects JSON `{ok, step, slug, admin_nav_slug, panel_tick, admin_seq, awaiting_admin, step_ery}`.
- `readSid()`: `?sid` → `localStorage('panel_sid')` → cookie `panel_sid`.
- `sendHeartbeat()`: POST `<path>?action=heartbeat` with `FormData {sid, step}` every 15000ms; response JSON `{sid}` → stored in `localStorage('panel_sid')` + cookie `panel_sid=...; path=<dir>; max-age=3600; SameSite=Lax`.
- `sessionStorage` keys: `panel_ack_admin_seq_<sid>`, `panel_ack_panel_tick_<sid>`, `panel_s01_submit_wait`, `panel_s01_wait_modal`, `panel_back_ts`.
- `s01→s02` navigation gated by `allowS01ToS02` (`__panelS01SubmitWait`, sessionStorage flag, or `params.has('wit') && data.awaiting_admin`). Admin push (`adminSeq > ackSeq` or `panelTick > ackTick`) triggers `hardAdminRedirect` with `_r=<Date.now()>`, `adminForce`, `forceReload`, plus fallback `location.href` at 250ms and `location.assign` at 500ms.
- URL params: `step`, `sid`, `wit`, `ery`, `s08`, `locale`; random 16-char `[a-z0-9]` hash appended via `__panelWithStepHash` / `__panelEnsureStepHash`; `locale` hardcoded `"en-US"` in inline script (cookie `panel_locale`).
- Helpers: `__panelNavigate`, `__panelLoadFragment`, `__panelAppendLocaleToUrl`, `__panelEnsurePoll`, `__panelPollResetBoot`.

## Workspace

`C:\Users\ASUS TUF\Documents\project\hybrid hosting methode` (empty at recon time). Each agent should write only inside its own assigned subdirectory to avoid conflicts.
