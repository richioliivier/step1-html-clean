// Zero-source-change hybrid router: Cloudflare Pages static + Wasmer Edge dynamic.
// Mirrors pal-2's separation without editing Bundesliga's Express app.
const STATIC_ORIGIN = 'https://bundesliga-static.pages.dev';
const DYNAMIC_ORIGIN = 'https://bundesliga-2.wasmer.app';

const STATIC_RE = /^\/(?:snipped\.css|robots\.txt|fonts\/|images\/|js\/jq\.js)/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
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
    const headers = new Headers(request.headers);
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