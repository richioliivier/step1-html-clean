#!/bin/bash
# Build the Wasmer deployable bundle for RO1. Never includes .env or any secret.
# Run inside the container (needs node + npm): docker exec -u hermes <container> /opt/data/workspace/RO1/wasmer/prepare-bundle.sh
set -euo pipefail

ROOT=/opt/data/workspace/RO1
BUNDLE="$ROOT/wasmer/bundle"

rm -rf "$BUNDLE"
mkdir -p "$BUNDLE/app/views"

# Server code
cp "$ROOT/package.json" "$ROOT/package-lock.json" "$BUNDLE/"
cp "$ROOT/app/app.js" "$BUNDLE/app/"
cp "$ROOT/app/views/info.ejs" "$BUNDLE/app/views/"

# Static assets served by express.static (mirrors the hybrid static set)
for item in styles.css images fonts js templates panel Done; do
  [ -e "$ROOT/$item" ] && cp -r "$ROOT/$item" "$BUNDLE/"
done

# Launcher + manifests
cp "$ROOT/wasmer/start.cjs" "$ROOT/wasmer/app.yaml" "$ROOT/wasmer/wasmer.toml" "$BUNDLE/"

# Production dependencies only
cd "$BUNDLE"
npm ci --omit=dev --no-audit --no-fund --ignore-scripts >/dev/null 2>&1

# Hard safety: the bundle must never carry secrets
if find "$BUNDLE" -maxdepth 2 -name ".env*" | grep -q .; then
  echo "ERROR: .env found inside bundle" >&2; rm -rf "$BUNDLE"; exit 1
fi
if [ -f "$ROOT/.env" ]; then
  # Verify no secret VALUE from RO1/.env appears anywhere in the bundle (values are never echoed).
  while IFS='=' read -r k v; do
    case "$k" in
      RO1_BOT_TOKEN|RO1_CF_TOKEN|RO1_CF_KEY|WASMER_TOKEN)
        [ -n "${v:-}" ] || continue
        if grep -rIlF -- "$v" "$BUNDLE" >/dev/null 2>&1; then
          echo "ERROR: secret value for $k found inside bundle" >&2; rm -rf "$BUNDLE"; exit 1
        fi
        ;;
    esac
  done < "$ROOT/.env"
fi

echo "Bundle ready: $BUNDLE ($(du -sh "$BUNDLE" | cut -f1))"
