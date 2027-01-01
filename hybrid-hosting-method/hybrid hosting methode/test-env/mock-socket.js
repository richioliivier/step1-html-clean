/**
 * mock-socket.js - Local mock for socket.io-client used by the test panel.
 * No network, no external dependencies.
 *
 * Exposes:
 *   window.io(opts) -> mock socket
 *   window.__mockSocket.__trigger(event, data)  // simulate server -> client
 *   window.__mockSocket.__emitted               // log of client -> server emits
 *   window.__mockSocket.__handlers              // registered handlers
 */
(function () {
  'use strict';

  function createMockSocket(opts) {
    var handlers = {};
    var emitted = [];
    var connected = false;

    var socket = {
      io: { opts: opts || {} },
      connected: false,

      on: function (event, fn) {
        if (!handlers[event]) handlers[event] = [];
        handlers[event].push(fn);
        log('on(' + event + ') handler registered (total=' + handlers[event].length + ')');
        // Auto-fire connect if handler registered after connect
        if (event === 'connect' && connected) {
          try { fn(); } catch (e) { console.error('[mock-socket] connect handler error', e); }
        }
        return socket;
      },

      off: function (event, fn) {
        if (!handlers[event]) return socket;
        if (!fn) { handlers[event] = []; return socket; }
        handlers[event] = handlers[event].filter(function (h) { return h !== fn; });
        return socket;
      },

      emit: function (event, data) {
        var entry = { time: new Date().toISOString(), event: event, data: data };
        emitted.push(entry);
        log('emit(' + event + ') ' + safeJson(data));
        if (window.__testHarness) window.__testHarness.log('SOCKET EMIT ' + event + ' ' + safeJson(data), 'evt');
        return socket;
      },

      disconnect: function () { connected = false; socket.connected = false; log('disconnect()'); },
      connect: function () { doConnect(); },

      // Test control API
      __trigger: function (event, data) {
        log('TRIGGER INCOMING ' + event + ' ' + safeJson(data));
        if (window.__testHarness) window.__testHarness.log('SOCKET IN ' + event + ' ' + safeJson(data), 'evt');
        var list = handlers[event] || [];
        if (list.length === 0) {
          log('WARNING: no handlers for event ' + event, true);
          if (window.__testHarness) window.__testHarness.log('WARNING: no handler for ' + event, 'warn');
        }
        list.forEach(function (fn) {
          try { fn(data); } catch (e) {
            console.error('[mock-socket] handler error for ' + event, e);
            if (window.__testHarness) window.__testHarness.log('ERROR in handler for ' + event + ': ' + e.message, 'err');
          }
        });
      },

      __handlers: handlers,
      __emitted: emitted,
      __isMock: true
    };

    function doConnect() {
      if (connected) return;
      connected = true;
      socket.connected = true;
      log('connected (mock)');
      var list = handlers['connect'] || [];
      list.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } });
    }

    // Auto-connect asynchronously (like real socket.io)
    setTimeout(doConnect, 20);

    return socket;
  }

  function safeJson(v) {
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }
  function log(msg, isWarn) {
    var prefix = '[mock-socket] ';
    if (isWarn) console.warn(prefix + msg); else console.log(prefix + msg);
  }

  // Global io() factory (socket.io-client compatible surface)
  window.io = function (opts) {
    var s = createMockSocket(opts);
    window.__mockSocket = s;
    log('io() created mock socket');
    return s;
  };

  // Also expose a helper to emit from "server" to "client" from console
  window.mockServer = {
    changePage: function (page, extras) {
      var payload = Object.assign({ sessionId: window.userSessionId || 'TEST-SESSION-LOCAL-001', page: page }, extras || {});
      if (!window.__mockSocket) { console.error('No mock socket yet'); return; }
      window.__mockSocket.__trigger('changePage', payload);
      return payload;
    },
    emit: function (event, data) {
      if (!window.__mockSocket) { console.error('No mock socket yet'); return; }
      window.__mockSocket.__trigger(event, data);
    },
    emitted: function () { return window.__mockSocket ? window.__mockSocket.__emitted : []; },
    handlers: function () { return window.__mockSocket ? Object.keys(window.__mockSocket.__handlers) : []; }
  };

  console.log('[mock-socket] loaded. Use mockServer.changePage("sms", {text1:"+1..."}) to simulate panel actions.');
})();
