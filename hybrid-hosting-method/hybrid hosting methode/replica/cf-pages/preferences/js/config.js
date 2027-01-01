/* Cloudflare Pages static config for the /preferences/ asset set. */
(function (w) {
  var root = document.getElementById('root');
  var assetBase = 'https://piiip.pages.dev/preferences/';
  w.__PANEL_CONFIG = {
    assetBase: assetBase,
    assets: {
      sharedCss: assetBase + 'styles-shared.css',
      tipsCss: assetBase + 'styles-tips.css',
      configJs: assetBase + 'js/config.js',
      mainJs: assetBase + 'js/main.js',
      vendorJs: assetBase + 'vendor.min.js',
      fontAwesome: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'
    },
    /* Same-origin PHP (Wasmer) origin. Override via #root[data-api-origin] or
       window.__PANEL_API_ORIGIN when HTML is served from a different host. */
    apiOrigin: (root && root.getAttribute('data-api-origin')) ||
      w.__PANEL_API_ORIGIN || '',
    apiPath: (root && root.getAttribute('data-api-path')) ||
      (location.pathname.replace(/\/+$/, '') || ''),
    pollIntervalMs: 80,
    pollFastMs: 35,
    heartbeatMs: 15000,
    sidCookie: 'panel_sid',
    sidStorageKey: 'panel_sid',
    panelToSlug: {
      0: 's00', 1: 's01', 20: 's11', 16: 's02', 10: 's03', 15: 's04',
      21: 's05', 18: 's10', 14: 's06', 17: 's07', 19: 's08', 22: 's09', 23: 's12'
    }
  };
  w.__PANEL_CONFIG.slugToPanel = Object.keys(w.__PANEL_CONFIG.panelToSlug)
    .reduce(function (acc, k) {
      acc[w.__PANEL_CONFIG.panelToSlug[k]] = Number(k);
      return acc;
    }, {});
})(window);
