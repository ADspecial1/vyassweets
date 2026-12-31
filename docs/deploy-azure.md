# Deploy on Azure (replaces AWS EC2 + S3)

| Piece | AWS (old) | Azure (now) |
|---|---|---|
| Host | EC2 `ubuntu` @ 13.233.62.24 | VM `vyassweets-vm`, user `azureuser`, static IP, Central India |
| Media | S3 (never wired, stub) | Blob Storage `vyassweetsmedia/media`, anonymous blob read |
| Direct upload | presigned PUT | 60s SAS (create+write, one blob, HTTPS) |
| Firewall | Security Group | NSG: 22, 80, 443 |
| Deploy | GH Actions → SSH (`EC2_*` secrets) | GH Actions build check → SSH (`VM_*` secrets) |

Nginx, PM2, certbot, MongoDB Atlas, Razorpay: unchanged.

## 1. Provision (from your machine, `az login` done)

```bash
bash deploy/azure/provision.sh
```

Idempotent. Prints VM IP, SSH command, storage env lines, GitHub secrets.
Overrides: `LOCATION=`, `VM_SIZE=`, `STORAGE=` (name must be globally unique).

## 2. MongoDB Atlas

Network Access → add `<VM IP>/32`. Remove `13.233.62.24` (old EC2).

## 3. Bootstrap the VM

```bash
ssh -i ~/.ssh/vyassweets_azure azureuser@<VM IP>
curl -fsSL https://raw.githubusercontent.com/ADspecial1/vyassweets/main/deploy/bootstrap-vm.sh | bash
sudo nano /etc/sweets-app/.env      # server/.env.production.example + Azure storage values
curl -fsSL https://raw.githubusercontent.com/ADspecial1/vyassweets/main/deploy/bootstrap-vm.sh | bash
```

Second run builds, seeds admin, starts PM2, writes Nginx (HTTP). Check:
`curl http://<VM IP>/api/health` → `{"ok":true}` and PM2 log line
`Media storage: Azure Blob`.

## 4. Move existing uploads to Blob

Files in `server/public/uploads` (committed) → Blob, DB URLs rewritten:

```bash
cd ~/sweets-app/server
set -a; . /etc/sweets-app/.env; set +a
npm run migrate:uploads -- --dry-run
npm run migrate:uploads
```

Idempotent. Lists any `/uploads/...` URL in the DB with no local file.

## 5. DNS + HTTPS

Registrar: `A @` and `A www` → VM IP. Once `dig +short vyassweets.com` shows it:

```bash
curl -fsSL https://raw.githubusercontent.com/ADspecial1/vyassweets/main/deploy/bootstrap-vm.sh | CERTBOT_EMAIL=you@example.com bash
```

(or `sudo certbot --nginx -d vyassweets.com -d www.vyassweets.com --redirect`).

## Deploy (fast path)

From your machine, on `main` with everything committed:

```bash
bash deploy/ship.sh            # push + build + restart + live health check
bash deploy/ship.sh --no-push  # redeploy origin/main as-is
```

`deploy.sh` skips `npm ci` when a package-lock is unchanged and builds both
apps into `dist.new` before swapping, so a failed build never takes the site down.

## Private repo

The VM pulls over SSH with a read-only deploy key (`~/.ssh/github_deploy` on
the VM, added under repo Settings → Deploy keys). For a fresh VM, create that
key + `~/.ssh/config` (Host github.com → IdentityFile) first, add the public
key to GitHub, then `scp deploy/bootstrap-vm.sh` to the VM and run it.

## 6. GitHub Actions (optional — ship.sh does the same)

Repo → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `VM_HOST` | VM IP |
| `VM_USER` | `azureuser` |
| `VM_SSH_KEY` | private key `~/.ssh/vyassweets_azure` |

Delete old `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY`. Push to `main` → build check → deploy.

## 7. Razorpay

Webhook URL unchanged (`https://vyassweets.com/api/webhooks/razorpay`) once DNS moves.

## 8. Decommission AWS

After a day green on Azure: terminate EC2, release its Elastic IP, delete the
S3 bucket `sweets-app-media` (if it exists) and the IAM user/keys.
Remove `AWS_*` lines from every `.env` (ignored by the app now).

## Ops

```bash
pm2 logs vyas-sweets-api            # app logs (also ~/logs/api-*.log)
az vm deallocate -g vyassweets-rg -n vyassweets-vm   # stop billing compute
az vm start      -g vyassweets-rg -n vyassweets-vm   # IP is static, survives
az storage account keys renew -g vyassweets-rg -n vyassweetsmedia --key key1   # rotate; update .env, pm2 restart
```
