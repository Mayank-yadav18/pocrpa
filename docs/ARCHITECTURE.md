# Architecture (HLD + LLD)

## 1. High-level design

```mermaid
flowchart LR
  B[Browser<br/>React app] -->|HTTP :WEB_PORT| N[frontend container<br/>nginx]
  N -->|static files| B
  N -->|/api/* proxy| S[backend container<br/>Spring Boot 3 / Java 21]
  S -->|JDBC| D[(PostgreSQL 16<br/>volume pocrpa_db)]
  S --> F[/Uploads folder<br/>UPLOADS_DIR/]
  S --> L[/Logs folder<br/>application.log + audit.log/]
```

Key decisions

| Decision | Why |
|----------|-----|
| nginx serves the UI **and** forwards `/api` to the backend | Browser talks to one address only: no CORS problems, no server address inside the frontend code. Moving servers changes nothing in code |
| All settings are environment variables (`env/*.env`) | Laptop → server = copy the folder, edit one env file |
| Flyway owns the database schema | Every change is a numbered SQL file, repeatable on any machine |
| Stateless JWT login | No server sessions; easy to restart; simple |
| Uploads on a mounted folder | Easy to see, back up and move (`UPLOADS_DIR`) |
| Role checks on the **backend** | The UI hides things for convenience; the server is what actually enforces access |

## 2. Roles and visibility

| Role | Can see | Can do (Step 1) |
|------|---------|-----------------|
| ADMIN | Everyone | Create/edit users, assign roles/teams/managers, reset passwords, create teams |
| DIRECTOR | Everyone in their reporting tree | View team list |
| MANAGER | Everyone in their reporting tree | View team list (leave approval etc. arrive with the modules) |
| LEAD | Everyone in their reporting tree | View team list |
| INDIVIDUAL_CONTRIBUTOR | Only themselves | Profile, photo, password |

"Reporting tree" = direct reports **and** reports of reports, found with a recursive SQL query on `users.manager_id`
(`UserRepository.findAllSubordinateIds`). Every future module reuses `UserService.visibleUserIds(me)` so the rule exists in one place.

## 3. Backend low-level design

Package layout (`backend/src/main/java/com/pocrpa/`)

| Package | Responsibility |
|---------|---------------|
| `security` | `SecurityConfig` (rules), `JwtService` (create/verify token), `JwtAuthFilter` (reads token each request), `Role`, `AuthUser` |
| `auth` | Login (with lock-out after 5 failures), register, forgot/reset/change password |
| `user` | `User`/`Team` entities, `UserService` (visibility, admin edits, profile, photo), controllers |
| `audit` | `AuditService.log(...)` → `audit_logs` table **and** `logs/audit.log` |
| `common` | `ApiException` + `GlobalExceptionHandler` (uniform errors), `FileStorageService` (safe uploads), `PasswordPolicy` |
| `config` | `AppProperties` (typed settings), `DataSeeder` (first admin + demo data) |
| `dashboard` | `/api/dashboard/summary` |

Request flow: `Browser → nginx → JwtAuthFilter (who are you?) → @PreAuthorize (are you allowed?) → Controller → Service → Repository → PostgreSQL`

### API list (Step 1)

| Method | URL | Who | Purpose |
|--------|-----|-----|---------|
| POST | `/api/auth/login` | public | Login with email or employee ID |
| POST | `/api/auth/register` | public (can be disabled) | Create IC account |
| POST | `/api/auth/forgot-password` / `reset-password` | public | Reset flow |
| POST | `/api/auth/change-password` | logged in | Change own password |
| POST | `/api/auth/logout` | logged in | Audit entry (token discarded in browser) |
| GET/PUT | `/api/me` | logged in | Own profile |
| POST | `/api/me/photo` | logged in | Upload photo (jpg/png/webp) |
| GET | `/api/users`, `/api/users/{id}` | Admin/Director/Manager/Lead | People in my reporting tree |
| GET/POST/PUT | `/api/admin/users…` | Admin | Manage users |
| POST | `/api/admin/users/{id}/reset-password` | Admin | Set a new password |
| GET | `/api/teams`, POST `/api/admin/teams` | all / Admin | Teams |
| GET | `/api/dashboard/summary` | logged in | Dashboard numbers |
| GET | `/actuator/health` | public | Health check |

Error format (always): `{ "message": "text", "errors": { "field": "problem" } }`

### API list (Steps 2 and 3)

| Method | Path | Who | Purpose |
|--------|------|-----|---------|
| GET/POST/PUT/DELETE | `/api/attendance…` | logged in | Hourly entries; `/team` for leaders |
| GET/POST | `/api/leave…`, `/api/leave/{id}/cancel` | logged in | My leave, request, cancel |
| GET/POST | `/api/leave/approvals`, `/{id}/decision` | Admin/Director/Manager | Approve or reject |
| GET | `/api/leave/calendar`, `/api/holidays` | logged in | Calendar with holidays and team leave |
| POST/DELETE | `/api/admin/holidays…` | Admin | Manage holidays |
| GET/PUT | `/api/skills/my` | logged in | My skill levels and radar scores |
| GET | `/api/skills/catalog`, `/api/skills/matrix`, `/api/skills/targets` | all / leaders | Catalogue, team heat-map and gaps |
| POST/DELETE/PUT | `/api/admin/skills…` | Admin | Categories, skills, team targets |
| GET/POST/DELETE | `/api/assessments…`, `/{id}/submit`, `/results` | all / leaders create | Quizzes; scoring happens on the server |
| GET/POST/PUT/DELETE | `/api/certifications…`, `/{id}/file`, `/team` | logged in / leaders | Certifications with file upload and expiry status |

Steps 3 modules (`skills`, `certification`) use plain SQL through `JdbcTemplate` instead of JPA entities: the screens are read-heavy joins and the SQL is easier to follow. Both styles work side by side.

## 4. Frontend low-level design

| Folder | Purpose |
|--------|---------|
| `pages/` | One file per screen |
| `components/ui/` | Small reusable pieces: Button, Card, Input, Badge, Dialog… (ShadCN style) |
| `components/layout/` | Sidebar, top bar, login frame, **`nav.ts` = the menu** |
| `lib/api.ts` | The only place that calls the backend; adds the login token |
| `lib/auth.tsx` | Who is logged in; `useAuth()` |
| `lib/theme.tsx` | Light / dark mode |
| `index.css` | All colours (CSS variables) |

## 5. Database design

Full SQL: `database/schema.sql` (same file Flyway runs). 23 tables, grouped by module.

```mermaid
erDiagram
  TEAMS ||--o{ USERS : has
  USERS ||--o{ USERS : "manager of"
  USERS ||--o{ PASSWORD_RESET_TOKENS : requests
  USERS ||--o{ ATTENDANCE_ENTRIES : logs
  USERS ||--o{ LEAVE_REQUESTS : requests
  USERS ||--o{ LEAVE_REQUESTS : reviews
  USERS ||--o{ USER_SKILLS : maintains
  SKILL_CATEGORIES ||--o{ SKILLS : groups
  SKILLS ||--o{ USER_SKILLS : "rated in"
  TEAMS ||--o{ SKILL_TARGETS : sets
  SKILLS ||--o{ SKILL_TARGETS : "target for"
  SKILLS ||--o{ ASSESSMENTS : "tested by"
  ASSESSMENTS ||--o{ ASSESSMENT_QUESTIONS : contains
  ASSESSMENT_QUESTIONS ||--o{ ASSESSMENT_OPTIONS : offers
  ASSESSMENTS ||--o{ ASSESSMENT_ATTEMPTS : "taken as"
  USERS ||--o{ ASSESSMENT_ATTEMPTS : takes
  USERS ||--o{ CERTIFICATIONS : uploads
  SKILL_CATEGORIES ||--o{ CERTIFICATIONS : categorises
  USERS ||--o{ IDEAS : submits
  IDEAS ||--o{ IDEA_ATTACHMENTS : has
  IDEAS ||--o{ IDEA_STATUS_HISTORY : tracks
  USERS ||--o{ EVENTS : creates
  EVENTS ||--o{ EVENT_RSVPS : receives
  USERS ||--o{ EVENT_RSVPS : answers
  USERS ||--o{ NOTIFICATIONS : receives
```

Standalone tables: `holidays`, `audit_logs`, `app_settings`.

Design notes

- Third normal form: reference data (skills, categories, teams) is stored once; transactions point to it with foreign keys.
- Indexes exist on every foreign key used for look-ups, and on date columns used for calendars/reports.
- Allowed values (roles, statuses, categories) are enforced by `CHECK` constraints, not just in code.
- Skill levels are stored as numbers 1–4 (Beginner, Intermediate, Advanced, Expert) so averages and heatmaps are simple maths.
- Soft safety: deleting a user cascades to their personal data (attendance, skills…), but not to approvals they made (`SET NULL`).

## 6. Workflows (state machines, built in later steps)

- Leave: `REQUESTED → APPROVED | REJECTED | CANCELLED`
- Idea: `SUBMITTED → UNDER_REVIEW → APPROVED → IMPLEMENTED` (or `REJECTED`), every change recorded in `idea_status_history`
- Event RSVP: `GOING | MAYBE | NOT_GOING`, reminder sent once by a scheduled job (`reminded` flag)

## 7. Reports (Step 5)

Every report is the same shape (`ReportData`: title, headline numbers, optional chart, columns, rows), so the screen, the Excel file and the PDF always match.

- `GET /api/reports` lists the available reports; `GET /api/reports/{type}?from&to` returns the preview; `GET /api/reports/{type}/export?format=xlsx|pdf&from&to` downloads it.
- Types: `attendance`, `daily`, `leave`, `skills`, `certifications`, `innovation`, `events`. Only Admin, Director, Manager and Lead can run them, and people-based reports only include the caller's reporting line.
- To add a report: add a case in `ReportService.build()`, a method that returns `ReportData`, and an entry in `catalogue()`. The frontend and exports pick it up automatically (demo data lives in `lib/demoStep5.ts`).
- Look and feel of exports (colours, fonts, page footer) is in `ExportService`. Libraries: Apache POI (Excel) and OpenPDF.
- `WeeklyDigestJob` (Mondays 09:00) sends each leader one notification with pending leave approvals and expiring certifications.
- In the browser demo, "Excel"/"PDF" download a CSV instead, because there is no server to build the real files.

## 8. Event posters, birthdays and the team tree

- Migration `V4__event_posters_birthdays.sql` adds `events.poster_file` and `users.birth_month` / `users.birth_day` (day and month only, so ages are never stored).
- Posters: `POST /api/events/{id}/poster` (multipart, organiser or admin), `DELETE /api/events/{id}/poster`, public picture URL `/api/public/event-posters/{name}`. Files live in the `posters` folder under the uploads directory.
- Birthdays: `GET /api/birthdays` (everyone sees the team's), `GET|PUT|DELETE /api/birthdays/me` (set in My Profile). `BirthdayJob` notifies the team at 08:00 on the day.
- Team tree: `GET /api/org/tree` returns every active non-admin person (name, role, team, photo, manager) and the browser draws the chart from it (`pages/Hierarchy.tsx`).
