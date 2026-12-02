# Deployment

The production build is one Node.js process: the Express API also serves the built React app. PostgreSQL runs separately.

> **Current setup: local use on one laptop.** That is covered by [LOCAL_USE.md](LOCAL_USE.md) (`start-eos.cmd`, backups, restore). This page is for a later move to a server.

## 1. Build

```bash
npm ci
npm run build          # prisma generate + client → client/dist (the server is plain JavaScript, no build)
```

## 2. Configure `server/.env`

| Variable | Production value |
|---|---|
| `NODE_ENV` | `production` (enables the content-security policy and serving `client/dist`) |
| `DATABASE_URL` | `postgresql://eos_app:<password>@<db-host>:5432/eos_monitoring` |
| `SHADOW_DATABASE_URL` | not needed in production |
| `PORT` | e.g. `4000` (the server listens on 127.0.0.1 — put a reverse proxy in front) |
| `APP_TIMEZONE` | `Asia/Jakarta` |
| `COOKIE_SECURE` | `true` when served over HTTPS (required for production) |
| `SESSION_TTL_HOURS`, `SESSION_IDLE_MINUTES` | per company policy |
| `IMPORT_MAX_FILE_MB` | e.g. `25` |
| `SEED_*_PASSWORD` | remove — do not seed demo accounts in production |

## 3. Database

```bash
# once, as the PostgreSQL superuser: database/01_create_database.sql (without the shadow database)
npm run db:deploy      # applies server/prisma/migrations; safe to run on every release
```

Do **not** run the full `npm run db:seed` in production — it creates demo accounts and dummy records. Instead:

```bash
npm run db:seed -- --config-only                      # roles, permissions, teams, default rules and mappings
ADMIN_PASSWORD='<strong password>' npm run create-admin -w server -- --username <admin> --name "<Full Name>"
```

Afterwards manage users in the application (User Management).

## 4. Run

```bash
npm start              # node server/src/index.js
```

Keep it running with a service manager (Windows: NSSM or a scheduled task; Linux: systemd or PM2). Put IIS / nginx in front for HTTPS and forward to `http://127.0.0.1:4000`. The process recomputes recommendations at start-up and once a day.

## 5. Backups

- Daily `pg_dump --clean --if-exists --no-owner -f eos_monitoring_YYYYMMDD.sql eos_monitoring` (as `eos_app`; the password via `PGPASSWORD` or a `pgpass.conf` file).
- Imported files are deleted after each import; the original cell values live in the database (`eos_record_source_values`), so the database backup is sufficient.

## 6. Go-live checklist

- [ ] HTTPS with `COOKIE_SECURE=true`
- [ ] Demo accounts removed; administrator password changed (your name at the bottom-left → Change password)
- [ ] Recommendation thresholds reviewed and agreed by the team (Settings → Recommendations → EOS; Patching priority points in Settings → Recommendations → Patching)
- [ ] Value mappings reviewed against the real workbook (Settings → Value mappings → unmapped values)
- [ ] Real workbooks imported with the Import button of each EOS page; validation results reviewed
- [ ] Viewer report access decided for Viewer · EOS and Viewer · Patching (Settings → Viewer access); each viewer has the right role (User Management)
- [ ] Database backups scheduled and a restore tested
- [ ] Optional: integrate company SSO — `auth/session.js` and `modules/auth.routes.js` are the single places that create sessions.
