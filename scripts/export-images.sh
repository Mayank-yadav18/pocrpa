#!/usr/bin/env bash
# Packs the ready-built images into pocrpa-images.tar for machines without internet access.
set -e
cd "$(dirname "$0")/.."
docker save -o pocrpa-images.tar postgres:16-alpine pocrpa-backend:latest pocrpa-frontend:latest
echo "Done: pocrpa-images.tar. On the other machine: docker load -i pocrpa-images.tar && docker compose --env-file env/prod.env up -d --no-build"
