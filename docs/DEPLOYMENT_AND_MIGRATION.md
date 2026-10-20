# Deployment & Migration Guide

Goal: the **same code** runs on your laptop today and on the office server later. Only the env file changes.

## Phase 1 — Laptop (development)

```powershell
docker compose --env-file env/dev.env up -d --build      # http://localhost:8081
```

Where your data lives

| Data | Location |
|------|----------|
| Database | Docker volume `pocrpa_pocrpa_db` (managed by Docker) |
| Uploaded files | `POCRPA\data\uploads` |
| Logs | `POCRPA\data\logs` (`application.log`, `audit.log`) |
| Backups | `POCRPA\backups\<timestamp>\` |

## Phase 2 — Office server

### What the server needs
- Linux (Ubuntu 22.04/24.04 recommended) or Windows Server with Docker
- Docker Engine + Docker Compose plugin (free)
- 2 CPU, 4 GB RAM, 20 GB disk is plenty for 30 users
- A fixed IP or a host name on the office network, and the chosen port open to the team

### Migration steps

1. **Back up the laptop** (only if you want to keep test data):
   ```powershell
   .\scripts\backup.ps1 -EnvFile env\dev.env
   ```
2. **Copy the project** to the server (e.g. `/opt/pocrpa`). Copy the whole `POCRPA` folder *except* `node_modules`, `data`, `backups`.
   Use USB, a network share, `scp`, or Git.
3. **Create the production settings**: edit `env/prod.env` on the server:
   - `APP_BASE_URL` → `http://<server-name-or-ip>`
   - `WEB_PORT` → `80` (or any free port)
   - `DB_PASSWORD`, `JWT_SECRET`, `ADMIN_PASSWORD` → long random values
   - `SEED_DEMO_DATA=false`
   - `UPLOADS_DIR` / `LOGS_DIR` → e.g. `/srv/pocrpa/uploads`, `/srv/pocrpa/logs` (create them first)
4. **Start**:
   ```bash
   docker compose --env-file env/prod.env up -d --build
   ```
5. **Restore old data (optional)**:
   ```bash
   ./scripts/restore.sh env/prod.env backups/<timestamp>
   ```
   (copy that backup folder to the server first)
6. **Open** `http://<server>` from another PC, log in, and change the admin password.
7. **Schedule backups** (Linux cron): `0 2 * * * cd /opt/pocrpa && ./scripts/backup.sh env/prod.env`
8. **Start on boot**: containers use `restart: unless-stopped`, and Docker starts with the OS, so nothing else is needed.

### What does NOT change between laptop and server

- Source code, Dockerfiles, `docker-compose.yml`, database scripts
- The frontend (it calls relative `/api/...` URLs)

### What DOES change (only env values)

`WEB_PORT`, `APP_BASE_URL`, passwords/secrets, `UPLOADS_DIR`, `LOGS_DIR`, demo-data flag.

## Updating the server later

```bash
# copy the new code over, then:
docker compose --env-file env/prod.env up -d --build
```
Database changes apply automatically on start (Flyway). **Always run a backup first.**

## Monitoring

| Check | How |
|-------|-----|
| Is it alive? | `http://<server>/actuator/health` shows `{"status":"UP"}` (also used by Docker health checks) |
| Container state | `docker compose --env-file env/prod.env ps` |
| Application log | `<LOGS_DIR>/application.log` |
| Who did what | `<LOGS_DIR>/audit.log` and the `audit_logs` table |

## Rollback

1. `docker compose --env-file env/prod.env down`
2. Put the previous code version back
3. `./scripts/restore.sh env/prod.env backups/<last-good>`
4. `docker compose --env-file env/prod.env up -d --build`

## Optional: a nicer address

Ask IT for a DNS name such as `pocrpa.yourcompany.local` pointing at the server, then set `APP_BASE_URL` to it.
For HTTPS inside the company network, put a reverse proxy with the company certificate in front (IT usually has a standard one).
