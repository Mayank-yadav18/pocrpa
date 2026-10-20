# Security

## What is built in

| Threat | Protection |
|--------|-----------|
| Stolen / weak passwords | BCrypt hashing (cost 12), password rules (8+, upper, lower, digit), lock-out for 15 min after 5 wrong attempts |
| Account probing | Same message for "unknown user" and "wrong password"; forgot-password answer never reveals if an email exists |
| Unauthorised access | JWT on every call; role checked on the **server** (`@PreAuthorize`); reporting-line filter for "who can see whom"; deactivating a user blocks them immediately |
| SQL injection | Only parameterised queries (Spring Data JPA and bound parameters). No SQL is ever built by joining text |
| XSS | React escapes all text by default; the code never uses `dangerouslySetInnerHTML`; API responses carry `Content-Security-Policy: default-src 'none'`, `X-Content-Type-Options: nosniff` |
| CSRF | Not applicable by design: login uses a token sent in the `Authorization` header, not a cookie, so browsers cannot be tricked into sending it. CSRF protection is therefore switched off deliberately (explained in `SecurityConfig.java`) |
| Clickjacking | `X-Frame-Options: DENY` |
| Malicious uploads | Only jpg/png/webp (+ pdf for certificates), size limit, files stored under random names so paths cannot be manipulated |
| Reset-link theft | Reset tokens are random, stored only as a hash, valid 30 minutes, single use |
| No accountability | Audit trail of logins (success/failure), user changes, password events → table `audit_logs` + file `audit.log` |
| Database exposure | Database port is not published to the network; only the backend container can reach it |
| Secrets in code | Secrets only in env files; `prod.env` / `test.env` are in `.gitignore` |

## What you must do

1. Replace **every** `CHANGE_ME` in `env/prod.env`.
2. Generate a random `JWT_SECRET` of 40+ characters. Anyone who knows it can forge logins.
3. Change the admin password after first login.
4. Set `SEED_DEMO_DATA=false` in production.
5. Restrict the portal to the office network (firewall) — it is an intranet tool.
6. Take regular backups and test a restore once.
7. Keep Docker images updated (`docker compose pull` + rebuild every few months).

## Known limitations of this version

- **Login token lives in the browser's local storage.** This is common and acceptable for an intranet tool, and React's escaping makes XSS unlikely, but a future hardening step could move it to an httpOnly cookie (which would then require turning CSRF protection on).
- **Plain HTTP** inside the office network unless IT adds HTTPS (see deployment guide).
- **No email**: password reset links go to the application log or are handed out by an admin.
- Running tokens cannot be revoked individually (they stop working when the account is deactivated, and expire after `JWT_EXPIRY_MINUTES`).
