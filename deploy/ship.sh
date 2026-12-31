#!/bin/bash
# One-command deploy from your machine (Git Bash / macOS / Linux):
#
#   bash deploy/ship.sh            # push main, then build + restart on the Azure VM
#   bash deploy/ship.sh --no-push  # redeploy what's already on origin/main
#
# Needs: SSH key ~/.ssh/vyassweets_azure (created by deploy/azure/provision.sh).
# Override: VM_HOST=1.2.3.4 VM_USER=azureuser SSH_KEY=~/.ssh/other bash deploy/ship.sh

set -euo pipefail

VM_HOST="${VM_HOST:-4.247.145.68}"
VM_USER="${VM_USER:-azureuser}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/vyassweets_azure}"
SITE="${SITE:-https://vyassweets.com}"

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ "${1:-}" != "--no-push" ]; then
  branch="$(git rev-parse --abbrev-ref HEAD)"
  if [ "$branch" != "main" ]; then
    echo "On '$branch' — switch to main (or use --no-push)." >&2
    exit 1
  fi
  # .claude/ holds local tool settings, never deployed — ignore it here.
  dirty="$(git status --porcelain --untracked-files=no -- . ':!.claude')"
  if [ -n "$dirty" ]; then
    echo "Uncommitted changes — commit them first (only committed code deploys)." >&2
    echo "$dirty" >&2
    exit 1
  fi
  echo "--- Pushing main ---"
  git push origin main
fi

echo "--- Deploying $(git rev-parse --short origin/main) to $VM_USER@$VM_HOST ---"
start=$(date +%s)
# Pull first, then run the freshly pulled deploy.sh (never a half-updated one).
ssh -i "$SSH_KEY" -o ConnectTimeout=20 "$VM_USER@$VM_HOST" \
  'set -e; cd ~/sweets-app && git pull --ff-only origin main && bash deploy/deploy.sh'

echo "--- Live check ---"
code="$(curl -s -o /dev/null -w '%{http_code}' "$SITE/api/health" || true)"
echo "$SITE/api/health -> $code  ($(( $(date +%s) - start ))s)"
[ "$code" = "200" ]
