# Testing

## Automated tests (backend)

Located in `backend/src/test/java`. They need no database and run in seconds:

| Test | What it proves |
|------|----------------|
| `PasswordPolicyTest` | Weak passwords are refused, strong ones accepted |
| `JwtServiceTest` | Login tokens round-trip; tampered, foreign and expired tokens are rejected; a short secret stops the app from starting |
| `ExportServiceTest` | Excel and PDF exports are real, readable files (also when a report is empty) |

Run them (needs Java 21 and Maven, or use Docker):

```powershell
docker run --rm -v "${PWD}/backend:/build" -w /build maven:3.9-eclipse-temurin-21 mvn -q -B test
```

The normal Docker build skips tests (`-DskipTests`) so a test can never block you from starting the portal.

## Manual test script (15 minutes, after any change)

Use the demo accounts (`SEED_DEMO_DATA=true`, password `Demo@12345`).

1. **Login / roles** – log in as admin, director, manager, lead and ic1. Check the menu differs (Reports and My Team only for leaders; Users & Teams only for admin).
2. **Attendance** – as ic1 add a Work entry and a Meeting entry; check the weekly totals; as lead open the team view.
3. **Leave** – ic1 requests leave; manager gets a bell notification, approves; ic1 sees the decision.
4. **Skills** – ic1 sets a level; take an assessment; pass raises the level. Manager opens the team matrix.
5. **Certifications** – add one with a PDF; it appears in the manager's team tab; expiry shows the right status colour.
6. **Innovation** – ic1 submits an idea; manager moves it through Under review, Approved, Implemented; rejecting requires a comment.
7. **Events** – lead creates an event; others answer Going / Maybe; attendees list visible to the lead.
8. **Reports** – manager runs each report; Excel and PDF open and match the screen.
9. **Security** – ic1 types `/reports` in the address bar: access denied. Five wrong passwords lock the account for 15 minutes.
10. **Restart** – `stop.bat`, `start.bat`: data is still there.

If anything fails, run `save-logs.bat` and send `backend-log.txt` to Claude.
