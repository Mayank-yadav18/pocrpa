#!/usr/bin/env bash
# Creates env/dev.env from env/dev.env.example with fresh random secrets (Mac/Linux).
cd "$(dirname "$0")/.." || exit 1
[ -f env/dev.env ] && { echo "env/dev.env already exists - leaving it unchanged."; exit 0; }
rand() { LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c "$1"; }
sed -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$(rand 24)|" \
    -e "s|^JWT_SECRET=.*|JWT_SECRET=$(rand 48)|" \
    -e "s|^ADMIN_PASSWORD=.*|ADMIN_PASSWORD=Admin@12345|" env/dev.env.example > env/dev.env
echo "Created env/dev.env. First login: admin@pocrpa.local / Admin@12345 (change it after logging in)"
