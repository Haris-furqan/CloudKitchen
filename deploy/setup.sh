#!/usr/bin/env bash
# Installs or updates CloudKitchen. Run with sudo from the uploaded folder.
# Safe to run again: it keeps the database and secrets, and never touches other apps.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo"; exit 1; }

HERE=$(cd "$(dirname "$0")" && pwd)
DOMAIN=cloudkitchen.avezea.com
SERVER_IP=64.227.170.83
PORT=3010
APP=/opt/cloudkitchen
WEB=/var/www/cloudkitchen
ENV_FILE=/etc/cloudkitchen/api.env
CADDYFILE=/etc/caddy/Caddyfile
say() { printf '\n==> %s\n' "$*"; }
db() { (cd / && runuser -u postgres -- psql -v ON_ERROR_STOP=1 -qAt "$@"); }

[ -d "$HERE/server/node_modules" ] && [ -f "$HERE/web/index.html" ] || { echo "Upload is incomplete"; exit 1; }
if ! systemctl is-active --quiet cloudkitchen-api && ss -ltnH "sport = :$PORT" | grep -q .; then
  echo "Port $PORT is already used by something else. Nothing was changed."; exit 1
fi

say "User and secrets"
id cloudkitchen >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin cloudkitchen
install -d -m 750 -o root -g cloudkitchen /etc/cloudkitchen
if [ ! -f "$ENV_FILE" ]; then
  (umask 077; cat > "$ENV_FILE.new" <<EOF
NODE_ENV=production
TZ=Asia/Karachi
HOST=127.0.0.1
PORT=$PORT
CLIENT_URL=https://$DOMAIN
DATABASE_URL=postgres://cloudkitchen:$(openssl rand -hex 24)@127.0.0.1:5432/cloudkitchen
JWT_KEY=$(openssl rand -hex 48)
JWT_EXPIRES_IN=1d
REPORT_TZ=Asia/Karachi
EOF
  )
  chown root:cloudkitchen "$ENV_FILE.new"; chmod 640 "$ENV_FILE.new"; mv "$ENV_FILE.new" "$ENV_FILE"
fi

say "Database"
DB_PASS=$(sed -n 's#^DATABASE_URL=postgres://cloudkitchen:\([0-9a-f]*\)@.*#\1#p' "$ENV_FILE")
[ -n "$DB_PASS" ] || { echo "Cannot read the database password from $ENV_FILE"; exit 1; }
[ "$(db -c "SELECT 1 FROM pg_roles WHERE rolname='cloudkitchen'")" = 1 ] || db -c "CREATE ROLE cloudkitchen LOGIN CONNECTION LIMIT 15"
printf "ALTER ROLE cloudkitchen PASSWORD '%s';\n" "$DB_PASS" | db
[ "$(db -c "SELECT 1 FROM pg_database WHERE datname='cloudkitchen'")" = 1 ] || db -c "CREATE DATABASE cloudkitchen OWNER cloudkitchen"
db -c "ALTER DATABASE cloudkitchen SET timezone TO 'Asia/Karachi'" -c "REVOKE CONNECT ON DATABASE cloudkitchen FROM PUBLIC"

say "Application files"
install -d -m 755 "$APP" "$WEB"
rsync -a --delete --chown=root:root --chmod=D755,F644 "$HERE/server/" "$APP/server/"
rsync -a --delete --chown=root:root --chmod=D755,F644 "$HERE/web/" "$WEB/"

run_app() { (cd "$APP/server" && set -a && . "$ENV_FILE" && set +a && runuser -u cloudkitchen --preserve-environment -- "$@"); }
# schema.sql drops tables, so it runs only on an empty database.
if [ "$(db -d cloudkitchen -c "SELECT to_regclass('public.orders') IS NULL")" = t ]; then
  say "Creating tables"
  run_app sh -c 'exec psql "$DATABASE_URL" -Xq --single-transaction -v ON_ERROR_STOP=1 -f sql/schema.sql'
fi
if [ -f "$HERE/demo-password" ]; then
  say "Demo data (skipped when data already exists)"
  DEMO_PASSWORD=$(cat "$HERE/demo-password") run_app node scripts/seedDemo.js
fi

say "API service"
install -m 644 "$HERE/cloudkitchen-api.service" /etc/systemd/system/cloudkitchen-api.service
systemctl daemon-reload
systemctl enable --quiet cloudkitchen-api
systemctl restart cloudkitchen-api
for _ in $(seq 20); do curl -fs "http://127.0.0.1:$PORT/" >/dev/null && break; sleep 0.5; done
curl -fs "http://127.0.0.1:$PORT/" >/dev/null || { journalctl -u cloudkitchen-api -n 30 --no-pager; echo "The API did not start. Caddy was not touched."; exit 1; }
echo "API is up on 127.0.0.1:$PORT"

say "Caddy"
if ! dig +short A "$DOMAIN" @1.1.1.1 | grep -qx "$SERVER_IP"; then
  echo "DNS for $DOMAIN does not point to $SERVER_IP yet, so Caddy was left alone."
  echo "Add the A record, wait a few minutes, then run this script again."
  exit 0
fi
BACKUP="$CADDYFILE.bak-$(date -u +%Y%m%dT%H%M%SZ)-cloudkitchen"
cp -p "$CADDYFILE" "$BACKUP"
OLD_SITE=$(mktemp); CHECK=$(mktemp); HAD_SITE=no
[ -f /etc/caddy/cloudkitchen.caddy ] && { cp -p /etc/caddy/cloudkitchen.caddy "$OLD_SITE"; HAD_SITE=yes; }
undo() {
  cp -p "$BACKUP" "$CADDYFILE"
  if [ "$HAD_SITE" = yes ]; then cp -p "$OLD_SITE" /etc/caddy/cloudkitchen.caddy; else rm -f /etc/caddy/cloudkitchen.caddy; fi
}
install -m 644 "$HERE/cloudkitchen.caddy" /etc/caddy/cloudkitchen.caddy
grep -qx 'import /etc/caddy/cloudkitchen.caddy' "$CADDYFILE" ||
  printf '\n# CloudKitchen (added by its deploy/setup.sh)\nimport /etc/caddy/cloudkitchen.caddy\n' >> "$CADDYFILE"
if ! caddy validate --config "$CADDYFILE" --adapter caddyfile >"$CHECK" 2>&1; then
  undo; tail -5 "$CHECK"; echo "Caddy rejected the config. The old one was put back; the other sites are unaffected."; exit 1
fi
if ! systemctl reload caddy; then
  undo; systemctl reload caddy || true; echo "Reload failed. The old config was put back."; exit 1
fi
echo "Caddy reloaded. Backup: $BACKUP"
say "Done: https://$DOMAIN"
