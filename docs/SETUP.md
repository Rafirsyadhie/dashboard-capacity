# Setup guide — PostgreSQL, DBeaver and the application

Requirements: **Node.js 20.19+** (developed on Node 24), **PostgreSQL** (developed on PostgreSQL 19; any supported version works), **DBeaver** (any recent Community edition, optional).

DBeaver is only a client for inspecting and managing the database. The database engine is PostgreSQL, which must be installed and running.

> The app ran on MySQL 8.4 until 2026-12-01 and moved to PostgreSQL on 2026-12-02. Backups made by the MySQL version cannot be restored into PostgreSQL.

---

## 1. Install PostgreSQL

1. Download the **PostgreSQL installer for Windows** (EDB) from <https://www.postgresql.org/download/windows/>.
2. Install it with the defaults: the server, *Command Line Tools* (psql, pg_dump) and, if you like, pgAdmin. Stack Builder is not needed.
3. Choose and **remember the password of the superuser `postgres`**. Keep port **5432**.
4. The installer creates the Windows service `postgresql-x64-<version>`, which starts with Windows.

On the development laptop PostgreSQL 19 is installed at `C:\Program Files\PostgreSQL\19` (service `postgresql-x64-19`, port 5432). Odoo's own PostgreSQL 12 (service `PostgreSQL_For_Odoo`) also uses port 5432; do not start both at the same time.

The scripts find PostgreSQL in `C:\Program Files\PostgreSQL\<newest version>`. If it lives elsewhere, set `EOS_PG_HOME` to its folder.

## 2. Create the database and application user

**On this laptop (recommended):** from the project folder run

```powershell
npm run local:pg-setup
```

It asks for the `postgres` password and then creates the user `eos_app` (with a new random password), the databases `eos_monitoring` and `eos_monitoring_shadow`, and writes both connection URLs into `server\.env` (the previous file is kept as `server\.env.bak`). Running it again is safe: the databases are kept and `eos_app` gets a new password.

**By hand (e.g. on a server):** run [`database/01_create_database.sql`](../database/01_create_database.sql) as `postgres` (from DBeaver: open the file, connect as postgres, *Execute script* — Alt+X). Replace `CHANGE_ME` with a strong password first and put it in `server/.env`. It creates:

* `eos_monitoring` — application database
* `eos_monitoring_shadow` — scratch database Prisma uses to validate migrations (development only)
* `eos_app` — least-privilege user that owns those two databases

Both databases and the user have their session **time zone set to UTC**: the app stores dates in UTC and compares them with "today" in UTC. Keep this setting if you create the databases another way.

## 3. Connect with DBeaver

1. *Database → New Database Connection → PostgreSQL*.
2. **Host** `127.0.0.1`, **Port** `5432`, **Database** `eos_monitoring`.
3. **Username** `eos_app` (password in `server\.env`, the part between `eos_app:` and `@`), or `postgres` with its own password.
4. *Test Connection* → let DBeaver download the PostgreSQL driver if asked → *Finish*.

Useful views in DBeaver: open `eos_monitoring → Schemas → public → Tables`, right-click → *View Diagram* for the live ERD; the `eos_records` *Data* tab supports filters, and *References* shows the foreign keys described in [DATA_MODEL.md](DATA_MODEL.md).

## 4. Configure the application

```powershell
npm install
# server\.env is written by npm run local:pg-setup. Without it:
copy server\.env.example server\.env
# then edit DATABASE_URL and SHADOW_DATABASE_URL with the eos_app password
```

## 5. Run migrations

```powershell
npm run db:deploy        # applies server/prisma/migrations to eos_monitoring (use on servers)
# or, while developing schema changes:
npm run db:migrate       # creates a new migration from schema.prisma and applies it
```

Migrations are plain SQL files (`server/prisma/migrations/<timestamp>_<name>/migration.sql`) and can be opened in DBeaver. Applied migrations are recorded in the `_prisma_migrations` table.

## 6. Load dummy data

```powershell
npm run db:seed                    # roles, demo users, default settings, ~46 fictional EOS records and ~47 inventory rows
npm run db:seed -- --fresh         # wipe EOS records and reseed (keeps users and settings)
```

The seed contains **fictional data only** (`*.corp.example.local` host names, invented applications and people). Real workbooks are loaded later with the *Import* button on each EOS page (the inventory from *Inventory → Import CMDB*) in the application.

Demo accounts (development only — change passwords or disable before sharing the environment):

| Username | Role | Password (from `server/.env`) |
|---|---|---|
| `admin` | Administrator | `SEED_ADMIN_PASSWORD` |
| `cm.rina`, `cm.bayu` | Capacity Management | `SEED_CAPACITY_PASSWORD` |
| `viewer.ops`, `viewer.audit` | Viewer · EOS (read-only: EOS and inventory) | `SEED_VIEWER_PASSWORD` |
| `viewer.patch`, `viewer.secops`, `viewer.apps` | Viewer · Patching (read-only: Patching only) | `SEED_VIEWER_PATCHING_PASSWORD` (falls back to `SEED_VIEWER_PASSWORD`) |

Change a password in the app: click your name at the bottom-left → **Change password**. An administrator can reset any password or unlock an account that was locked after five failed sign-ins in **User Management**.

## 7. Run the application

```powershell
npm run dev      # API on http://127.0.0.1:4000 and web app on http://localhost:5173
```

Open <http://localhost:5173> and sign in. To use the production build day to day on this laptop, double-click `start-eos.cmd` instead: see [LOCAL_USE.md](LOCAL_USE.md).

## Notes for developers

* Text comparisons in PostgreSQL are case-sensitive, unlike MySQL's default collation. The app keeps the old behaviour explicitly: searches use `ILIKE`, user names, teams, applications and value mappings are matched with `mode: 'insensitive'`, and sheet values such as Function = Database are compared with `LOWER()`.
* Enum columns (e.g. `category`, `status`) are compared as text in raw SQL (`column::text`), because filter values are bound as text parameters.
* `inet_aton(text)` (created by the first migration) turns an IPv4 address into a number for sorting, like MySQL's `INET_ATON`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `P1001: Can't reach database server` | PostgreSQL is not running or the port in `DATABASE_URL` is wrong. Start the service `postgresql-x64-<version>` in *Services* (services.msc). |
| `password authentication failed for user "eos_app"` | Run `npm run local:pg-setup` again (it sets a new password and updates `server\.env`), or check the password in `.env` is URL-encoded. |
| `password authentication failed for user "postgres"` (pg-setup) | Use the password chosen when PostgreSQL was installed. |
| Port 5173 or 4000 already in use | A previous `npm run dev` is still running: `netstat -ano | findstr :4000`, then `taskkill /PID <pid> /F`. |
