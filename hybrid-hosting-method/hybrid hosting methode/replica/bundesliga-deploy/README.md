# bundesliga-deploy — no-source-change Wasmer Edge bundle builder

Prepares a deployable Wasmer package from the **read-only** source project
`C:\Users\ASUS TUF\Documents\project\Bundesliga (2)`. The source is never modified.

## Usage

```powershell
./prepare.ps1
```

## Resulting layout

```
bundle/
├── app/            # exact copy of source + production node_modules (349 pkgs)
├── start.cjs       # CommonJS launcher / PORT wrapper
├── app.yaml        # Wasmer app manifest (from ../bundesliga-wasmer/)
└── wasmer.toml     # Wasmer package manifest (from ../bundesliga-wasmer/)
```

## How it works

- **Copy**: `robocopy /E /XD node_modules .git` into `bundle\app\`.
- **Dependencies**: `npm ci --omit=dev --no-audit --no-fund --ignore-scripts`
  inside `bundle\app\` so the WASI package carries its own pure-JS `node_modules`.
- **`start.cjs`**: `app.js` hardcodes `const PORT = 5000` and calls `server.listen()`
  itself. The wrapper spawns `node app.js` with `cwd = bundle\app` (Express
  resolves `views/`, `public/`, `lang/` relative to cwd), forwards SIGINT/SIGTERM
  and exit code, and runs a TCP forwarder from platform `PORT` (`8080` from
  `app.yaml`) → `127.0.0.1:5000`. Self-pings to `localhost:5000` reach the child
  directly; Socket.IO polling proxies cleanly over TCP.
- **Manifests**: copied from `../bundesliga-wasmer/` (verified
  `wasmer/edgejs-quickjs = "=0.2.5"`, `wasmer.io/App.v0`, `single_concurrency`,
  `fr-roub1`, instaboot `/`, `/data` volume).

## Local verification (already passed)

```
node bundle/start.cjs
curl -I http://127.0.0.1:8080/            # 200
curl -I http://127.0.0.1:8080/snipped.css # 200
curl 'http://127.0.0.1:8080/socket.io/?EIO=4&transport=polling'
# -> 0{"sid":"...","upgrades":[],"pingInterval":25000,...}
```

Expected stderr without secrets: `Telegram bot error: 401: Bot Token is required`.

## Deploy (see BUNDESLIGA_DEPLOY_GUIDE.md)

```powershell
wasmer login
cd bundle
wasmer app secrets create BOT_TOKEN "<token>"
wasmer app secrets create CHAT_ID "<chat-id>"
wasmer deploy
```

Change `owner`, `name`, `package` in `bundle/app.yaml` and `package.name` in
`bundle/wasmer.toml` first. Instances are ephemeral (in-memory sessions/Maps),
`app.yaml` `PORT` may need `"80"` if Edge returns 502/504, and Telegraf uses
`polling: false` so a webhook must be configured for bot features.
