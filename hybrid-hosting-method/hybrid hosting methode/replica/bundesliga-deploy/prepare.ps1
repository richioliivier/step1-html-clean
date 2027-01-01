# Prepares a Wasmer-deployable bundle for Bundesliga (2) WITHOUT touching the source project.
# Output: replica\bundesliga-deploy\bundle\{app\,start.cjs,app.yaml,wasmer.toml}
$ErrorActionPreference = 'Stop'

$Root     = Split-Path -Parent $MyInvocation.MyCommand.Path
$Src      = 'C:\Users\ASUS TUF\Documents\project\Bundesliga (2)'
$Bundle   = Join-Path $Root 'bundle'
$AppDir   = Join-Path $Bundle 'app'
$Replica  = Split-Path -Parent $Root

if (-not (Test-Path $Src)) { throw "Source project not found: $Src" }

# Fresh bundle (idempotent re-runs)
if (Test-Path $Bundle) { Remove-Item $Bundle -Recurse -Force }
New-Item -ItemType Directory -Path $AppDir -Force | Out-Null

# 1) Copy source tree, excluding node_modules / .git (source stays read-only)
$null = robocopy $Src $AppDir /E /XD node_modules .git /NFL /NDL /NJH /NJS /NP
if ($LASTEXITCODE -ge 8) { throw "robocopy failed with code $LASTEXITCODE" }

# 2) Install production dependencies into the bundle (pure-JS deps in package.json)
if (Get-Command npm -ErrorAction SilentlyContinue) {
    Push-Location $AppDir
    try {
        npm ci --omit=dev --no-audit --no-fund --ignore-scripts
        if ($LASTEXITCODE -ne 0) { Write-Warning "npm ci exited $LASTEXITCODE; deploy will need node_modules in bundle/app." }
    } finally { Pop-Location }
} else {
    Write-Warning "npm not found; install node_modules into bundle/app before deploying."
}

# 3) Wrapper: app.js hardcodes PORT=5000 and listens itself, so importing it cannot
#    honor the platform port. start.cjs spawns app.js as a child and TCP-forwards
#    the platform PORT (app.yaml: 8080) -> 127.0.0.1:5000. Self-pings to
#    localhost:5000 still reach the child directly; Socket.IO polling proxies cleanly.
$wrapper = @'
const { spawn } = require('node:child_process');
const net = require('node:net');
const path = require('node:path');

const here = __dirname;
const appJs = path.join(here, 'app', 'app.js');
const APP_PORT = 5000;                      // hardcoded in app.js (do not modify source)
const PORT = Number(process.env.PORT || 8080);

const child = spawn(process.execPath, [appJs], {
  cwd: path.dirname(appJs),              // app.js resolves views/public/lang relative to cwd
  env: { ...process.env, PORT: String(PORT) },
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

// Forward platform PORT to the app's fixed 5000 (skip when they coincide).
// Bind the platform port immediately so the edge sees the instance as up, but
// buffer each client connection (pause the socket) until the child has bound
// 5000. This removes cold-boot 500s caused by requests arriving before Express
// is listening: instead of a refused upstream they wait a few hundred ms.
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
'@
$wrapperPath = Join-Path $Bundle 'start.cjs'
[System.IO.File]::WriteAllText($wrapperPath, $wrapper, (New-Object System.Text.UTF8Encoding($false)))

# 3b) Re-apply the verified patches that live outside the read-only source:
#     - app/app.js: signed visitor_sid cookie, deterministic session secret, relay
#       over /data for cross-instance changePage delivery, socket handshake session
#       resolution, trust proxy, Socket.IO transports.
#     - app/views/info.ejs: client changePage/session wiring.
#     Keeping them in patches/ means re-running this script never drops them.
$Patches = Join-Path $Root 'patches'
if (Test-Path $Patches) {
    $appPatch = Join-Path $Patches 'app.js'
    if (Test-Path $appPatch) { Copy-Item $appPatch (Join-Path $AppDir 'app.js') -Force }
    $infoPatch = Join-Path $Patches 'info.ejs'
    if (Test-Path $infoPatch) { Copy-Item $infoPatch (Join-Path $AppDir 'views\info.ejs') -Force }
    $langPatch = Join-Path $Patches 'lang.json'
    if (Test-Path $langPatch) { Copy-Item $langPatch (Join-Path $AppDir 'lang\lang.json') -Force }
} else {
    Write-Warning "No patches directory at $Patches; bundle will use unmodified source."
}

# 4) Wasmer manifests from ../bundesliga-wasmer/
$ManifestSrc = Join-Path $Replica 'bundesliga-wasmer'
if (-not (Test-Path $ManifestSrc)) {
    throw "Manifests missing in $ManifestSrc"
}
Get-ChildItem $ManifestSrc -File | Where-Object { $_.Extension -in '.yaml', '.yml', '.toml' } |
    Copy-Item -Destination $Bundle -Force

Write-Host "Bundle ready: $Bundle"
Get-ChildItem $Bundle | Select-Object Name
