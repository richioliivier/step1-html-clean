const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

const here = __dirname;
const appJs = path.join(here, 'app', 'app.js');
const APP_PORT = 5000;                      // child Express port (passed via env PORT)
const PORT = Number(process.env.PORT || 8080); // platform port bound by app.yaml

const child = spawn(process.execPath, [appJs], {
  cwd: here,                              // app.js resolves views/static relative to __dirname
  env: { ...process.env, PORT: String(APP_PORT) },
  stdio: 'inherit',
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));

// Connect to the app's fixed port, retrying while it finishes booting.
function connectUpstream(retries, delayMs) {
  return new Promise((resolve) => {
    let attempt = 0;
    const tryOnce = () => {
      attempt += 1;
      const upstream = net.connect(APP_PORT, '127.0.0.1');
      upstream.once('connect', () => resolve(upstream));
      upstream.once('error', () => {
        upstream.destroy();
        if (attempt >= retries) resolve(null);
        else setTimeout(tryOnce, delayMs);
      });
    };
    tryOnce();
  });
}

// Forward platform PORT to the app's fixed 5000. Bind the platform port immediately
// so the edge sees the instance as up, but buffer each client connection (pause the
// socket) until the child has bound 5000 ? removes cold-boot 500s.
if (PORT !== APP_PORT) {
  const proxy = net.createServer((client) => {
    client.pause();
    client.on('error', () => {});
    connectUpstream(150, 200).then((upstream) => {
      if (!upstream) { client.destroy(); return; }
      const kill = () => { client.destroy(); upstream.destroy(); };
      upstream.on('error', kill);
      client.on('error', kill);
      client.pipe(upstream);
      upstream.pipe(client);
      client.resume();
    });
  });
  proxy.listen(PORT, '0.0.0.0');
  process.on('exit', () => proxy.close());
}
