# Setup guide — MySQL, DBeaver and the application

Requirements: **Node.js 20.19+** (developed on Node 24), **MySQL Server 8.x** (developed on 8.4 LTS), **DBeaver** (any recent Community edition).

DBeaver is only a client for inspecting and managing the database. The database engine is MySQL Server, which must be installed and running.

---

## 1. Install and run MySQL Server 8.x

Choose one option.

### Option A — MySQL Installer (Windows service, needs admin rights)

1. Download **MySQL Installer for Windows** from <https://dev.mysql.com/downloads/installer/> and choose *Server only*.
2. Keep port **3306** (or pick another), set a root password, and let it install the Windows service `MySQL84`.
3. If you use another port than the one in `server/.env`, update `DATABASE_URL`.

### Option B — Portable ZIP (no admin rights) — used on the development laptop

The development machine runs MySQL 8.4.11 from `D:\mysql-server` on **port 3307**, so it does not clash with XAMPP's MariaDB on 3306.

```powershell
# 1. Download and extract (≈ 280 MB zip, ≈ 950 MB extracted)
#    https://dev.mysql.com/downloads/mysql/8.4.html  ->  "Windows (x86, 64-bit), ZIP Archive"
#    Extract to D:\mysql-server\mysql-8.4.11-winx64

# 2. Create D:\mysql-server\my.ini
[mysqld]
basedir="D:/mysql-server/mysql-8.4.11-winx64"
datadir="D:/mysql-server/data"
port=3307
bind-address=127.0.0.1
character-set-server=utf8mb4
collation-server=utf8mb4_0900_ai_ci

# 3. Initialise the data directory (once)
D:\mysql-server\mysql-8.4.11-winx64\bin\mysqld.exe --defaults-file="D:\mysql-server\my.ini" --initialize-insecure

# 4. Start the server (keep the window open, or use scripts\mysql-start.ps1)
D:\mysql-server\mysql-8.4.11-winx64\bin\mysqld.exe --defaults-file="D:\mysql-server\my.ini"

# 5. Set a root password
D:\mysql-server\mysql-8.4.11-winx64\bin\mysql.exe --defaults-file="D:\mysql-server\my.ini" -u root
ALTER USER 'root'@'localhost' IDENTIFIED BY '<strong password>';
```

`scripts/mysql-start.ps1` and `scripts/mysql-stop.ps1` start and stop this portable instance. To run it as a Windows service instead (admin PowerShell): `mysqld --install MySQL84-EOS --defaults-file="D:\mysql-server\my.ini"` then `net start MySQL84-EOS`.

## 2. Create the database and application user

Run [`database/01_create_database.sql`](../database/01_create_database.sql) as root (from DBeaver: open the file, connect as root, *Execute script* — Alt+X). Replace `CHANGE_ME` with a strong password first. It creates:

* `eos_monitoring` — application database
* `eos_monitoring_shadow` — scratch database Prisma uses to validate migrations (development only)
* `eos_app` — least-privilege user with rights on those two databases only

## 3. Connect with DBeaver

1. *Database → New Database Connection → MySQL*.
2. **Host** `127.0.0.1`, **Port** `3307` (or 3306 for Option A), **Database** `eos_monitoring`.
3. **Username** `eos_app` (or root), **Password** as set in step 2.
4. *Driver properties* tab: set `allowPublicKeyRetrieval = true` (MySQL 8.4 uses `caching_sha2_password`; without SSL the driver needs this to fetch the server key) and `useSSL = false` for a local server.
5. *Test Connection* → let DBeaver download the MySQL driver if asked → *Finish*.

On the development laptop a connection named **"EOS Monitoring (MySQL 8.4 local :3307)"** has already been added to DBeaver's workspace (it asks for the password on first connect).

Useful views in DBeaver: open `eos_monitoring → Tables`, right-click → *View Diagram* for the live ERD; the `eos_records` *Data* tab supports filters, and *References* shows the foreign keys described in [DATA_MODEL.md](DATA_MODEL.md).

## 4. Configure the application

```powershell
copy server\.env.example server\.env
# edit server\.env: DATABASE_URL and SHADOW_DATABASE_URL with the eos_app password and port
npm install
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

The seed contains **fictional data only** (`*.corp.example.local` host names, invented applications and people). Real workbooks are loaded later with the *Import* button on each EOS page (and on the Inventory page) in the application.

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

## Troubleshooting

| Symptom | Fix |
|---|---|
| `P1001: Can't reach database server` | MySQL is not running or the port in `DATABASE_URL` is wrong. `mysqladmin --port=3307 -u root -p ping`. |
| `Public Key Retrieval is not allowed` (DBeaver) | Set driver property `allowPublicKeyRetrieval=true`. |
| `Access denied for user 'eos_app'@'localhost'` | Re-run the `CREATE USER` / `GRANT` statements; check the password in `.env` is URL-encoded. |
| Port 5173 or 4000 already in use | A previous `npm run dev` is still running: `netstat -ano | findstr :4000`, then `taskkill /PID <pid> /F`. |
