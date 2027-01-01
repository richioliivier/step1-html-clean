# Cloudflare Pages static-asset kit (`piiip.pages.dev`)

Reproduces the asset paths seen on `https://piiip.pages.dev/preferences/`:

| Path | Purpose |
|---|---|
| `/preferences/styles-shared.css` | Boot splash, hidden-scrollbar rules, `#root` visibility, extension guards, mobile overrides |
| `/preferences/styles-tips.css` | Decoy Daily Tip template CSS (`.container`, `.title`, `.tip`) |
| `/preferences/js/config.js` | `window.__PANEL_CONFIG`: asset URLs, step maps, poll intervals, API origin |
| `/preferences/js/main.js` | Starter poll shell (`?action=check`, `?action=heartbeat`, sid persistence, step hash) |
| `/preferences/vendor.min.js` | `window.__panelVendor` helpers (defer-loaded) |

`_headers` sets `Access-Control-Allow-Origin: *`, `Cache-Control: public, max-age=0, must-revalidate`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, matching the live edge responses. `_redirects` normalizes `/preferences` → `/preferences/`.

## Deploy (wrangler CLI)

```powershell
npx wrangler login
npx wrangler pages deploy . --project-name=piiip --branch=main
```

`wrangler.toml` sets `name = "piiip"` and `pages_build_output_dir = "."`, so `npx wrangler pages deploy` also works from this directory. Project name `piiip` is what yields the automatic `https://piiip.pages.dev/` subdomain (one `<project>.pages.dev` per Pages project; rename the project to pick a different `*.pages.dev` host).

### Custom domain

```powershell
npx wrangler pages domain add assets.example.com --project-name=piiip
```

Or Dashboard → Workers & Pages → `piiip` → Custom domains → Set up a domain (requires the domain on the same Cloudflare account; Cloudflare provisions the DNS CNAME + certificate).

## Linking from the Wasmer PHP origin (`pal-2.wasmer.app`)

The PHP HTML emits absolute cross-origin URLs:

```html
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" crossorigin="anonymous" referrerpolicy="no-referrer">
<link rel="stylesheet" href="https://piiip.pages.dev/preferences/styles-shared.css">
<script src="https://piiip.pages.dev/preferences/js/config.js"></script>
<script src="https://piiip.pages.dev/preferences/js/main.js"></script>
<script src="https://piiip.pages.dev/preferences/vendor.min.js" defer></script>
<!-- inside <template id="panel-static-source-decoy"> -->
<link rel="stylesheet" href="https://piiip.pages.dev/preferences/styles-tips.css">
```

- `<link rel=stylesheet>` and classic `<script>` are cross-origin-loadable without CORS; `Access-Control-Allow-Origin: *` on Pages permits `crossorigin` attributes, font fetches, and `fetch()` from the PHP page against these assets.
- `_headers` applies to `/preferences/*` regardless of calling origin, so browser cache headers match the live host. `Referrer-Policy` on PHP HTML is `no-referrer`, so Pages sees no `Referer`.
- Direction matters: poll/heartbeat XHR in `main.js` must target the **PHP origin** with `credentials:'same-origin'` so `panel_sid` / `panel_locale` cookies stay on `pal-2.wasmer.app`. Set `#root data-api-origin` (or `window.__PANEL_API_ORIGIN`) when hosting this HTML locally; leave unset when PHP serves it directly (`apiPath` derives from `location.pathname`).
- If the PHP origin adds `crossorigin` to its asset tags or calls `fetch()` on these URLs from another origin, the Pages `ACAO: *` header satisfies the preflight/CORS check. Conversely, cross-origin `fetch()` *into* the PHP origin requires matching `Access-Control-Allow-Origin` headers on the PHP responses.
