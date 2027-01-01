# Multilingual language detection (country / IP based)

## Languages added
Existing: `en`, `fr`, `es`, `nl`, `it`, `de`
Added: `ar`, `pt`, `ru`, `pl`, `tr`, `zh`, `ro`, `ja`

All 14 language packs now contain the full 39-key UI set in
`replica/bundesliga-deploy/bundle/app/lang/lang.json` (mirrored in
`patches/lang.json`). Arabic renders with `dir="rtl"`.

## Resolution order (`resolveLanguage` in `app.js`)
1. `?lang=xx` query — validates and saves a 30-day `site_lang` cookie
   (cross-instance; `express-session` MemoryStore is per-instance).
2. Saved `site_lang` cookie.
3. Country mapping using the visitor country:
   - Cloudflare Worker forwards `request.cf.country` as `x-visitor-country`
     (always overwrites any client-supplied value).
   - Direct `wasmer.app` requests (no Worker header): cached HTTPS geo-IP lookup
     via `https://api.country.is/<ip>` (1.8 s timeout), stored in
     `/data/state/geo-cache.json` (30-day TTL, max 2000 entries).
   - Also accepts `cf-ipcountry`.
4. Multilingual countries (`CH, BE, LU, CA, US, MO, HK, AD, SG, CY, IN`):
   `Accept-Language` may override the default when it is another supported
   language (e.g. CH + fr → fr; BE + fr → fr; US + es → es; CA + fr → fr).
   `en` in Accept-Language does not override a non-English country default.
5. `Accept-Language` when no country is known.
6. Fallback `en`.

Language is recalculated per request from the headers/IP unless the visitor set
an explicit `?lang=` (cookie). `req.session.lang` is still set for compatibility.

## Country → language mapping (most-used supported language)
| Language | Countries |
|---|---|
| de | DE, AT, CH, LI |
| fr | FR, LU, MC, HT, SN, CI, CM, ML, BF, NE, GA, CG, CD, MG, TG, BJ, GN, RW, BI, GP, MQ, GF, RE, YT, BL, MF, PM, NC, PF, WF, TF, VU |
| es | ES, AD, MX, AR, CO, PE, CL, VE, EC, GT, CU, BO, DO, HN, PY, SV, NI, CR, PA, UY, PR, GQ |
| nl | NL, BE, AW, CW, SX, BQ, SR |
| it | IT, SM, VA |
| pt | PT, BR, AO, MZ, CV, GW, ST, TL |
| ro | RO, MD |
| pl | PL |
| ru | RU, BY, KZ, KG, UZ, TJ, TM, AM, GE |
| tr | TR, AZ |
| ar | SA, AE, QA, KW, BH, OM, YE, JO, LB, SY, IQ, PS, EG, LY, TN, DZ, MA, MR, EH, SD, SO, DJ, KM, TD, ER |
| zh | CN, TW, HK, MO |
| ja | JP |
| en (default) | All remaining countries (US, GB, CA, AU, NZ, IE, ZA, IN, PK, NG, GH, KE, SG, MY, PH, IL, IR, AF, KR, SE, NO, DK, FI, IS, CZ, SK, HU, HR, SI, BA, RS, ME, MK, AL, BG, GR, MT, CY, UA, EE, LV, LT, XK, ...) |

Notes:
- CH → de as requested; Accept-Language fr/it overrides.
- BE → nl as requested; Accept-Language fr overrides.
- UA, EE, LV, LT, CY, SG fall back to en (most-used local language not supported).
- MO → zh; HK/TW → zh; JP → ja.

## Worker change (`index.js` + `replica/cf-worker-bundesliga/src/index.js`)
- Reads `request.cf.country`, strips any incoming `x-visitor-country`, sets
  `x-visitor-country` for both normal and WebSocket proxied requests.
- `*.workers.dev` still returns the blank white page.

## Template change (`views/info.ejs`)
- `<html lang="<%= langCode %>" dir="<%= langDir %>" ...>` (RTL for Arabic).

## Verification (local)
- `node --check` passes.
- Local probes: CH→de/Weiter, DE→de, JP→ja/次へ, BR→pt/Próximo, CN→zh/下一步,
  SA→ar/rtl/التالي, CH+Accept-Language fr→fr, BE+fr→fr, US+es→es,
  no-geo it→it, `?lang=nl`→nl.
- Geo-IP fallback test using X-Forwarded-For public IPs:
  DE IP → de, BR IP → pt; `/data/state/geo-cache.json` populated.

## Live status
Deployed and verified live on `https://bundesliga-2.wasmer.app/`:
- No headers (real visitor IP, geo fallback via api.country.is, our IP is DE) →
  `lang=de`, button `Weiter` (cached in `/data/state/geo-cache.json`).
- `x-visitor-country: JP` → `ja` / 次へ; `CH` → `de` / Weiter; `BR` → `pt` /
  Próximo; `CN` → `zh` / 下一步; `SA` → `ar`, `dir=rtl` / التالي.
- `CH` + `Accept-Language: fr-FR` → `fr` / Suivant; `US` + `es-MX` → `es` /
  Siguiente.
- `?lang=ro` → `ro` / Înainte; `?lang=pl` → `pl` / Dalej.
- Worker deployed to both accounts with `x-visitor-country` forwarding;
  `https://bundesliga-hybrid.ceconlinero.workers.dev/` stays the 181-byte blank
  white page (geo header is used when a custom domain routes traffic through
  the Worker).
- Deploy note: one Wasmer R2 upload attempt failed transiently
  (`error sending request` to `r2.cloudflarestorage.com`); the retry succeeded.
