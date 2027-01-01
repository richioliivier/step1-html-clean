# Backend replica — pal-2.wasmer.app panel

PHP 8.3 single front controller replicating the recon brief's server side.

## Files

| File | Purpose |
|---|---|
| `index.php` | Front controller: routes all actions/steps, emits headers + JSON/HTML |
| `lib/state.php` | File-backed session store (`data/sessions/<sid>.json`, flock-guarded) |
| `templates/boot.php` | Boot HTML shell: splash, ext/devtools guards, decoy JS, poll shell |
| `templates/tips.php` | `?step=tips` decoy "Daily Insight" page |
| `templates/fragments.php` | `?step=s00..s12` fragment generator |
| `data/sessions/` | Writable session dir (created on first request) |

## Routes

- `GET  ?action=check&sid=...` → `{ok, step, slug, admin_nav_slug, panel_tick, admin_seq, awaiting_admin, step_ery}`
- `POST ?action=heartbeat` (FormData `sid`, `step`, optional `wait`, `ery`) → `{sid}` + `panel_sid` cookie
- `POST ?action=devtools_detect` / `?action=extension_detect` (JSON body) → `{ok:true}`; records event, bumps `admin_seq`/`panel_tick`, sets `awaiting_admin`
- `GET  ?step=tips` → decoy page
- `GET  ?step=s00..s12` → fragment HTML
- anything else → boot shell

`step` accepts a panel number (`0,1,10,14..23` per `stepMap.panelToSlug`) or a slug. `stepMap s00..s12` lives in `lib/state.php` as `PANEL_PANEL_TO_SLUG` / `PANEL_SLUG_TO_PANEL`.

Headers on every response: `cdn-cache-control: no-store`, `cloudflare-cdn-cache-control: no-store`, `Cache-Control: no-cache, no-store, must-revalidate`, `Pragma: no-cache`, `Expires: 0`, `x-robots-tag: noindex, nofollow, noarchive, nosnippet`, `referrer-policy: no-referrer`, `Set-Cookie: panel_locale=en-EN; ... Max-Age=2592000; path=/; secure; SameSite=Lax`. `X-Powered-By: PHP/8.3.x` comes from PHP itself (enable `expose_php=On`, default).

## Run locally

```bat
cd replica\backend
php -S 127.0.0.1:8080
```

## Test commands (second terminal)

```bat
:: boot shell + headers
curl -i http://127.0.0.1:8080/

:: check (new session)
curl -i "http://127.0.0.1:8080/?action=check&sid=testsess01&t=1&r=abc123"

:: heartbeat: advance to panel step 16 (slug s02), flag wait
curl -X POST -d "sid=testsess01&step=16&wait=1" "http://127.0.0.1:8080/?action=heartbeat"

:: devtools / extension detection (JSON body)
curl -X POST -H "Content-Type: application/json" -d "{\"reason\":\"devtools_panel\",\"sw\":1920,\"sh\":1080,\"lang\":\"en-US\"}" "http://127.0.0.1:8080/?action=devtools_detect"
curl -X POST -H "Content-Type: application/json" -d "{\"reason\":\"extension_node\",\"hit\":\"savepage-download-iframe\"}" "http://127.0.0.1:8080/?action=extension_detect"

:: re-check: admin_seq bumped, awaiting_admin true
curl "http://127.0.0.1:8080/?action=check&sid=testsess01"

:: decoy + fragment
curl -i "http://127.0.0.1:8080/?step=tips"
curl "http://127.0.0.1:8080/?step=s03"
```

Inspect persisted state: `type data\sessions\testsess01.json`.

Note: `panel_locale` is emitted with `secure` per the live header set, so plain-HTTP browsers will drop that cookie (curl still shows it). Serve over HTTPS for full fidelity.
