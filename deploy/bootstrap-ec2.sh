#!/bin/bash
# One-shot bootstrap for a fresh Ubuntu 24.04 EC2 (run as the default `ubuntu` user).
#
#   Stage 1 (no secrets):   curl -fsSL <raw-url>/deploy/bootstrap-ec2.sh | bash
#     -> installs Node 20, PM2, Nginx, certbot, git, 2G swap; clones the repo.
#     -> stops and asks you to create /etc/sweets-app/.env if it is missing.
#   Stage 2: re-run the same command once the .env exists
#     -> appends this box's public IP to CLIENT_ORIGIN, builds, seeds admin,
#        starts PM2 (with reboot persistence), configures Nginx (HTTP).
#   HTTPS: after DNS points at this box, run:
#     sudo certbot --nginx -d vyassweets.com -d www.vyassweets.com --redirect
#
# Idempotent: safe to re-run.

set -euo pipefail

REPO="https://github.com/ADspecial1/vyassweets.git"
APP_DIR="/home/ubuntu/sweets-app"
ENV_FILE="/etc/sweets-app/.env"
DOMAIN="vyassweets.com"

echo "=== [1/6] Swap (prevents OOM during builds) ==="
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

echo "=== [2/6] Packages: Node 20, Nginx, certbot, git ==="
if ! command -v node >/dev/null || ! node -v | grep -q '^v20'; then
  sudo apt-get update -y
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi
sudo apt-get install -y nginx certbot python3-certbot-nginx git
command -v pm2 >/dev/null || sudo npm install -g pm2
sudo systemctl enable --now nginx
mkdir -p /home/ubuntu/logs

echo "=== [3/6] Clone repo ==="
if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO" "$APP_DIR"
fi
# Nginx (www-data) must traverse /home/ubuntu to serve client/dist.
chmod o+x /home/ubuntu

echo "=== [4/6] Env file ==="
if [ ! -s "$ENV_FILE" ]; then
  sudo mkdir -p /etc/sweets-app
  echo ""
  echo ">>> $ENV_FILE is missing. Create it now:"
  echo "      sudo nano $ENV_FILE"
  echo "    paste the prod .env contents, save (Ctrl+O, Enter, Ctrl+X), then re-run this script."
  exit 0
fi
sudo chown root:ubuntu "$ENV_FILE"
sudo chmod 640 "$ENV_FILE"
PUBLIC_IP="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')"
if ! grep -q "http://$PUBLIC_IP" "$ENV_FILE"; then
  sudo sed -i "s#^CLIENT_ORIGIN=\(.*\)#CLIENT_ORIGIN=\1,http://$PUBLIC_IP#" "$ENV_FILE"
fi

echo "=== [5/6] Build + start app ==="
bash "$APP_DIR/deploy/deploy.sh"
# Persist PM2 across reboots.
sudo env PATH="$PATH" pm2 startup systemd -u ubuntu --hp /home/ubuntu >/dev/null
pm2 save

echo "=== [6/6] Nginx (HTTP; certbot adds HTTPS later) ==="
if [ ! -d "/etc/letsencrypt/live/$DOMAIN" ]; then
  sudo tee /etc/nginx/sites-available/vyassweets >/dev/null <<NGINX
server {
    listen 80 default_server;
    server_name $DOMAIN www.$DOMAIN $PUBLIC_IP _;

    root $APP_DIR/client/dist;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml text/javascript image/svg+xml;

    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|webp|woff|woff2|ttf)\$ {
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
        proxy_read_timeout 60s;
        client_max_body_size 10M;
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

echo ""
echo "=== DONE ==="
echo "Site:   http://$PUBLIC_IP"
echo "Health: $(curl -fsS http://127.0.0.1:5000/api/health || echo FAILED)"
echo "Next:   DNS A records  @ and www  ->  $PUBLIC_IP  (at your domain registrar), then:"
echo "        sudo certbot --nginx -d $DOMAIN -d www.$DOMAIN --redirect"
