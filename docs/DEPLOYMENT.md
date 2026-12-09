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
| `PORT` | e.g. `4000` behind a reverse proxy, or `443` with HTTPS in the app (4b) |
| `HOST` | leave unset: `127.0.0.1` behind a reverse proxy, `0.0.0.0` (open to the network) with HTTPS in the app. Set it to restrict the app to one address |
| `APP_TIMEZONE` | `Asia/Jakarta` |
| `COOKIE_SECURE` | `true` when served over HTTPS (required for production; automatic with `TLS_CERT_FILE`) |
| `TLS_CERT_FILE`, `TLS_KEY_FILE` | only for HTTPS in the app (4b) |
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

Keep it running with a service manager (Windows: NSSM or a scheduled task; Linux: systemd or PM2). For HTTPS choose one of the two set-ups below. The process recomputes recommendations at start-up and once a day.

### 4a. HTTPS through a reverse proxy

Put IIS (URL Rewrite + ARR) or nginx in front, give it the certificate, and forward to `http://127.0.0.1:4000`. Keep `HOST=127.0.0.1` and set `COOKIE_SECURE=true`.

### 4b. HTTPS in the app itself (no proxy)

The app reads the certificate and serves `https://` directly.

1. Copy the certificate and key to `server/ssl/`, e.g. `server/ssl/eos.cert` and `server/ssl/eos.key`. Git ignores that folder, so the private key is never committed. Both must be PEM text files (they start with `-----BEGIN`). Paste any intermediate certificates into `eos.cert`, below the server certificate.
2. In `server/.env`:

   ```
   NODE_ENV=production
   PORT=443
   TLS_CERT_FILE=ssl/eos.cert   # relative to the server folder
   TLS_KEY_FILE=ssl/eos.key
   TLS_KEY_PASSPHRASE=          # only if the key has a password
   HTTP_REDIRECT_PORT=80        # optional: http:// redirects to https://
   PUBLIC_URL=https://eos.example.co.id   # optional: what start-eos.cmd opens
   ```

   With a certificate the app opens to the network on its own (`HOST` unset means `0.0.0.0`); set `HOST=127.0.0.1` to keep it on this computer.
3. Open ports 443 (and 80) in Windows Firewall, and point the certificate's name to this server in DNS. `start-eos.cmd` warns when no firewall rule opens the port and shows the command to run as administrator.
4. Start the app (`npm start` or `start-eos.cmd`). The console shows `listening on https://... (open to other computers, production)`, and `start-eos.cmd` lists the `https://<IP>:<port>` addresses other computers can use. A wrong path, a non-PEM file, a key that does not match the certificate or a wrong passphrase stops start-up with a message saying which.

A renewed certificate takes effect after restarting the app. The certificate is used only with `NODE_ENV=production`; `npm run dev` and the tests read the same `server/.env` and stay on http.

## 5. Backups

- Daily `pg_dump --clean --if-exists --no-owner -f eos_monitoring_YYYYMMDD.sql eos_monitoring` (as `eos_app`; the password via `PGPASSWORD` or a `pgpass.conf` file).
- Imported files are deleted after each import; the original cell values live in the database (`eos_record_source_values`), so the database backup is sufficient.

## 6. Go-live checklist

- [ ] HTTPS (4a or 4b) with `COOKIE_SECURE=true`
- [ ] Demo accounts removed; administrator password changed (your name at the bottom-left → Change password)
- [ ] Recommendation thresholds reviewed and agreed by the team (Settings → Recommendations → EOS; Patching priority points in Settings → Recommendations → Patching)
- [ ] Dropdown lists reviewed against the real workbook (Settings → Dropdown lists → Not in list values), and Criticality value mappings (Settings → Value mappings)
- [ ] Real workbooks imported with the Import button of each EOS page; validation results reviewed
- [ ] Viewer report access decided for Viewer · EOS and Viewer · Patching (Settings → Viewer access); each viewer has the right role (User Management)
- [ ] Database backups scheduled and a restore tested
- [ ] Optional: integrate company SSO — `auth/session.js` and `modules/auth.routes.js` are the single places that create sessions.
