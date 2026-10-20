# Setup Guide (Windows laptop)

## 0. See and edit the portal WITHOUT Docker (demo mode)

You only need Node.js 22 (free, nodejs.org). Fake data is built in, so no backend or database is needed.

```powershell
cd frontend
npm install
npm run demo
```

The browser opens at http://localhost:5173. Tap a role on the login page (Admin, Director, Manager, Lead, Contributor) to log in.
Edit any file in `frontend/src` and the page updates as soon as you save. Data resets when you refresh the page.
Demo mode is switched on only by the `demo` command (see `vite.config.ts`); the real Docker build never uses it.

## 1. One-time installs

| Tool | Why | Link |
|------|-----|------|
| Docker Desktop | Runs the database, backend and frontend for you | docker.com/products/docker-desktop |
| VS Code (optional) | Editing files | code.visualstudio.com |
| Git (optional) | Version history of your changes | git-scm.com |

You do **not** need to install Java, Node, Maven or PostgreSQL. Docker contains them.

After installing Docker Desktop, open it once and wait until it says "Engine running".

## 2. Start the portal

In PowerShell, inside the `POCRPA` folder:

```powershell
docker compose --env-file env/dev.env up -d --build
```

Check that all three parts are healthy:

```powershell
docker compose --env-file env/dev.env ps
```

You should see `db`, `backend` and `frontend` as `running` / `healthy` (the backend needs about 40 seconds
to become healthy). Then open **http://localhost:8081**.

## 3. First login

Admin: `admin@pocrpa.local` / `Admin@12345` (from `env/dev.env`).
Go to **My Profile → Change password** straight away if you intend to keep this data.

Demo accounts exist only when `SEED_DEMO_DATA=true`. Password for all: `Demo@12345`

| Email | Role | Reports to |
|-------|------|-----------|
| director@pocrpa.local | Director | — |
| manager@pocrpa.local | Manager | Director |
| lead@pocrpa.local | Lead | Manager |
| ic1@, ic2@pocrpa.local | Individual Contributor | Lead |

Log in as each one to see how the menu and visible data change per role.

## 4. Daily commands

| I want to… | Command |
|-----------|---------|
| Start | `docker compose --env-file env/dev.env up -d` |
| Stop (keeps data) | `docker compose --env-file env/dev.env down` |
| Rebuild after code changes | `docker compose --env-file env/dev.env up -d --build` |
| See backend logs | `docker compose --env-file env/dev.env logs -f backend` |
| See all logs | `docker compose --env-file env/dev.env logs -f` |
| **Delete all data and start fresh** | `docker compose --env-file env/dev.env down -v` (also delete the `data` folder) |
| Back up | `.\scripts\backup.ps1 -EnvFile env\dev.env` |

## 5. Working on the frontend with instant refresh (optional)

Docker rebuilds take a minute. For fast UI work, keep the backend in Docker and run the frontend directly.
This needs Node.js 22 (nodejs.org). The backend must be reachable on port 8080, so first expose it:
in `docker-compose.yml`, under `backend:` add

```yaml
    ports:
      - "127.0.0.1:8080:8080"
```

then:

```powershell
docker compose --env-file env/dev.env up -d --build db backend
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. Every file you save refreshes the page immediately.

## 5b. Installing on a machine with no internet (or blocked Docker registries)

1. On a machine where `start.bat` already worked, double-click `scripts\export-images.bat`. It creates one file, `pocrpa-images.tar`.
2. Copy the whole `POCRPA` folder (with that file inside) to the other machine. Docker Desktop must be installed there.
3. Double-click `start-offline.bat`. It loads the images and starts the portal without downloading anything.

On Linux servers use `scripts/export-images.sh`, then `docker load -i pocrpa-images.tar` and
`docker compose --env-file env/prod.env up -d --no-build`.

## 6. Troubleshooting

| Symptom | Fix |
|---------|-----|
| `docker: command not found` / cannot connect | Start Docker Desktop and wait for "Engine running" |
| Page does not load at localhost:8081 | `docker compose ... ps` — is `frontend` running? Port 8081 busy? Change `WEB_PORT` in `env/dev.env` |
| Login says "Cannot reach the server" | Backend still starting. Wait a minute, check `logs -f backend` |
| Backend keeps restarting | `logs backend`: usually a wrong `JWT_SECRET` (needs 32+ characters) or database password changed after the first run. Fix: `down -v` and delete `data`, start again |
| Changed `DB_PASSWORD` and now backend cannot connect | The database keeps its first password. Reset with `down -v` (deletes data) |
| "Too many failed attempts" | Account is locked for 15 minutes; an admin can reset the password in Users & Teams |
| Forgot-password link | There is no email server; the link is printed in the backend log: `docker compose ... logs backend` and search for `PASSWORD RESET LINK`. Or the admin sets a new password |

## 7. If something fails

Copy the **exact error text** (from the terminal or `logs backend`) and send it to Claude. Mention which
step you were on. That is usually all that is needed to fix it.
