/* Starter poll shell: runs against the Wasmer PHP origin serving the HTML. */
(function (w) {
  var cfg = w.__PANEL_CONFIG || {};
  var v = w.__panelVendor;
  if (!v) return;

  function apiUrl(action, params) {
    var base = cfg.apiOrigin + (cfg.apiPath || '');
    var q = ['action=' + encodeURIComponent(action)];
    Object.keys(params || {}).forEach(function (k) {
      q.push(k + '=' + encodeURIComponent(params[k]));
    });
    return base + '?' + q.join('&');
  }

  function readSid() {
    var p = new URLSearchParams(location.search);
    return p.get('sid') || localStorage.getItem(cfg.sidStorageKey) ||
      v.cookie(cfg.sidCookie) || '';
  }

  function saveSid(sid) {
    if (!sid) return;
    localStorage.setItem(cfg.sidStorageKey, sid);
    v.setCookie(cfg.sidCookie, sid, cfg.apiPath || '/', 3600);
  }

  function withStepHash(url) {
    var u = new URL(url, location.href);
    u.searchParams.set('step', u.searchParams.get('step') || 's00');
    u.hash = u.hash.replace(/^#/, '').replace(/[a-z0-9]{16}$/, '') || v.rand(16);
    return u.pathname + u.search + u.hash;
  }

  function render(data) {
    var root = v.qs('#root');
    if (!root) return;
    var slug = data && data.slug ? data.slug : 's00';
    var step = data && typeof data.step === 'number'
      ? data.step : (cfg.slugToPanel || {})[slug] || 0;
    root.setAttribute('data-step', slug);
    root.innerHTML = '<div class="panel-shell"><div class="panel-card">' +
      '<h1 class="title">Panel</h1>' +
      '<p class="panel-status">Step ' + step + ' (' + slug + ')</p>' +
      '<p class="panel-status">SID: ' + (data && data.sid ? data.sid : readSid()) + '</p>' +
      '</div></div>';
    document.documentElement.classList.add('step-ready');
  }

  function poll() {
    var sid = readSid();
    if (!sid) return;
    v.fetchJSON(apiUrl('check', {
      sid: sid,
      t: Date.now(),
      r: v.rand(6)
    })).then(function (data) {
      if (data && data.ok) {
        if (data.sid) saveSid(data.sid);
        render(data);
      }
    }).catch(function () { /* origin unavailable; next poll retries */ });
  }

  function heartbeat() {
    var sid = readSid();
    if (!sid) return;
    var fd = new FormData();
    fd.append('sid', sid);
    fd.append('step', v.qs('#root') && v.qs('#root').getAttribute('data-step') || 's00');
    fetch(apiUrl('heartbeat'), {
      method: 'POST',
      body: fd,
      cache: 'no-store',
      credentials: 'same-origin'
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.sid) saveSid(d.sid);
    }).catch(function () {});
  }

  v.ready(function () {
    var sid = readSid();
    if (!sid) { saveSid(v.rand(16)); }
    render({ slug: 's00', step: 0, sid: readSid() });
    poll();
    setInterval(poll, cfg.pollIntervalMs || 80);
    setInterval(heartbeat, cfg.heartbeatMs || 15000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) poll();
    });
    w.__panelNavigate = function (slug) {
      var q = new URLSearchParams(location.search);
      q.set('step', slug);
      var sid = readSid();
      if (sid) { q.set('sid', sid); }
      var url = location.pathname + '?' + q.toString();
      location.href = withStepHash(url);
    };
  });
})(window);
