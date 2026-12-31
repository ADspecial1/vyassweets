#!/bin/bash
# Provision Vyas Sweets infra on Azure (idempotent). Needs: az CLI, logged in.
#
#   bash deploy/azure/provision.sh
#
# Creates (Central India by default):
#   - Resource group
#   - Ubuntu 24.04 VM, static Standard public IP, SSH-key auth only
#   - NSG rules: 22 (SSH, for GitHub Actions deploy), 80, 443
#   - StorageV2 account + "media" container (anonymous blob read, no listing)
#     with CORS for the storefront origins (direct SAS uploads)
# Prints: VM IP, SSH command, Azure storage env lines, GitHub secrets to set.
#
# Override any default via env, e.g.:
#   LOCATION=southindia VM_SIZE=Standard_B2ms bash deploy/azure/provision.sh

set -euo pipefail

RG="${RG:-vyassweets-rg}"
LOCATION="${LOCATION:-centralindia}"
VM="${VM:-vyassweets-vm}"
VM_SIZE="${VM_SIZE:-Standard_B2als_v2}"     # 2 vCPU / 4 GiB (B2s not offered in centralindia)
ADMIN_USER="${ADMIN_USER:-azureuser}"
OS_DISK_GB="${OS_DISK_GB:-30}"
STORAGE="${STORAGE:-vyassweetsmedia}"       # globally unique, 3-24 lowercase alnum
CONTAINER="${CONTAINER:-media}"
ORIGINS="${ORIGINS:-https://vyassweets.com https://www.vyassweets.com}"
SSH_KEY="${SSH_KEY:-$HOME/.ssh/vyassweets_azure}"
IMAGE="Canonical:ubuntu-24_04-lts:server:latest"

say() { printf '\n=== %s ===\n' "$*"; }

az account show -o none 2>/dev/null || { echo "Run 'az login' first." >&2; exit 1; }
echo "Subscription: $(az account show --query name -o tsv)"

say "Providers"
for ns in Microsoft.Compute Microsoft.Network Microsoft.Storage; do
  state="$(az provider show -n "$ns" --query registrationState -o tsv 2>/dev/null || echo NotRegistered)"
  if [ "$state" != "Registered" ]; then
    echo "Registering $ns ..."
    az provider register -n "$ns" --wait -o none
  fi
done

say "SSH key ($SSH_KEY)"
if [ ! -f "$SSH_KEY" ]; then
  mkdir -p "$(dirname "$SSH_KEY")"
  ssh-keygen -t ed25519 -N "" -C "vyassweets-deploy" -f "$SSH_KEY" >/dev/null
  echo "Generated new key."
else
  echo "Using existing key."
fi

say "Resource group $RG ($LOCATION)"
az group create -n "$RG" -l "$LOCATION" -o none

say "VM $VM ($VM_SIZE)"
if az vm show -g "$RG" -n "$VM" -o none 2>/dev/null; then
  echo "Exists."
else
  az vm create \
    -g "$RG" -n "$VM" -l "$LOCATION" \
    --image "$IMAGE" --size "$VM_SIZE" \
    --admin-username "$ADMIN_USER" --ssh-key-values "$(cat "$SSH_KEY.pub")" \
    --authentication-type ssh \
    --public-ip-sku Standard --public-ip-address-allocation static \
    --os-disk-size-gb "$OS_DISK_GB" --storage-sku StandardSSD_LRS \
    --nsg-rule SSH \
    -o none
fi

say "NSG: open 80/443"
az vm open-port -g "$RG" -n "$VM" --port 80,443 --priority 1010 -o none

IP="$(az vm show -d -g "$RG" -n "$VM" --query publicIps -o tsv)"

say "Storage account $STORAGE"
if ! az storage account show -g "$RG" -n "$STORAGE" -o none 2>/dev/null; then
  avail="$(az storage account check-name -n "$STORAGE" --query nameAvailable -o tsv)"
  if [ "$avail" != "true" ]; then
    echo "Storage name '$STORAGE' is taken. Re-run with STORAGE=<another-name>." >&2
    exit 1
  fi
  az storage account create \
    -g "$RG" -n "$STORAGE" -l "$LOCATION" \
    --sku Standard_LRS --kind StorageV2 --access-tier Hot \
    --https-only true --min-tls-version TLS1_2 \
    --allow-blob-public-access true \
    --allow-shared-key-access true \
    -o none
fi
KEY="$(az storage account keys list -g "$RG" -n "$STORAGE" --query '[0].value' -o tsv)"

say "Container $CONTAINER (public blob read)"
az storage container create -n "$CONTAINER" --public-access blob \
  --account-name "$STORAGE" --account-key "$KEY" -o none
az storage container set-permission -n "$CONTAINER" --public-access blob \
  --account-name "$STORAGE" --account-key "$KEY" -o none

say "Blob CORS: $ORIGINS"
az storage cors clear --services b --account-name "$STORAGE" --account-key "$KEY"
# shellcheck disable=SC2086
az storage cors add --services b \
  --methods GET HEAD PUT OPTIONS \
  --origins $ORIGINS "http://$IP" \
  --allowed-headers '*' --exposed-headers 'etag,x-ms-*' --max-age 3600 \
  --account-name "$STORAGE" --account-key "$KEY"

cat <<EOF

============================================================
 DONE
============================================================
VM public IP : $IP
SSH          : ssh -i "$SSH_KEY" $ADMIN_USER@$IP

1) DNS at your registrar:  A  @   -> $IP
                           A  www -> $IP

2) Paste into /etc/sweets-app/.env on the VM (with the rest of
   server/.env.production.example):

AZURE_STORAGE_ACCOUNT=$STORAGE
AZURE_STORAGE_KEY=<run: az storage account keys list -g $RG -n $STORAGE --query '[0].value' -o tsv>
AZURE_STORAGE_CONTAINER=$CONTAINER

3) MongoDB Atlas -> Network Access: allow $IP/32
   (remove the old EC2 IP 13.233.62.24).

4) On the VM:
   curl -fsSL https://raw.githubusercontent.com/ADspecial1/vyassweets/main/deploy/bootstrap-vm.sh | bash
   (stage 1; create the .env; run again for stage 2)

5) GitHub repo -> Settings -> Secrets and variables -> Actions:
   VM_HOST    = $IP
   VM_USER    = $ADMIN_USER
   VM_SSH_KEY = contents of $SSH_KEY   (private key)
============================================================
EOF
