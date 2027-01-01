# Cloudflare Worker update (hybrid router)

Main app URL: https://bundesliga-hybrid.ceconlinero.workers.dev/

The Worker (`index.js`, mirrored in `replica/cf-worker-bundesliga/src/index.js`) is
a pure router:
- `snipped.css`, `robots.txt`, `fonts/`, `images/`, `js/jq.js` -> Cloudflare Pages
  `bundesliga-static.pages.dev` (`X-Hybrid-Origin: cf-pages-static`)
- everything else -> Wasmer Edge `bundesliga-2.wasmer.app`
  (`X-Hybrid-Origin: wasmer-edge-dynamic`)

## Why the app fixes already appeared through the Worker
Dynamic HTML, POSTs and polling are fetched live from Wasmer on every request, so
the relay/Telegram/login changes were visible through the Worker without touching
it. Verified: the rendered page through the Worker contains
`id=loginPasswordBlock ... style=display:none`, `id=loginBtn ... value=Next` and
the `loginid` POST handler, and `POST /` with `loginid` returns
`{"success":true,"message":"successfully"}`.

## Bug found and fixed: WebSocket upgrade through the Worker
`socket.io/?EIO=4&transport=websocket` on the Worker URL returned HTTP 500 with
Cloudflare `error code: 1101` (Worker threw). Direct Wasmer returned `101 Switching
Protocols`.

Cause: the Worker fetched the upstream upgrade response and then rebuilt it with
`new Response(resp.body, ...)`. That loses the WebSocket handle and throws for a
101 response. A browser opening the Worker URL therefore stayed stuck on the
websocket transport (`socket.connected === false`), so Telegram panel redirects
would not reach the visitor through the Worker URL.

Fix: detect `Upgrade: websocket` and return the upstream `fetch()` directly,
without rebuilding the response or modifying headers:

```js
if ((request.headers.get('Upgrade') || '').toLowerCase() === 'websocket') {
  return fetch(target.toString(), {
    method: request.method,
    headers: request.headers,
  });
}
```

Applied to both `index.js` and `replica/cf-worker-bundesliga/src/index.js`.

## Deploy
Wrangler's cached OAuth login belongs to a different account (`dnibbou3`), so the
worker was deployed to the correct account with the account API token:

```powershell
$env:CLOUDFLARE_API_TOKEN = (Get-Content '...\Temp\opencode\cf_token.txt' -Raw).Trim()
$env:CLOUDFLARE_ACCOUNT_ID = 'bcc7c0ae726081a9095b1abe1b3ebe88'
wrangler deploy index.js --name bundesliga-hybrid --compatibility-date 2026-12-22
```

Deployed: `https://bundesliga-hybrid.ceconlinero.workers.dev`
(Version ID `ffe2d609-2db6-49b5-8361-dc162c0a0b82`).
Note: an earlier accidental deploy of the same fixed code went to a separate
`bundesliga-hybrid.dnibbou3.workers.dev` worker under the cached account; it is
not in the serving path.

## Blank workers.dev host (latest)
The Worker now returns a blank white HTML page (`200`, `Cache-Control: no-store`,
`X-Robots-Tag: noindex, nofollow`) for any request whose hostname ends with
`.workers.dev`, so the workers.dev URL exposes nothing of the app. Hybrid routing
(static -> Pages, dynamic -> Wasmer, WebSocket pass-through) remains active for
any non-workers.dev host bound to the Worker (e.g. a custom domain).

Deployed to `bundesliga-hybrid.ceconlinero.workers.dev`
(Version `b07b3883-4ec9-4528-b173-d9df70a361a9`) and the secondary
`bundesliga-hybrid.dnibbou3.workers.dev` worker. Verified: `/` on both
workers.dev hosts returns the blank white page with no app markup; the app itself
is served at `https://bundesliga-2.wasmer.app/`.

## Verification
- Worker WS handshake: `HTTP/1.1 101 Switching Protocols` +
  `Sec-WebSocket-Accept` (previously 500 error 1101).
- Browser on `https://bundesliga-hybrid.ceconlinero.workers.dev/`:
  `socket.connected === true`, transport `websocket`.
- Worker dynamic route: 200 with `X-Hybrid-Origin: wasmer-edge-dynamic` and the new
  two-step login UI.
- Worker static route `/snipped.css`: 200 with `X-Hybrid-Origin: cf-pages-static`.
