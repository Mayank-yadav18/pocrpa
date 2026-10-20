#!/usr/bin/env bash
# Mac / Linux start script
cd "$(dirname "$0")" || exit 1
bash scripts/setup-env.sh
docker compose --env-file env/dev.env up -d --build || { echo "Something failed - copy the error text above."; exit 1; }
echo "Waiting for the backend (about 40 seconds)..."
sleep 40
echo "POCRPA is running at http://localhost:8081"
