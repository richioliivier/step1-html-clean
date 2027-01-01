#!/bin/bash
# RO1 ? Cloudflare side of the hybrid hosting method:
#   1) Cloudflare Pages project ro1-static (static assets)
#   2) Cloudflare Worker ro1-hybrid (router: static -> Pages, everything else -> Wasmer)
# Uses the RO1 Cloudflare account credentials from /opt/data/workspace/RO1/.env.
# Run inside the container (needs node/npx): docker exec -u hermes <container> /opt/data/workspace/RO1/hybrid/deploy-cf.sh --yes
set -euo pipefail

ROOT=/opt/data/workspace/RO1
ENV_FILE="$ROOT/.env"
[ -f "$ENV_FILE" ] || { echo "ERROR: $ENV_FILE not found"; exit 1; }
set -a
# shellcheck disable=SC1090
. "$ENV_FILE"
set +a

ACC="${RO1_CF_ACCOUNT_ID:?RO1_CF_ACCOUNT_ID missing in RO1/.env}"
KEY="${RO1_CF_KEY:?RO1_CF_KEY missing in RO1/.env}"
EMAIL="${RO1_CF_EMAIL:?RO1_CF_EMAIL missing in RO1/.env}"
PAGES_PROJECT="${RO1_CF_PAGES_PROJECT:-ro1-static}"
WORKER_NAME="${RO1_CF_WORKER_NAME:-ro1-hybrid}"
STATIC_DIR="$ROOT/hybrid/static"
API="https://api.cloudflare.com/client/v4"

if [ "${1:-}" != "--yes" ]; then
  echo "This will publish RO1 static assets to Cloudflare Pages ($PAGES_PROJECT) and deploy the Worker router ($WORKER_NAME)."
  printf "Proceed? (y/N): "
  read -r ans
  [ "$ans" = "y" ] || [ "$ans" = "Y" ] || { echo "cancelled"; exit 0; }
fi

export CLOUDFLARE_ACCOUNT_ID="$ACC"
export CLOUDFLARE_API_KEY="$KEY"
export CLOUDFLARE_EMAIL="$EMAIL"
unset CLOUDFLARE_API_TOKEN || true

echo "== 1/4 assemble static dir (no secrets) =="
rm -rf "$STATIC_DIR"
mkdir -p "$STATIC_DIR"
cd "$ROOT"
for item in styles.css login.html images fonts js panel Done templates screens; do
  [ -e "$item" ] && cp -r "$item" "$STATIC_DIR/"
done
find "$STATIC_DIR" -name ".env*" -delete
echo "  $(find "$STATIC_DIR" -type f | wc -l) files, $(du -sh "$STATIC_DIR" | cut -f1)"

echo "== 2/4 ensure Pages project ($PAGES_PROJECT) =="
code=$(curl -s -o /dev/null -w '%{http_code}' -H "X-Auth-Email: $EMAIL" -H "X-Auth-Key: $KEY" "$API/accounts/$ACC/pages/projects/$PAGES_PROJECT")
if [ "$code" != "200" ]; then
  curl -s -X POST -H "X-Auth-Email: $EMAIL" -H "X-Auth-Key: $KEY" -H "Content-Type: application/json" \
    -d "{\"name\":\"$PAGES_PROJECT\",\"production_branch\":\"main\"}" \
    "$API/accounts/$ACC/pages/projects" | head -c 300; echo
else
  echo "  project exists"
fi

echo "== 3/4 deploy static to Pages =="
npx --yes wrangler@4 pages deploy "$STATIC_DIR" --project-name "$PAGES_PROJECT" --branch main --commit-dirty=true

echo "== 4/4 deploy Worker router =="
cd "$ROOT/hybrid"
npx --yes wrangler@4 deploy --config wrangler.toml

echo "Static origin: https://$PAGES_PROJECT.pages.dev"
echo "Worker:        $WORKER_NAME (blank on *.workers.dev by design; attach a custom domain to serve traffic)"
