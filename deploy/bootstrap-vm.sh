#!/bin/bash
# One-shot bootstrap for a fresh Ubuntu 24.04 Azure VM (run as the admin user,
# normally `azureuser`; any sudo-capable user works).
#
#   Stage 1 (no secrets):
#     curl -fsSL https://raw.githubusercontent.com/ADspecial1/vyassweets/main/deploy/bootstrap-vm.sh | bash
#     -> installs Node 20, PM2, Nginx, certbot, git, 2G swap; clones the repo.
#     -> stops and asks you to create /etc/sweets-app/.env if it is missing.
#   Stage 2: re-run the same command once the .env exists
#     -> appends this VM's public IP to CLIENT_ORIGIN, builds, seeds admin,
#        starts PM2 (with reboot persistence), configures Nginx (HTTP).
#     -> if CERTBOT_EMAIL is set and DNS for the domain already points here,
#        also issues the Let's Encrypt cert and enables HTTPS:
#          curl -fsSL <url> | CERTBOT_EMAIL=you@example.com bash
#   Otherwise, once DNS points at this VM:
#     sudo certbot --nginx -d vyassweets.com -d www.vyassweets.com --redirect
#
# Idempotent: safe to re-run.

set -euo pipefail

# Repo is private: the VM pulls with a read-only GitHub deploy key at
# ~/.ssh/github_deploy (see docs/deploy-azure.md). Copy this script to the VM
# with scp; raw.githubusercontent.com URLs don't work for private repos.
REPO="${REPO:-git@github.com:ADspecial1/vyassweets.git}"
APP_USER="$(id -un)"
APP_HOME="$HOME"
APP_DIR="$APP_HOME/sweets-app"
ENV_FILE="/etc/sweets-app/.env"
DOMAIN="vyassweets.com"
CERTBOT_EMAIL="${CERTBOT_EMAIL:-}"

if [ "$APP_USER" = "root" ]; then
  echo "Run as the VM admin user (e.g. azureuser), not root." >&2
  exit 1
fi

echo "=== [1/7] Swap (prevents OOM during builds) ==="
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "=== [2/7] Packages: Node 20, Nginx, certbot, git ==="
if ! command -v node >/dev/null || ! node -v | grep -q '^v20'; then
  sudo apt-get update -y
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo apt-get install -y nginx certbot python3-certbot-nginx git dnsutils
command -v pm2 >/dev/null || sudo npm install -g pm2
sudo systemctl enable --now nginx
mkdir -p "$APP_HOME/logs"

echo "=== [3/7] Clone repo ==="
if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO" "$APP_DIR"
fi
# Nginx (www-data) must traverse the home dir to serve client/dist.
# Azure's Ubuntu images create homes as 750, so this is required.
chmod o+x "$APP_HOME"

echo "=== [4/7] Env file ==="
if [ ! -s "$ENV_FILE" ]; then
  sudo mkdir -p /etc/sweets-app
  echo ""
  echo ">>> $ENV_FILE is missing. Create it now:"
  echo "      sudo nano $ENV_FILE"
  echo "    paste the prod .env (see server/.env.production.example; Azure storage"
  echo "    values come from deploy/azure/provision.sh), save, then re-run this script."
  exit 0
fi
sudo chown "root:$APP_USER" "$ENV_FILE"
sudo chmod 640 "$ENV_FILE"

# Public IP: Azure IMDS first (Basic SKU IPs), then generic lookups (Standard
# SKU IPs are not exposed through IMDS).
PUBLIC_IP="$(curl -fsS -m 3 -H Metadata:true \
  'http://169.254.169.254/metadata/instance/network/interface/0/ipv4/ipAddress/0/publicIpAddress?api-version=2021-02-01&format=text' 2>/dev/null || true)"
[ -n "$PUBLIC_IP" ] || PUBLIC_IP="$(curl -fsS -m 5 https://api.ipify.org 2>/dev/null || true)"
[ -n "$PUBLIC_IP" ] || PUBLIC_IP="$(curl -fsS -m 5 https://ifconfig.me 2>/dev/null || true)"
PUBLIC_IP="$(echo "$PUBLIC_IP" | tr -d '[:space:]')"
if [ -z "$PUBLIC_IP" ]; then
  echo "Could not determine public IP" >&2
  exit 1
fi
if ! sudo grep -q "http://$PUBLIC_IP" "$ENV_FILE"; then
  sudo sed -i "s#^CLIENT_ORIGIN=\(.*\)#CLIENT_ORIGIN=\1,http://$PUBLIC_IP#" "$ENV_FILE"
fi

echo "=== [5/7] Build + start app ==="
bash "$APP_DIR/deploy/deploy.sh"
# Persist PM2 across reboots.
sudo env PATH="$PATH" pm2 startup systemd -u "$APP_USER" --hp "$APP_HOME" >/dev/null
pm2 save

echo "=== [6/7] Nginx (HTTP; certbot adds HTTPS) ==="
if [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
  sudo tee /etc/nginx/sites-available/vyassweets >/dev/null <<NGINX
server {
    listen 80 default_server;
    server_name $DOMAIN www.$DOMAIN $PUBLIC_IP _;

    root $APP_DIR/client/dist;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript image/svg+xml;

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|webp|avif|woff|woff2|ttf)\$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
    }

    location /api/ {
        proxy_pass         http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header   Host \$host;
        proxy_set_header   X-Real-IP \$remote_addr;
        proxy_set_header   X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto \$scheme;
        proxy_read_timeout 120s;
        # Admin video uploads (server caps files at 80 MB)
        client_max_body_size 100M;
    }

    # Local-disk uploads (only used when Azure Blob is not configured)
    location ^~ /uploads/ {
        proxy_pass         http://127.0.0.1:5000;
        proxy_set_header   Host \$host;
    }

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
NGINX
  sudo ln -sf /etc/nginx/sites-available/vyassweets /etc/nginx/sites-enabled/vyassweets
  sudo rm -f /etc/nginx/sites-enabled/default
fi
sudo nginx -t
sudo systemctl reload nginx

echo "=== [7/7] HTTPS ==="
DNS_IP="$(dig +short "$DOMAIN" A | tail -n1 || true)"
if [ -d "/etc/letsencrypt/live/$DOMAIN" ]; then
  echo "Certificate already present."
elif [ -n "$CERTBOT_EMAIL" ] && [ "$DNS_IP" = "$PUBLIC_IP" ]; then
  sudo certbot --nginx --non-interactive --agree-tos -m "$CERTBOT_EMAIL" \
    -d "$DOMAIN" -d "www.$DOMAIN" --redirect
else
  echo "Skipped: $DOMAIN resolves to '${DNS_IP:-nothing}', this VM is $PUBLIC_IP."
  echo "Point DNS here, then re-run with CERTBOT_EMAIL=... or run certbot manually."
fi

echo ""
echo "=== DONE ==="
echo "Site:   http://$PUBLIC_IP"
echo "Health: $(curl -fsS http://127.0.0.1:5000/api/health || echo FAILED)"
echo "DNS:    A records  @ and www  ->  $PUBLIC_IP  (at your domain registrar)"
