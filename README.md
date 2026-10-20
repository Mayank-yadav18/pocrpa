# POCRPA — Automation Team Portal

An internal web portal for the Automation / RPA team: attendance, leave, skills, certifications,
innovation ideas, events and reports — with role-based access, running entirely on your own
machine or office server using free, open-source software.

## Build status

| Step | Content | Status |
|------|---------|--------|
| 1 | Foundation: project structure, full database schema, Docker, login/register/reset/change password, roles (RBAC), audit log, user & team admin, profile + photo, app shell with light/dark themes, dashboard | **Done** |
| 2 | Attendance + Leave planner | **Done** |
| 3 | Skill matrix + assessments + Certifications | **Done (needs your rebuild + test)** |
| 4 | Innovation bank + Event calendar + notifications | **Done (needs your rebuild + test)** |
| 5 | Reports (7 reports incl. daily team report), Excel/PDF export, Monday digest | **Done (needs your rebuild + test)** |
| 6 | Unit tests, offline install, final guides, release zip | **Done** |
| 7 | Projects: delivery board (Intake → Live), resource allocation, progress log, event poster generator, delete user | **Done (needs your rebuild + test)** |

All eight modules are built. Theme: "Navy Corporate" (edit `frontend/src/index.css` to re-colour).

## Tech stack (all free)

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, TypeScript, Tailwind CSS, ShadCN-style components, Recharts |
| Backend | Java 21, Spring Boot 3.3, Spring Security (JWT), Spring Data JPA |
| Database | PostgreSQL 16 with Flyway migrations |
| Packaging | Docker + Docker Compose |

## Run it on any computer (clone and go)

1. Install **Docker Desktop** (free, https://www.docker.com) and start it. Wait until it says the engine is running.
2. Download this project: on GitHub click **Code > Download ZIP** and unzip it (or run `git clone <repo-url>`).
3. Start it:
   - **Windows:** double-click **start.bat**
   - **Mac / Linux:** run `bash start.sh` in the project folder
4. The first start downloads and builds everything (5 to 10 minutes) and creates `env/dev.env` with its own random secrets. Later starts take about a minute.
5. Open **http://localhost:8081** and sign in as `admin@pocrpa.local` with `Admin@12345`. Change the password after logging in.
6. Demo users for every role are created automatically (password `Demo@12345`). Use them to try each role.

To stop: **stop.bat** (Windows) or `docker compose --env-file env/dev.env down`. Your data stays in a Docker volume between runs.

Requirements: 8 GB RAM recommended, internet access for the first build, port 8081 free.

## Quick start (manual commands) (about 10 minutes)

1. Install **Docker Desktop** (free) and make sure it is running.
2. Open PowerShell in this folder.
3. Run:

   ```powershell
   docker compose --env-file env/dev.env up -d --build
   ```

   The first run downloads and builds everything (5–10 minutes). Later runs take seconds.
4. Open **http://localhost:8081**
5. Sign in with the admin account from `env/dev.env`:
   - Email: `admin@pocrpa.local`  Password: `Admin@12345`
   - Demo users (password `Demo@12345`): `director@`, `manager@`, `lead@`, `ic1@`, `ic2@` + `pocrpa.local`

Stop everything with `docker compose --env-file env/dev.env down` (your data is kept).

Full instructions and troubleshooting: **[docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md)**.

## Folder map

```
POCRPA/
├── README.md                  <- you are here
├── docker-compose.yml         <- starts database + backend + frontend together
├── env/                       <- settings per environment (dev / test / prod)
├── backend/                   <- Java Spring Boot application
│   └── src/main/java/com/pocrpa/
│       ├── security/          <- JWT, roles, security rules
│       ├── auth/              <- login, register, reset password
│       ├── user/              <- users, teams, profile, reporting-line visibility
│       ├── audit/             <- audit trail ("who did what")
│       ├── common/            <- error handling, file storage, password rules
│       ├── config/            <- settings + first-run data seeding
│       └── dashboard/         <- dashboard API
│   └── src/main/resources/
│       ├── application.yml    <- backend configuration (reads env variables)
│       └── db/migration/      <- database scripts (Flyway)
├── frontend/                  <- React application
│   └── src/
│       ├── pages/             <- one file per screen
│       ├── components/        <- reusable UI + layout (sidebar, top bar)
│       ├── lib/               <- API client, login state, theme
│       └── index.css          <- colours / theme (change the look here)
├── database/schema.sql        <- readable copy of the database design
├── scripts/                   <- backup, restore, health check
└── docs/                      <- all guides (see below)
```

## Guides

| Guide | What it covers |
|-------|---------------|
| [SETUP_GUIDE](docs/SETUP_GUIDE.md) | Install, run, daily commands, troubleshooting |
| [HOW_TO_CHANGE_THINGS](docs/HOW_TO_CHANGE_THINGS.md) | Beginner recipes: change colours, add a menu item, add a role, change a setting |
| [ARCHITECTURE](docs/ARCHITECTURE.md) | High-level and low-level design, ER diagram, API list |
| [DEPLOYMENT_AND_MIGRATION](docs/DEPLOYMENT_AND_MIGRATION.md) | Moving from laptop to the office server with no code changes |
| [SECURITY](docs/SECURITY.md) | How the portal is protected and what you must do |
| [USER_GUIDE](docs/USER_GUIDE.md) | One page per role: what each person can do in the portal |
| [TESTING](docs/TESTING.md) | Automated tests, and a manual test script to run after every change |
| [PRODUCTION_CHECKLIST](docs/PRODUCTION_CHECKLIST.md) | Tick-list before the whole team uses it |
