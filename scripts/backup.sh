#!/usr/bin/env bash
# POCRPA backup for Linux servers.
# Usage (from the POCRPA folder):   ./scripts/backup.sh env/prod.env
# Schedule it daily with cron, e.g.:  0 2 * * *  cd /opt/pocrpa && ./scripts/backup.sh env/prod.env
set -euo pipefail
ENV_FILE="${1:-env/prod.env}"
KEEP="${KEEP:-14}"
set -a; source "$ENV_FILE"; set +a

STAMP="$(date +%Y%m%d-%H%M%S)"
DIR="backups/$STAMP"
mkdir -p "$DIR"

echo "Backing up database..."
docker compose --env-file "$ENV_FILE" exec -T db pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists > "$DIR/db.sql"

echo "Backing up uploaded files..."
[ -d "$UPLOADS_DIR" ] && tar -czf "$DIR/uploads.tar.gz" -C "$UPLOADS_DIR" .

ls -1dt backups/*/ | tail -n +$((KEEP + 1)) | xargs -r rm -rf
echo "Done: $DIR"
