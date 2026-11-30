#!/usr/bin/env bash
# Installs or updates Sigwide on a fresh Ubuntu server with Docker. Run as root:
#   bash <(curl -fsSL https://raw.githubusercontent.com/ufukkay/Sing365/main/deploy/install.sh)
# Running it again pulls the latest code and restarts what changed. Settings live in /opt/sigwide/deploy/.env.
# The first run asks for the settings; SIGWIDE_HOST, SIGWIDE_RELAY_HOST, SIGWIDE_SITE_HOST (the public page,
# default: the panel's parent domain) and ENTRA_CLIENT_ID can be given as
# environment variables instead. Sigwide signs in to Entra with a certificate made on this server (deploy/entra/);
# its private key never leaves the server. Upload deploy/entra/cert.pem (also served at
# https://<panel>/api/entra/certificate) to the app registration under Certificates & secrets.
# All host names (and www.<site>) need DNS A records pointing at this server (for the HTTPS certificates).
set -euo pipefail

REPO="${SIGWIDE_REPO:-https://github.com/ufukkay/Sing365.git}"
BRANCH="${SIGWIDE_BRANCH:-main}"
DIR="${SIGWIDE_DIR:-/opt/sigwide}"

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }

if ! command -v docker >/dev/null || ! docker compose version >/dev/null 2>&1; then
  say "Docker kuruluyor..."
  curl -fsSL https://get.docker.com | sh
fi
command -v git >/dev/null || { apt-get update -q && apt-get install -yq git; }

if [ -d "$DIR/.git" ]; then
  say "Kod güncelleniyor ($BRANCH)..."
  git -C "$DIR" fetch -q origin "$BRANCH"
  git -C "$DIR" checkout -q "$BRANCH"
  git -C "$DIR" reset -q --hard "origin/$BRANCH"
else
  say "Kod indiriliyor ($BRANCH)..."
  git clone -q --branch "$BRANCH" "$REPO" "$DIR"
fi

cd "$DIR/deploy"
if [ ! -f .env ]; then
  say "İlk kurulum ayarları"
  host="${SIGWIDE_HOST:-}"
  relay_host="${SIGWIDE_RELAY_HOST:-}"
  client_id="${ENTRA_CLIENT_ID:-}"
  [ -n "$host" ] || read -rp "Panelin adresi (örn. app.alanadi.com): " host </dev/tty
  [ -n "$relay_host" ] || read -rp "Posta rölesinin adresi (örn. relay.alanadi.com): " relay_host </dev/tty
  [ -n "$client_id" ] || read -rp "Entra uygulama (client) kimliği: " client_id </dev/tty
  site_host="${SIGWIDE_SITE_HOST:-${host#*.}}"
  gen() { openssl rand -hex 32; }
  umask 077
  cat > .env <<ENV
SIGWIDE_HOST='$host'
SIGWIDE_RELAY_HOST='$relay_host'
SIGWIDE_SITE_HOST='$site_host'
ENTRA_CLIENT_ID='$client_id'
ENTRA_CERT_FILE='/run/sigwide-entra/cert.pem'
ENTRA_KEY_FILE='/run/sigwide-entra/key.pem'
POSTGRES_PASSWORD='$(gen)'
DB_APP_PASSWORD='$(gen)'
SESSION_SECRET='$(gen)'
CRON_SECRET='$(gen)'
RELAY_SECRET='$(gen)'
ENV
  say "Ayarlar $DIR/deploy/.env dosyasına yazıldı (yalnızca root okuyabilir)."
fi

# Settings added after the first release.
if ! grep -q '^SIGWIDE_SITE_HOST=' .env; then
  h="$(grep '^SIGWIDE_HOST=' .env | cut -d"'" -f2)"
  echo "SIGWIDE_SITE_HOST='${SIGWIDE_SITE_HOST:-${h#*.}}'" >> .env
fi

# Sigwide's Entra certificate (2 years). Readable only by the panel's user inside the container (uid 1000).
if [ ! -f entra/key.pem ]; then
  say "Entra sertifikası oluşturuluyor..."
  mkdir -p entra
  (umask 077; openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 730 -subj "/CN=Sigwide" \
    -keyout entra/key.pem -out entra/cert.pem 2>/dev/null)
  chown 1000:1000 entra/key.pem; chmod 400 entra/key.pem; chmod 644 entra/cert.pem
fi

# Ports Sigwide needs: web (80, 443) and mail from Exchange Online (25).
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null; ufw allow 443 >/dev/null; ufw allow 25/tcp >/dev/null
fi

say "Uygulama derleniyor ve başlatılıyor (ilk seferde 5-10 dakika sürebilir)..."
# Runs on its own, so closing the terminal does not stop it; this window only shows its progress.
log="$DIR/deploy/install.log"
setsid nohup bash -c 'docker compose up -d --build --remove-orphans && docker image prune -f >/dev/null' >"$log" 2>&1 </dev/null &
tail --pid=$! -n +1 -f "$log" || true

host="$(grep '^SIGWIDE_HOST=' .env | cut -d"'" -f2)"
say "Hazır: https://$host"
docker compose ps --format 'table {{.Service}}\t{{.Status}}'
