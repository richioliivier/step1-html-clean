# Bundesliga (2) deploy brief (READ-ONLY source project)

## Source project (DO NOT MODIFY ANY FILE IN THIS FOLDER)
Path: C:\Users\ASUS TUF\Documents\project\Bundesliga (2)

Tree:
- app.js (36504 bytes) — Express 4 + EJS + Socket.IO (polling only) + Telegraf Telegram bot + axios + multer + helmet + express-session + cookie-parser
- package.json — scripts.start = "node app.js"; engines node >=18; deps: express, socket.io, ejs, telegraf/node-telegram-bot-api, express-session, helmet, express-rate-limit, etc.
- lang/lang.json, lang.json
- public/ (static): snipped.css, fonts/*, images/*, js/jq.js, robots.txt
- views/info.ejs (74293 bytes)
- No Dockerfile / wasmer.toml / app.yaml / wrangler.toml / .env

Key app.js facts:
- const PORT = 5000; server.listen(PORT, ...)  (hardcoded; does NOT read process.env.PORT)
- http.createServer(app) + socket.io(server,{transports:["polling"]}); serves /socket.io/socket.io.js
- app.set('trust proxy', 1); app.use(session({secret: random per boot, resave:false, cookie:{secure:true}, saveUninitialized:true})) — in-memory session store, secret regenerates on restart
- app.use(express.static(path.join(__dirname,'public'))); app.set('view engine','ejs'); renders views/info.ejs
- Uses process.env.BOT_TOKEN, process.env.CHAT_ID; Telegram bot launch + webhook/polling logic
- Self-ping intervals to localhost/PORT and REPLIT_DEV_DOMAIN
- In-memory state: visitorIPs, connectedIPs, userSessions, visitors, ipSessions, pendingText/inputBuffer

## Target hosting method to match (pal-2.wasmer.app) — ALREADY ANALYZED, DO NOT RE-RESEARCH
pal-2 was hosted as:
- Dynamic origin on Wasmer Edge: PHP 8.3 WASM runtime (php/php), front controller index.php, headers showed X-Powered-By PHP/8.3.36, x-phpix-version 0.3.1, x-edge-region fr-roub1, x-edge-app-version-id dav_...
- Static assets on Cloudflare Pages (piiip.pages.dev/preferences/*) with ACAO:* cache-control public,max-age=0,must-revalidate.
- Wasmer app manifest pattern (from replica): app.yaml kind wasmer.io/App.v0, scaling.mode single_concurrency, locality.regions [fr-roub1], capabilities.instaboot.requests [{path:/}], volumes [{name:data,mount:/data}], env APP_ENV=production; wasmer.toml [dependencies] "php/php"="8.3" command php/php:php runner wasi main-args ["-t","/app","-S","0.0.0.0:8080"] env PHPRC=/config/.
- Edge instances are ephemeral/stateless; persistent state must go to /data volume or external store.

## Task
Produce a deployment plan/kit to deploy Bundesliga (Node/Express) on Wasmer Edge in the SAME hosting/deployment method as pal-2 (Wasmer Edge app + app.yaml/wasmer.toml, region/instaboot/volume/env headers pattern, optional Cloudflare Pages for static split). Do NOT alter Bundesliga source code. Account for stack difference (Node vs PHP): use Wasmer Node runtime/package equivalent, PORT binding, env vars, session/ephemeral caveats, socket.io polling.
