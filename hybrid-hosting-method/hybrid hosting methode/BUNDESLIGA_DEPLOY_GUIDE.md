# Deploying `Bundesliga (2)` on Wasmer Edge — same hosting method as `pal-2.wasmer.app`

**Source project `C:\Users\ASUS TUF\Documents\project\Bundesliga (2)` was NEVER modified.** All deployment infrastructure lives under `replica/bundesliga-wasmer/` and `replica/bundesliga-deploy/`.

## 1. Comparison: pal-2 vs Bundesliga

| Area | pal-2 (`pal-2.wasmer.app`) | Bundesliga (`Bundesliga (2)`) |
|---|---|---|
| Runtime | PHP 8.3 WASM (`php/php`), `php/php:php`, `x-phpix-version: 0.3.1` | Node.js >=18, Express 4, EJS, Socket.IO, Telegraf |
| Entry | `index.php` front controller + base64 fragment JSON (`?x=1&k=...`) | Monolithic `app.js` (`npm start` → `node app.js`) |
| Real-time | `GET ?action=check` polling + `POST ?action=heartbeat` | Socket.IO `transports:["polling"]` on same HTTP server |
| State | sid JSON on mounted `/data` | In-memory Maps + `express-session` MemoryStore, random-per-boot secret |
| Static | Cloudflare Pages (`/preferences/*`, ACAO `*`) + Wasmer dynamic origin | `express.static(path.join(__dirname,'public'))` same origin |
| Port | `php -S 0.0.0.0:8080` (Edge proxy → 8080) | **Hardcoded `const PORT = 5000`** (ignores `process.env.PORT`) |
| Secrets | `APP_ENV` etc. | `BOT_TOKEN`, `CHAT_ID` env vars |
| Manifests | `app.yaml` + `wasmer.toml` | Created by this kit (same shape) |

**Identical hosting method:** Wasmer Edge app (`app.yaml kind: wasmer.io/App.v0` + `wasmer.toml`), `scaling.mode: single_concurrency`, `locality.regions: [fr-roub1]`, `capabilities.instaboot.requests: [{path:/}]`, `volumes: [{name:data, mount:/data}]`, env/secrets, `*.wasmer.app` URL + versioned deploys, `wasmer login/deploy/app info/secrets` workflow, `curl -I` verification.
**Different:** Node WASI runtime (`wasmer/edgejs-quickjs = "=0.2.5"`) instead of `php/php`, PORT shim, ephemeral in-memory state (source does not write to `/data`).

## 2. Verified runtime & PORT solution (no source edits)

Registry check (`registry.wasmer.io` GraphQL): `wasmer/node` and `node/node` do **not** exist; `wasmer/edgejs-quickjs` `0.2.5` is live and exposes WASI module `edge` with commands `edge`, `node`, `npm`, `pnpm`. So `wasmer.toml` uses:

```toml
entrypoint = "node"
[dependencies]
"wasmer/edgejs-quickjs" = "=0.2.5"
[fs]
"/app" = "."
[[command]]
name = "node"
module = "wasmer/edgejs-quickjs:edge"
runner = "wasi"
[command.annotations.wasi]
main-args = ["/app/start.cjs"]
env = ["HOME=/tmp", "NODE_ENV=production"]
```

`bundle/start.cjs` solves hardcoded `PORT = 5000`:
1. Spawns `node app.js` with `cwd = bundle/app` (Express resolves `views/`, `public/`, `lang/` relative to cwd), forwards SIGINT/SIGTERM and exit code.
2. Runs a small TCP forwarder from platform `PORT` (`8080` in `app.yaml`, matching pal-2's proven Edge proxy port) → `127.0.0.1:5000`.
3. Self-pings to `localhost:5000` reach the child directly; Socket.IO polling proxies over plain TCP.

`prepare.ps1` copies the source (excluding `node_modules`/`.git`), runs `npm ci --omit=dev --ignore-scripts` inside `bundle/app` (349 pure-JS packages), writes `start.cjs`, and copies the manifests.

## 3. Generated files

```
replica/bundesliga-wasmer/
├── app.yaml        # owner/name/package, single_concurrency, fr-roub1, instaboot, /data, PORT=8080
├── wasmer.toml     # verified wasmer/edgejs-quickjs 0.2.5, /app/start.cjs
└── README.md

replica/bundesliga-deploy/
├── prepare.ps1     # idempotent bundle builder (source untouched)
├── README.md
└── bundle/         # ready-to-deploy Wasmer package
    ├── app.yaml
    ├── wasmer.toml
    ├── start.cjs
    └── app/        # exact source copy + production node_modules
```

## 4. Deploy steps (same workflow as pal-2)

```powershell
# 1. Rebuild clean bundle (does not touch your source)
powershell -ExecutionPolicy Bypass -File "replica\bundesliga-deploy\prepare.ps1"

# 2. Edit bundle\app.yaml owner/name/package and bundle\wasmer.toml package.name
#    to your own Wasmer namespace/app name.

# 3. Login, inject secrets, deploy
wasmer login
cd replica\bundesliga-deploy\bundle
wasmer app secrets create BOT_TOKEN "<telegram-token>"
wasmer app secrets create CHAT_ID "<chat-id>"
wasmer deploy
wasmer app info <owner>/<name>
wasmer app secrets list
```

URL: `https://<name>.wasmer.app` (or `<name>-<owner>.wasmer.app` if taken); each deploy produces a version (`x-edge-app-version-id`) in `x-edge-region: fr-roub1`.

## 5. Verification (local bundle + live)

Local (already passed):
```
ROOT=200  CSS=200  SIO=0{"sid":"...","upgrades":[],"pingInterval":25000,...}
# expected stderr without secrets: Telegram bot error: 401: Bot Token is required
```

Live after deploy:
```bash
curl -sI https://<name>.wasmer.app/ | grep -iE 'http/|x-edge|set-cookie|cache-control'
curl -s https://<name>.wasmer.app/ | grep -iE '<title>|snipped.css'
curl -sI https://<name>.wasmer.app/snipped.css
curl -sI https://<name>.wasmer.app/socket.io/socket.io.js
curl -s 'https://<name>.wasmer.app/socket.io/?EIO=4&transport=polling'  # 0{"sid":...}
curl -s -c jar.txt -b jar.txt https://<name>.wasmer.app/ | head -c 200  # connect.sid Secure
```
502/504 on first deploy: set `PORT: "80"` in `app.yaml` (official proxy-mode default is 80; pal-2's PHP template uses 8080), rebuild/redeploy.

## 6. Risks / caveats (same Edge constraints as pal-2)

1. **Ephemeral state:** `express-session` MemoryStore + random per-boot secret and in-memory Maps (`visitorIPs`, `connectedIPs`, `userSessions`, etc.) are wiped on every restart/recreate; `/data` is mounted but `app.js` does not write to it. `single_concurrency` limits concurrency per instance but Wasmer Edge can still scale to additional instances — no affinity guarantee. Fixing persistence requires source changes (external store or `/data` session store), deliberately out of scope.
2. **Telegram bot:** `polling: false` + `bot.launch()` expects `setWebhook`; configure a webhook URL pointing at your Wasmer app for bot features. Self-ping to `localhost:5000` works through the bundle; `REPLIT_DEV_DOMAIN` can be set to your public hostname.
3. **Cloudflare Pages split:** true pal-2-style static split requires repointing asset URLs or adding a reverse proxy in Express. Since source must not change, static stays on Wasmer (single origin). A Pages mirror of `public/` is possible but redundant.
4. **WASI runtime portability:** `wasmer/edgejs-quickjs` uses QuickJS with Node/N-API compatibility; pure-JS dependencies in `package.json` were installed with `--ignore-scripts` to avoid host-native builds. Verify on first `wasmer deploy` / `wasmer run . --net`.
