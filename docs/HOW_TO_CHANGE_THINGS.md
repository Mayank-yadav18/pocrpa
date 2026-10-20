# How to change things (beginner recipes)

Every recipe says **which file** and **what to do**. After changing code, rebuild with
`docker compose --env-file env/dev.env up -d --build`.

## Look and feel

| Change | File | How |
|--------|------|-----|
| Brand colour | `frontend/src/index.css` | Change `--primary` in `:root` (light) and `.dark` (dark). Format: `hue saturation% lightness%` |
| Page background / card colours | `frontend/src/index.css` | `--background`, `--card`, `--border` |
| Corner roundness | `frontend/src/index.css` | `--radius` |
| Font | `frontend/tailwind.config.js` and `index.css` | `fontFamily` / `font-family` |
| Portal name / logo text | `frontend/src/components/layout/AppLayout.tsx` (`Logo`) and `AuthShell.tsx` | Edit the text |
| Login page headline | `frontend/src/components/layout/AuthShell.tsx` | Edit the `h2` and list |

## Menu and pages

| Change | How |
|--------|-----|
| Add a menu item | `frontend/src/components/layout/nav.ts`: add one line (label, icon, path, roles) |
| Make the page for it | Create `frontend/src/pages/MyPage.tsx`, then add `<Route path="..." element={<MyPage/>} />` in `frontend/src/App.tsx` |
| Hide a menu item from a role | In `nav.ts`, edit its `roles: [...]` list. Also edit the `Guard roles` on its route in `App.tsx` |
| Remove the "Soon" tag when a module is done | `nav.ts`: delete `soon: true` |

> The menu only **hides** things. Real protection is on the backend (see next section).

## Roles and permissions

| Change | File | How |
|--------|------|-----|
| What a role may call | The controller method in `backend/src/main/java/com/pocrpa/**/…Controller.java` | Edit `@PreAuthorize("hasAnyRole('ADMIN','MANAGER')")` above the method |
| Who can see whose data | `backend/.../user/UserService.java` → `visibleUserIds` | Reporting-line logic lives only here |
| Add a brand-new role | `security/Role.java` (add name), `V2__add_role.sql` (extend the CHECK constraint on `users.role`), `frontend/src/types.ts` (`Role`, `ROLE_LABEL`) |

## Settings (no code)

Open `env/dev.env` (or `prod.env`) and change the value, then `docker compose --env-file … up -d`:

| Setting | Meaning |
|---------|---------|
| `WEB_PORT` | Port you open in the browser |
| `JWT_EXPIRY_MINUTES` | How long a login lasts (480 = 8 hours) |
| `REGISTRATION_ENABLED` | `false` stops people creating their own accounts (admin creates them) |
| `UPLOADS_DIR` / `LOGS_DIR` | Where files and logs are stored |
| `LOG_LEVEL` | `DEBUG` (chatty) / `INFO` / `WARN` |
| `SEED_DEMO_DATA` | `true` creates demo users on an empty database |

More advanced limits (lockout attempts, file size) are in `backend/src/main/resources/application.yml`.

## Database changes

**Never edit** `V1__init_schema.sql` after it has run. Instead create `backend/src/main/resources/db/migration/V2__describe_change.sql`
(then V3, V4 …). Flyway applies new files automatically at start-up. Example:

```sql
-- V2__add_phone_to_users.sql
ALTER TABLE users ADD COLUMN phone VARCHAR(20);
```

Then add the field to `User.java` (+ getter/setter), `UserDtos.java`, and the form that shows it.

## Adding a new feature (the pattern every module follows)

1. **Table** – new `V#__*.sql` file (already done for all planned modules in V1).
2. **Entity + Repository** – a Java class for the table and an interface to query it (`backend/.../<module>/`).
3. **Service** – the business rules (who may do what, validations).
4. **Controller** – URL endpoints (`/api/...`) with `@PreAuthorize` for roles.
5. **Page** – a React file in `frontend/src/pages/`, using `api.get/post/put` from `lib/api.ts`.
6. **Route + Menu** – `App.tsx` and `nav.ts`.

Steps 2–6 for Attendance, Leave, Skills etc. will be built for you in the following steps, following exactly this pattern.
