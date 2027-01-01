// Zero-source-change hybrid router for RO1: Cloudflare Pages static + Wasmer Edge dynamic.
// Mirrors the owner's hybrid hosting method without editing the RO1 Express app.
const STATIC_ORIGIN = 'https://ro1-static.pages.dev';
const DYNAMIC_ORIGIN = 'https://ro1-cec-bank.wasmer.app';

// Static assets live on Cloudflare Pages; everything else goes to Wasmer.
const STATIC_RE = /^\/(?:styles\.css$|login\.html$|images\/|fonts\/|js\/|templates\/|panel\/|Done\/|screens\/)/;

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
    const forwardHeaders = new Headers(request.headers);
    return fetch(target.toString(), {
      method: request.method,
      headers: forwardHeaders,
      body: request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer(),
      redirect: 'manual',
    }).then((resp) => {
      const h = new Headers(resp.headers);
      h.set('X-Hybrid-Origin', 'wasmer-edge-dynamic');
      return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers: h });
    });
  },
};
