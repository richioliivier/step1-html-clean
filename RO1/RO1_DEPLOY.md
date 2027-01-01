# RO1 ? deploy setup (hybrid hosting method)

Two origins + router, as in the owner's hybrid hosting method:

| Layer | Where | URL / id |
|---|---|---|
| Dynamic origin (Express/EJS + Telegram panel) | Wasmer Edge, fr-roub1, single_concurrency | https://ro1-cec-bank.wasmer.app (owner `richioliivier`) |
| Static assets (styles.css, login.html, images/, fonts/, js/, panel/, Done/, templates/, screens/) | Cloudflare Pages project `ro1-static` | https://ro1-static.pages.dev |
| Router | Cloudflare Worker `ro1-hybrid` | blank page on `*.workers.dev` by design; bind a custom domain to serve traffic |
| VPS preview + RO1 Telegram poller | container, port 3000, `/opt/data/ops/ro1.sh` | http://127.0.0.1:3000/visitor |

## Secrets
All in `/opt/data/workspace/RO1/.env` (chmod 600). Never copy into `wasmer/bundle` or `hybrid/static` ? `wasmer/prepare-bundle.sh` aborts if any secret value appears in the bundle.

## Files
- `wasmer/app.yaml` ? Wasmer App.v0 manifest: owner `richioliivier`, app `ro1-cec-bank`, `fr-roub1`, `single_concurrency`, instaboot `/visitor`, `RO1_DISABLE_POLL=1`.
- `wasmer/wasmer.toml` ? package `richioliivier/ro1-cec-bank`, dependency `wasmer/edgejs-quickjs = "=0.2.5"`, `[fs] "/app" = "."`, entry `/app/start.cjs`.
- `wasmer/start.cjs` ? binds 8080 immediately and buffers connections until `node app/app.js` listens on 5000 (child gets `PORT=5000`).
- `wasmer/prepare-bundle.sh` ? builds `wasmer/bundle` (server code + static + production node_modules; no secrets). Run inside the container.
- `wasmer/deploy.sh` ? deploys the dynamic origin, pushes `RO1_BOT_TOKEN`/`RO1_CHAT_ID` as Wasmer app secrets, redeploys.
- `hybrid/worker.js` ? router: static paths -> Pages, everything else -> Wasmer.
- `hybrid/wrangler.toml` ? worker `ro1-hybrid`, account `b422c1327743745167e08e915a3c1fa0`.
- `hybrid/deploy-cf.sh` ? assembles `hybrid/static`, ensures the Pages project, deploys static via wrangler, deploys the worker.

## Run (inside the container)
```sh
docker exec -u hermes hermes-agent-microvm-ryjd-hermes-1 /opt/data/workspace/RO1/wasmer/deploy.sh --yes
docker exec -u hermes hermes-agent-microvm-ryjd-hermes-1 /opt/data/workspace/RO1/hybrid/deploy-cf.sh --yes
```
Tools: wasmer CLI 7.6.0 at `/opt/data/bin/wasmer` (logged in as `richioliivier`); wrangler fetched by `npx wrangler@4`.

## Single poller rule
- HASSAN CEO bot (`@hassan_ceo_bot`): polled only by the Hermes gateway.
- RO1 bot (`@ROmaa1_bot`): polled only by the VPS RO1 instance (port 3000). Wasmer sets `RO1_DISABLE_POLL=1`, so its instances only call `sendMessage`.

## App changes in app/app.js
- Loads `RO1_BOT_TOKEN` / `RO1_CHAT_ID` from `RO1/.env` (refuses to poll if the token equals the CEO bot token).
- `GET /` renders the visitor panel (200) ? deploy probe + instaboot path.
- Telegram polling is skipped when `RO1_DISABLE_POLL=1`.

## Verified 2026-12-29
- RO1 bot `@ROmaa1_bot` (id 9030254570): getMe OK; group "RO1" (-5464922978) getChat OK; owner 749249763 is creator; test sendMessage OK; /visitor sends notifications.
- Cloudflare account `b422c1327743745167e08e915a3c1fa0` (Richioliivier@gmail.com's Account): `RO1_CF_TOKEN` valid (workers scripts), `RO1_CF_KEY` global key valid; no Pages projects yet; workers subdomain `richioliivier`; existing workers `empty-snowflake-1976`, `tight-pond-1955` untouched.
- Wasmer: token valid, user `richioliivier`; no app `ro1-cec-bank` yet; no namespaces beyond the user.
- VPS RO1: running on 3000, `GET /` 200, `GET /visitor` 200, Telegram polling active; bundle 6.4M builds clean inside the container.
- CEO gateway: telegram connected, error None.

## Status
Ready to deploy. Not deployed yet ? deploys wait for explicit go-ahead.
