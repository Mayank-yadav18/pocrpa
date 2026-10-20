#!/usr/bin/env bash
# Restore a backup (Linux). Usage: ./scripts/restore.sh env/prod.env backups/20261006-020000
# WARNING: replaces the current database contents.
set -euo pipefail
ENV_FILE="$1"; BACKUP="$2"
set -a; source "$ENV_FILE"; set +a
echo "Restoring database..."
docker compose --env-file "$ENV_FILE" exec -T db psql -U "$DB_USER" -d "$DB_NAME" < "$BACKUP/db.sql"
if [ -f "$BACKUP/uploads.tar.gz" ]; then mkdir -p "$UPLOADS_DIR"; tar -xzf "$BACKUP/uploads.tar.gz" -C "$UPLOADS_DIR"; fi
docker compose --env-file "$ENV_FILE" restart backend
echo "Restore complete."
