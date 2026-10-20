# Production readiness checklist

Tick every box before the whole team starts using the portal.

## Configuration
- [ ] `env/prod.env`: no `CHANGE_ME` left
- [ ] `JWT_SECRET` is a unique random 40+ character value
- [ ] `ADMIN_PASSWORD` strong; admin password changed after first login
- [ ] `SEED_DEMO_DATA=false` (and demo users deactivated if they were created earlier)
- [ ] `APP_BASE_URL` matches the address people type
- [ ] `UPLOADS_DIR` / `LOGS_DIR` are on a disk with enough space

## Data safety
- [ ] Automatic daily backup scheduled (`scripts/backup.sh`)
- [ ] **Restore tested** once on a spare machine or fresh stack
- [ ] Backups copied off the server (network share or another PC)

## Access & security
- [ ] Reachable only from the office network (firewall)
- [ ] Database port not exposed (default)
- [ ] Decided: keep self-registration (`REGISTRATION_ENABLED`) or switch it off
- [ ] Roles, teams and managers set up for all 30 people in *Users & Teams*

## Features worth a quick test with real people
- [ ] Log in as each role; menus and visible people match the reporting line
- [ ] Leave: request, approve, reject; manager sees the notification bell
- [ ] Reports: run all seven, download Excel and PDF, open them
- [ ] Certificate / idea attachments upload and open
- [ ] Event reminder: create an event 10 minutes ahead and confirm the bell notification

## Operations
- [ ] `http://<server>/actuator/health` returns UP
- [ ] Server restart test: reboot the machine, confirm the portal comes back by itself
- [ ] Someone knows where `application.log` and `audit.log` are
- [ ] Update procedure written down (see Deployment guide)

## Optional hardening (later)
- [ ] HTTPS via the company reverse proxy
- [ ] Run the backend container as a non-root user (add `USER` back to `backend/Dockerfile` and `chown` the mounted folders)
- [ ] Move login token to an httpOnly cookie (+ enable CSRF)
- [ ] Email server for password reset links
