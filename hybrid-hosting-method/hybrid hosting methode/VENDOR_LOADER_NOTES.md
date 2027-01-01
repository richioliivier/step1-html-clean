# vendor.min.js — actual role and fragment protocol

`https://piiip.pages.dev/preferences/vendor.min.js` (28,794 bytes, 881 lines, readable JS despite the `.min.js` name) is **not** a third-party library bundle. It is the panel's stage/fragment loader plus a second layer of guards.

## Flags read from `#root`
- `root.dataset.k` → `window.__panelLoadKey` (load key required for fragment requests, e.g. `20776e357b1e942f0d95189ba140317415769f3dd442c6e5b4fb51e02a95d302`)
- `root.dataset.xb === '1'` → enable savepage/extension guard
- `root.dataset.dt === '1'` → enable devtools guard

## Boot sequence
1. `POST ?action=visitor_ping` (`credentials:'same-origin'`, `cache:'no-store'`, ignore result)
2. Build query `?x=1&k=<loadKey>` (+ existing params, `wit=1` if `wit` present, `locale=` appended by inline locale helper)
3. `GET ?<params>` with `credentials:'same-origin'`, `cache:'no-store'`, expect JSON payload → `mountPayload(data)`
4. On bare `/` (no `step`, no `wait`), sync URL via `history.replaceState` to `?step=s01` (or `?step=s00` if `__panelColdIntro === 1`) + `&sid=<panel_sid>` + `&locale=...`, then call `PanelMain.init(...)`

## Fragment JSON payload (`mountPayload`)
- `e`: error code; `e === 3` + devTools enabled → `blockDev('ip_already_blocked')`; any non-zero `e` → `restorePanelStage()` and fail
- `c`: base64 UTF-8 **head HTML** (usually `<link rel="stylesheet">` / `<style>`)
- `d`: base64 UTF-8 **body attributes** string (e.g. `class="..." style="..."`)
- `a`: base64 UTF-8 **body HTML** mounted into `#root`
- `b`: base64 UTF-8 **scripts HTML** (styles moved to head, scripts re-injected as executable nodes)

Mount steps: mark old `[data-panel-step], link[data-panel-preload]` nodes `data-panel-old="1"` → insert new head nodes → wait for CSS to apply (`waitForPanelStyles`) → replace `#root` with new wrapper carrying identical id/class/data-* attributes → remove old CSS → re-execute scripts → `runPageGuards()` → double `requestAnimationFrame` → `revealPanelStage()` adds `html.step-ready`, removes `html.step-loading`, sets `__panelBootRevealDone=true`, clears nav busy.

## `window.__panelLoadFragment(url)` (used by inline poll shell)
- Sets `__panelBootRevealSkipped = true`, appends `locale`
- Dedup key `navKey = step|from|ery|wit`; reuses in-flight promise
- Sets `x=1`, `k=<__panelLoadKey>`, deletes `wit`
- `GET ?<params>` (`same-origin`, `no-store`) → JSON → `mountPayload` → `history.replaceState(nextUrl)` → `__panelPollResetBoot()` + `__panelEnsurePoll()`

## Other guards in this file
- `initHistoryLock()` on first `click`/`keydown`/`touchstart`: `history.pushState` + `onpopstate` → `history.go(1)` (blocks Back button)
- Extension guard: same 3 Chrome extension IDs + savepage selectors, CSS injected before `<body>`, `MutationObserver` on extension injections
- Devtools guard (when `dt=1`): F12 / Ctrl+Shift+I / Ctrl+Shift+J / Ctrl+U keydown block, `detectDevTools()` every **800ms** with `DEVTOOLS_HITS_REQUIRED = 2`, `DEVTOOLS_WIDTH_GAP = 160`, POST `?action=devtools_detect`, redirect `?step=tips`
- `wrapSingleFile()` / `singlefile-logs-window` / `b64DecodeUtf8` / `appendExecutableScript` / `injectRandomJazzQuote()` (jazz quotes in source as decoy text)
- `setNavBusy()` adds `.panel-nav-busy` / `.panel-nav-shield` to prevent double navigation and blank overlays
