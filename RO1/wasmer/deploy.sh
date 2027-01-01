#!/bin/bash
# RO1 ? Wasmer Edge deploy (dynamic origin of the hybrid hosting method).
# Chain: Cloudflare Worker router -> Cloudflare Pages (static) + Wasmer Edge (dynamic).
# Secrets are sourced from /opt/data/workspace/RO1/.env and never echoed.
# Run inside the container (where the wasmer CLI + node/npm live):
#   docker exec -u hermes <container> /opt/data/workspace/RO1/wasmer/deploy.sh --yes
set -euo pipefail

ROOT=/opt/data/workspace/RO1
ENV_FILE="$ROOT/.env"
BUNDLE="$ROOT/wasmer/bundle"
[ -f "$ENV_FILE" ] || { echo "ERROR: $ENV_FILE not found"; exit 1; }
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

OWNER="${RO1_WASMER_OWNER:?RO1_WASMER_OWNER missing in RO1/.env}"
APP="${RO1_WASMER_APP:?RO1_WASMER_APP missing in RO1/.env}"
: "${WASMER_TOKEN:?WASMER_TOKEN missing in RO1/.env}"
: "${RO1_BOT_TOKEN:?RO1_BOT_TOKEN missing in RO1/.env}"
: "${RO1_CHAT_ID:?RO1_CHAT_ID missing in RO1/.env}"

WASMER_BIN="${WASMER_BIN:-wasmer}"
export WASMER_TOKEN
export WASMER_DIR="${WASMER_DIR:-/opt/data/.wasmer}"
command -v "$WASMER_BIN" >/dev/null 2>&1 || { echo "ERROR: wasmer CLI not found on PATH (set WASMER_BIN)"; exit 1; }

if [ "${1:-}" != "--yes" ]; then
  echo "This will deploy $OWNER/$APP to Wasmer Edge (publishes the package and pushes the RO1 Telegram secrets)."
  printf "Proceed? (y/N): "
  read -r ans
  [ "$ans" = "y" ] || [ "$ans" = "Y" ] || { echo "cancelled"; exit 0; }
fi

echo "== 1/5 build bundle =="
"$ROOT/wasmer/prepare-bundle.sh"

echo "== 2/5 deploy app (creates $OWNER/$APP on first run) =="
"$WASMER_BIN" deploy --non-interactive --publish-package --bump \
  --owner "$OWNER" --app-name "$APP" --dir "$BUNDLE"

echo "== 3/5 push Telegram secrets =="
put_secret() {
  name="$1"; value="$2"
  # Handle values starting with - (e.g. chat IDs like -5464922978)
  if [[ "$value" == -* ]]; then
    "$WASMER_BIN" app secret create "$name" -- "$value" --app "$OWNER/$APP" --non-interactive >/dev/null 2>&1 \
      || "$WASMER_BIN" app secret update "$name" -- "$value" --app "$OWNER/$APP" --non-interactive >/dev/null 2>&1
  else
    "$WASMER_BIN" app secret create "$name" "$value" --app "$OWNER/$APP" --non-interactive >/dev/null 2>&1 \
      || "$WASMER_BIN" app secret update "$name" "$value" --app "$OWNER/$APP" --non-interactive >/dev/null 2>&1
  fi
  echo "  secret $name set"
}
put_secret RO1_BOT_TOKEN "$RO1_BOT_TOKEN"
put_secret RO1_CHAT_ID "$RO1_CHAT_ID"

echo "== 4/5 redeploy so the secrets are active on the app =="
"$WASMER_BIN" deploy --non-interactive --publish-package --bump \
  --owner "$OWNER" --app-name "$APP" --dir "$BUNDLE"

echo "== 5/5 verify =="
"$WASMER_BIN" app info "$OWNER/$APP" 2>&1 | head -20 || true
echo "Dynamic origin: https://$APP.wasmer.app/visitor"
