#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ENV_FILE=/etc/usance-backup.env
REUSE_FROM="${USANCE_BACKUP_REUSE_FROM:-}"
POSTGRES_IMAGE="${1:?pass the Postgres image the compose file pins}"

install -m 0755 -o root -g root "$HERE/usance-backup" /usr/local/sbin/usance-backup
install -m 0755 -o root -g root "$HERE/usance-backup-verify" /usr/local/sbin/usance-backup-verify
for unit in usance-backup.service usance-backup.timer usance-backup-verify.service usance-backup-verify.timer; do
  install -m 0644 -o root -g root "$HERE/$unit" "/etc/systemd/system/$unit"
done

if [ ! -f "$ENV_FILE" ]; then
  [ -n "$REUSE_FROM" ] || { echo "no $ENV_FILE yet; set USANCE_BACKUP_REUSE_FROM or write it by hand" >&2; exit 1; }
  umask 077
  {
    grep -E '^(AGE_RECIPIENT|CLOUDINARY_CLOUD_NAME|CLOUDINARY_UPLOAD_PRESET)=' "$REUSE_FROM"
    echo "HC_PING_URL="
  } >"$ENV_FILE"
  chmod 600 "$ENV_FILE"
fi

if grep -q '^USANCE_POSTGRES_IMAGE=' "$ENV_FILE"; then
  sed -i "s#^USANCE_POSTGRES_IMAGE=.*#USANCE_POSTGRES_IMAGE=$POSTGRES_IMAGE#" "$ENV_FILE"
else
  echo "USANCE_POSTGRES_IMAGE=$POSTGRES_IMAGE" >>"$ENV_FILE"
fi

systemctl daemon-reload
systemctl enable --now usance-backup.timer usance-backup-verify.timer
