#!/bin/bash

set -euo pipefail

# Repo root = parent of this script's dir; works for any VM user (azureuser, ubuntu, ...).
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERVER_DIR="$APP_DIR/server"
CLIENT_DIR="$APP_DIR/client"
PM2_APP="vyas-sweets-api"
HEALTH_URL="http://127.0.0.1:5000/api/health"

cd "$APP_DIR"
mkdir -p "$HOME/logs"

# npm ci only when the lockfile changed (or node_modules is missing). Saves
# most of the deploy time on code-only pushes.
install_deps() {
  local stamp="node_modules/.lock-sha"
  local want
  want="$(sha256sum package-lock.json | cut -d' ' -f1)"
  if [ -d node_modules ] && [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$want" ]; then
    echo "deps unchanged ($(basename "$PWD")), skipping npm ci"
  else
    npm ci --no-audit --no-fund
    echo "$want" > "$stamp"
  fi
}

echo "--- Pulling latest code ---"
git pull --ff-only origin main

echo "--- Building server ---"
cd "$SERVER_DIR"
install_deps
# Build into a temp dir first so a failing tsc never leaves a half-written dist/.
# set -e already aborts the deploy on failure, but this keeps the running dist intact.
rm -rf dist.new
npm run build -- --outDir dist.new
rm -rf dist
mv dist.new dist

# Sanity-check the fresh build actually contains the current routes (catches a
# stale/partial build silently serving old code).
if ! grep -q "admin-me" dist/routes/auth.js; then
  echo "ERROR: built dist/routes/auth.js is missing expected routes — aborting deploy" >&2
  exit 1
fi

echo "--- Building client ---"
cd "$CLIENT_DIR"
install_deps
# Same temp-dir swap as the server: a failed build never blanks the live site.
rm -rf dist.new
npm run build -- --outDir dist.new
rm -rf dist
mv dist.new dist

echo "--- Seeding admin user (idempotent) ---"
cd "$SERVER_DIR"
# seedAdmin reads env via dotenv; load the prod env file so ADMIN_* / MONGO_URI resolve.
# Parse KEY=VALUE lines literally — NOT `source`: values like MONGO_URI contain
# `&`, which the shell would treat as "run in background" and drop the var.
if [ -r /etc/sweets-app/.env ]; then
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    case "$line" in ''|'#'*) continue ;; esac
    [[ "$line" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]] || continue
    export "$line"
  done < /etc/sweets-app/.env
fi
node dist/scripts/seedAdmin.js

echo "--- Verifying an admin exists (fail loudly if not) ---"
# A deploy that leaves the prod DB with zero admins means a 403 on admin-login.
# Abort here so it's obvious at deploy time, not discovered by a user.
node dist/scripts/verifyAdmin.js

echo "--- Restarting server ---"
if pm2 list | grep -q "$PM2_APP"; then
  pm2 restart "$PM2_APP" --update-env
else
  pm2 start ecosystem.config.cjs --env production
fi
pm2 save

echo "--- Health check ---"
# Give the process a moment to bind, then poll the health endpoint.
ok=0
for i in $(seq 1 10); do
  if curl -fsS "$HEALTH_URL" >/dev/null 2>&1; then
    ok=1
    echo "Health check passed (attempt $i)"
    break
  fi
  echo "Waiting for API to come up (attempt $i)..."
  sleep 2
done

if [ "$ok" -ne 1 ]; then
  echo "ERROR: API failed health check at $HEALTH_URL" >&2
  pm2 logs "$PM2_APP" --lines 40 --nostream >&2 || true
  exit 1
fi

echo "--- Deployment complete ---"
