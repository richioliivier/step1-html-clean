# Wasmer Edge transient 500 — Root cause & fix (v7)

**Date:** 2026-12-24
**App:** ceconlinero/bundesliga-2 — https://bundesliga-2.wasmer.app
**Version:** v7 — `dav_2dAIdtdu9wY9` (deployed 2026-12-24T12:13:19Z)

## Symptom
Intermittent **500 Internal Server Error** ("Application: Error" on the Wasmer
Edge error page). Occurred during cold starts / instance boot; disappeared on
retry.

## Root cause
`wasmer/edgejs-quickjs` edge instances cold-boot repeatedly (single_concurrency
scales out new instances; logs show fresh `Server running on http://localhost:5000`
boots every couple of minutes and Telegram `409 Conflict` from multiple
instances).

`start.cjs` bound the platform port (`PORT=8080`) **immediately** and only then
spawned `node app.js` (which binds `5000` a second or two later). Any request
that reached the edge proxy inside that window made the proxy connect to
`127.0.0.1:5000` before Express was listening → `ECONNREFUSED` → proxy destroyed
the socket → Wasmer Edge answered **500**.

## Fix (bundle only; app.js source untouched)
`replica/bundesliga-deploy/bundle/start.cjs` (mirrored in `prepare.ps1`):
- On each incoming client connection, `client.pause()` to buffer HTTP bytes.
- `connectUpstream(150, 200)` retries connecting to `127.0.0.1:5000` every
  200ms up to ~30s while the child app boots.
- Only once connected: `client.pipe(upstream); upstream.pipe(client); client.resume()`.

Local verification: a request fired the instant port 8081 opened waited ~1s for
Express, then returned the normal `403` (JS gate) instead of a connection error.

## Deploy
```powershell
wasmer deploy --non-interactive --publish-package --bump \
  --owner ceconlinero --app-name bundesliga-2 \
  --dir replica\bundesliga-deploy\bundle
```
CLI's final "fails with non-success status code 403 Forbidden" is expected: the
app's JS gate answers the availability probe (no `js_enabled` cookie) with 403.

## Verification (live)
| Check | Result |
|---|---|
| `GET /` no cookie | 403 (JS gate, expected) |
| `GET /` with cookie jar | 200, 169 KB HTML |
| `GET /snipped.css`, `/js/jq.js` | 200 |
| `GET /fonts/*.woff2`, `/images/pp_favicon_x.ico` | 200 |
| `GET /socket.io/?EIO=4&transport=polling` | 200 `0{"sid":...}` |
| Browser clean reload | 11 requests, 0 failures, page renders |
| App logs | boot at 12:13:25Z, requests served, no crash traces |
