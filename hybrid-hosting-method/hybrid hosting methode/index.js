// Zero-source-change hybrid router: Cloudflare Pages static + Wasmer Edge dynamic.
// Mirrors pal-2's separation without editing Bundesliga's Express app.
const STATIC_ORIGIN = 'https://bundesliga-static.pages.dev';
const DYNAMIC_ORIGIN = 'https://bundesliga-2.wasmer.app';

const STATIC_RE = /^\/(?:snipped\.css|robots\.txt|fonts\/|images\/|js\/jq\.js)/;

// The workers.dev hostname must not expose the app: return a blank white page.
// Hybrid routing stays active for any real/custom domain bound to the Worker.
const BLANK_PAGE = '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title></title></head><body style="margin:0;padding:0;background:#fff"></body></html>';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.hostname.toLowerCase().endsWith('.workers.dev')) {
      return new Response(BLANK_PAGE, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }

    const isStatic = STATIC_RE.test(url.pathname) &&
      ['GET', 'HEAD', 'OPTIONS'].includes(request.method);

    if (isStatic) {
      const upstream = new URL(url.pathname + url.search, STATIC_ORIGIN);
      const resp = await fetch(upstream.toString(), {
        method: request.method,
        headers: { 'Accept': request.headers.get('Accept') || '*/*' },
        redirect: 'manual',
      });
      const h = new Headers(resp.headers);
      h.set('Access-Control-Allow-Origin', '*');
      h.set('Cache-Control', 'public, max-age=0, must-revalidate');
      h.delete('X-Powered-By');
      h.set('X-Hybrid-Origin', 'cf-pages-static');
      return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
    }

    const target = new URL(url.pathname + url.search, DYNAMIC_ORIGIN);

    // Forward the visitor's country (from Cloudflare geo-IP) so the app can pick
    // the right language. Always overwrite any client-supplied value.
    const country = request.cf && typeof request.cf.country === 'string' ? request.cf.country.toUpperCase() : '';
    const forwardHeaders = new Headers(request.headers);
    forwardHeaders.delete('x-visitor-country');
    if (country) forwardHeaders.set('x-visitor-country', country);

    // WebSocket upgrades (Socket.IO) must be proxied untouched: Workers forwards
    // the upstream 101 response directly. Re-wrapping resp.body in a new Response
    // loses the webSocket handle and throws (Cloudflare error 1101), which broke
    // live redirects when the site is opened through the Worker URL.
    if ((request.headers.get('Upgrade') || '').toLowerCase() === 'websocket') {
      return fetch(target.toString(), {
        method: request.method,
        headers: forwardHeaders,
      });
    }

    const headers = forwardHeaders;
    headers.set('Host', target.host);
    const resp = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      redirect: 'manual',
    });
    const h = new Headers(resp.headers);
    h.set('X-Hybrid-Origin', 'wasmer-edge-dynamic');
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
  },
};
