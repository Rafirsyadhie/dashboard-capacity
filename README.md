# EOS Monitoring System

Internal web application for the **Capacity Management** team to monitor, analyse and follow up **End of Support (EOS)** across three infrastructure categories: **Operating Systems**, **Databases** and **Hardware**. It replaces fragmented Excel monitoring with one structured, auditable source and answers five questions:

1. Which assets are approaching or have reached EOS?
2. Which need immediate attention?
3. What should be done, and when should it start?
4. What is the risk if nothing is done?
5. How far has mitigation progressed?

> Scope: EOS monitoring, plus a server **inventory** (added 2026-11-21 at the project owner's request) that lists every server with its OS, database and hardware and when each reaches EOS, and **Patching** for vulnerability assessment findings (added 2026-11-24).

## Features

| Area | What it does |
|---|---|
| **Executive dashboard** | KPI figures with OS/DB/HW breakdowns; EOS by year, quarter, criticality, application, support group, mitigation and action status; month × category heatmap over the 24-month EOS report (cells open the matching records); a separate Patching dashboard with a month × priority heatmap over the 6-month patching report; next-12-months timeline; mitigation progress. Every number comes from the database and every chart follows the filters. |
| **EOS OS / DB / Hardware** | Summary charts above the table (follow-up status, priority, records by EOS year; each narrows the table). Tabs (All, EOS overdue, Target date missed, Requires attention, On track, Due in 30 days, Completed) and a Compact table (Priority with EOS date, server/application, IP, OS/Database/Hardware, Timeline, status, PIC, Update) or the Sheet layout. Server-side search, multi-filter, sort and pagination; filters persist and are shareable via URL; filtered export to Excel/CSV. |
| **Inventory** | All / Server / DB / Hardware views of the inventory sheet; every view has the sheet's 22 columns (IP Address … Version) in order with the exact headers. Server = every host with its OS and EOS OS Date (the sheet's EOS_EOES_OS); DB = Function "Database" or a Database Type; Hardware = Is Virtual "Physic". EOS DB and EOS Hardware dates are looked up from the EOS records by IP address + Application. EOS-status tiles, filters, export, add/edit/delete with history. Imported from **Inventory → Import CMDB** (one file for every inventory page). |
| **Patching** (Monitoring) | Summary charts above the table (action status, priority, SLA due). Vulnerability findings from the patching file: columns A–O (IP Address … Validasi Tim VA, structure of 2026-12-10), then the follow-up columns filled in the app (Tindak Lanjut, Timeline, Status); one row per IP Address + Plugin Name. Tabs (All, SLA overdue, Target date missed, Due in 30 days, In progress, Not started, Completed), a Compact or Sheet table, filters, export, add/edit/delete with history, an import with preview, and a detail page with the other findings of the same IP Address. Not linked to the inventory or the EOS records. The app adds three columns: **SLA due** = First Seen + 180 days (SLA CISO, stored automatically), **Priority** (score from SLA due, Tindak Lanjut, Timeline, Status) and **Action status** (from Status; SLA overdue when the SLA due has passed, else Target date missed when Timeline has passed). |
| **Record detail** | General info, specifications, EOS information and classification, recommended mitigation, action timeline, risk assessment, escalation, monitoring history, remarks and notes, related records, and every original Excel cell. |
| **Recommendation engine** | Deterministic, explainable rules: phase windows per category, lead times, priority score with a written reason for every point. Thresholds and score points are configurable by administrators; nothing assumes an upgrade by default. |
| **Risk assessment** | Category-level general risks kept strictly apart from facts recorded for the asset. |
| **Follow-up** | Updated from the Update button on the EOS pages and the record page (status, Timeline, owner, remarks) with field-level history. Target date missed is derived, never stored. The separate Follow-up Management page was removed on 2026-11-25. |
| **Data import** | One wizard for the EOS sheets, the CMDB (inventory) and Patching (each EOS page's and the Patching page's Import button, and Inventory → Import CMDB; Import history shows the imports of the page it is opened from): upload XLSX/CSV → choose sheet → automatic column mapping (incl. the repeated `IP_Address` header) → row validation and diff against existing records → transactional commit → downloadable results. Unknown columns are kept as original values unless set to **Don't import** in the mapping; the workbook's note columns (Ya/Tidak decision flags, OS Januari '26, Cek OS M vs Jan26, LKTI OJK, XX) are suggested as Don't import. |
| **Reports** | From each EOS page (Report button): the report of that category in Excel, CSV or PDF, using the filters applied on the page, with summary statistics, charts and the report history. |
| **Security** | Server-side sessions, scrypt password hashing, role-based authorisation on every API route, CSRF protection, login lockout (administrators can unlock), self-service password change, audit trail with previous/new values. |

## Roles

| Role | Access |
|---|---|
| **Administrator** | Everything, including User Management and Settings. |
| **Capacity Management** | View everything, import data, edit records, update follow-up, reports and exports, audit log. |
| **Viewer** (other teams) | Read-o. Reports only if an administrator allows it (Settings → Viewer access). |

## Technology

The whole application is written in **JavaScript** and runs as a single Node.js process in production: the Express API also serves the built React app. PostgreSQL runs separately.

### Frontend (`client/`)

| Library | Version | Used for |
|---|---|---|
| React | 19 | User interface |
| Vite | 8 | Dev server and production build |
| React Router | 7 | Page routing |
| TanStack Query | 5 | Fetching and caching API data |
| Tailwind CSS | 4 | Styling |
| shadcn/ui (Radix UI primitives, `class-variance-authority`, `clsx`, `tailwind-merge`, `tw-animate-css`) | — | Buttons, dialogs, dropdowns, tables and other UI components |
| Recharts | 3 | Dashboard and summary charts |
| Lucide React | 0.550 | Icons |
| Sonner | 2 | Toast notifications |
| cmdk | 1 | Searchable multi-select filters |
| IBM Plex Sans / Mono (`@fontsource`) | 5 | Fonts, bundled so the app needs no internet |

### Backend (`server/`)

| Library | Version | Used for |
|---|---|---|
| Node.js | 20.19+ (developed on 24) | Runtime |
| Express | 5 | HTTP API and serving the built web app |
| Prisma (ORM + migrations) | 6.19 | Database access, schema and migrations |
| Zod | 3 | Validating request bodies and import rows |
| ExcelJS | 4 | Reading XLSX/CSV imports, writing Excel/CSV exports and reports |
| pdfmake | 0.2 | PDF reports |
| Multer | 2 | File uploads (imports) |
| Helmet | 8 | Security headers and content-security policy |
| express-rate-limit | 8 | Login rate limiting |
| cookie-parser | 1 | Session and CSRF cookies |
| dotenv | 17 | Loading `server/.env` |

Passwords are hashed with Node's built-in `crypto.scrypt`; no extra auth library is used.

### Database

| Software | Version | Used for |
|---|---|---|
| PostgreSQL | any supported version (developed on 19) | Application database `eos_monitoring` |
| DBeaver Community | any recent | Inspecting and managing the database (optional, client only) |

### Development tools

| Tool | Used for |
|---|---|
| Vitest 4 | Unit and API integration tests |
| concurrently | Running server and client together with `npm run dev` |
| Git + GitHub | Version control |
| Visual Studio Code | Editor |

## What to install

Every library in the tables above is installed by `npm install` (development) or `npm ci` (server). Only the software below has to be installed by hand.

### On a development laptop

| Software | Version | Notes |
|---|---|---|
| **Node.js** (includes npm) | 20.19 or newer, LTS 22/24 recommended | <https://nodejs.org> |
| **PostgreSQL** | any supported version | Windows installer (service). See [docs/SETUP.md](docs/SETUP.md) |
| **Git** | any recent | To clone and commit |
| DBeaver Community | any recent | Optional, to look at the database |
| Visual Studio Code | any recent | Optional, any editor works |

### On an internal server (deployment)

| Software | Notes |
|---|---|
| **Node.js** 20.19+ (LTS 22 recommended) | Runs the app (`npm start`) |
| **PostgreSQL** | On the same server or a separate database server. Create a dedicated user such as `eos_app` and do not use `postgres` |
| **Reverse proxy**: IIS with URL Rewrite + ARR (Windows) or nginx (Linux) | The app only listens on `127.0.0.1:4000`, so other PCs reach it through the proxy. The proxy also provides HTTPS |
| **Service manager**: NSSM or Task Scheduler (Windows), systemd or PM2 (Linux) | Keeps the app running after a crash or reboot |
| **HTTPS certificate** (from the infrastructure team or the internal CA) | Required; set `COOKIE_SECURE=true` |
| `pg_dump` (installed with PostgreSQL) | Daily database backups |
| Git | Only if the code is pulled from GitHub on the server |

Check these with the infrastructure team before installing:

- **Internet access.** `npm ci` downloads packages from npm and the Prisma engine files. Without internet access, use an internal npm mirror/proxy, or build on a laptop and copy `node_modules` and `client/dist` to the server (the server code runs as it is from `server/src`).
- **Server OS.** If the server runs Linux but the build is made on Windows, add the Linux target to `binaryTargets` in `server/prisma/schema.prisma`. Building on the server itself avoids this.
- **Ports.** 443 open for the proxy; 4000 stays local; 5432 open between the servers only if PostgreSQL is on another machine.

Build, configuration and go-live steps: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**.

### Project structure

```
├── client/                 React app (Vite)
│   └── src/
│       ├── pages/          Dashboard, monitoring, record detail, patching, inventory, recommendations, follow-up, import, reports, users, settings, audit
│       ├── components/     ui/ (shadcn), common/, dashboard/, records/, inventory/, patching/, import/, layout/
│       └── lib/            API client, auth, filters, formatting
├── server/                 Express API
│   ├── prisma/             schema.prisma, migrations/ (SQL), seed.js
│   ├── src/
│   │   ├── auth/           sessions, password hashing, permissions, middleware
│   │   ├── domain/         field catalog, sheet layouts, inventory and patching columns, matching keys, value mappings, recommendation engine, record writer
│   │   ├── modules/        records, inventory, patching, actions, dashboard, imports, reports, exports, settings, users, audit
│   │   └── lib/            dates, IP normalisation, audit, cache
│   └── test/               unit + API integration tests
├── database/               create-database SQL, consolidated schema SQL, sample import files
├── docs/                   setup, data model/ERD, data dictionary, business rules, architecture, deployment
└── scripts/                start/stop, backup/restore, clear data (local laptop use)
```

## Daily use on this laptop

Double-click **`start-eos.cmd`** in the project folder: it checks PostgreSQL, starts the app at http://localhost:4000 and opens the browser. **`stop-eos.cmd`** stops the app, **`backup-eos.cmd`** makes a backup (one is also made automatically each day). Before importing the real workbook, clear the demo data once (see below). Details: **[docs/LOCAL_USE.md](docs/LOCAL_USE.md)**.

## Switching from demo data to real data

**1. Clear the demo data.** With PostgreSQL running (it starts with Windows), run from the project folder:

```powershell
npm run local:clear-data
```

It lists what will be removed and asks you to type `DELETE`. It **backs up the database first** (`D:\eos-backups\eos_monitoring-<date>-<time>-pre-clear.sql`) and then removes:

- every EOS record (OS, DB, Hardware)
- every inventory row and patching finding
- the import and report history
- the demo entries of the hardware model reference

It keeps users, roles, recommendation settings, value and column mappings and the audit log. The audit log also records the clearing.

**2. Import the real sheets** in the app (http://localhost:4000). Each sheet has its own Import button:

| Sheet | Where to import it |
|---|---|
| EOS OS | **EOS Operating System → Import** |
| EOS DB | **EOS DB → Import** |
| EOS Hardware | **EOS Hardware → Import** |
| Inventory | **Inventory → Import CMDB** |
| Patching | **Monitoring → Patching → Import** |

Every import shows a review step before anything is saved: new records, updates, unchanged rows, rows that need review and rows that cannot be imported. After the inventory and EOS Hardware imports, open **EOS Hardware → Model EOS reference**: it lists the models of the physical inventory servers that have an EOS Hardware record, with the EOS date from those records. Click a model to see its page and fill in its generation, sales status, end of sale and replacement. **Inventory → Hardware → Model EOS reference** lists every model of the physical servers, and takes an EOS date typed per model for servers without an EOS Hardware record.

**3. Replace the demo accounts.**

- Create real accounts in **User Management**.
- Deactivate `cm.rina`, `cm.bayu`, `viewer.ops`, `viewer.audit`, `viewer.patch`, `viewer.secops` and `viewer.apps`.
- Change the `admin` password (your name at the bottom-left → **Change password**).

**To undo**, restore the `-pre-clear` backup:

```powershell
npm run local:stop
npm run local:restore -- -File D:\eos-backups\eos_monitoring-<date>-<time>-pre-clear.sql
npm run local:start
```

> `npm run local:clear-data` also removes real data, so run it again only if you want to start over (it still backs up first). `npm run db:seed -- --fresh` refuses to run once real records exist, so demo data cannot overwrite real data by accident.

## Quick start (development)

Prerequisites: Node.js 20.19+ and a running PostgreSQL server. Full instructions, including DBeaver: **[docs/SETUP.md](docs/SETUP.md)**.

```powershell
npm install
# 1. Create the database and user, and write server\.env (asks for the postgres password)
npm run local:pg-setup                    # or: database/01_create_database.sql as postgres, then copy server\.env.example
# 2. Schema and dummy data
npm run db:deploy
npm run db:seed
# 3. Run
npm run dev                               # http://localhost:5173 (API on :4000)
```

Demo accounts are created by the seed (`admin`, `cm.rina`, `cm.bayu`, `viewer.ops`, `viewer.audit`, and the Patching viewers `viewer.patch`, `viewer.secops`, `viewer.apps`) with the passwords set in `server/.env` (`SEED_*_PASSWORD`). The seed contains **fictional data only**.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run local:start` / `local:stop` | Run / stop the production build on this laptop (same as the `.cmd` files) |
| `npm run local:pg-setup` | Create the PostgreSQL user and databases and write `server/.env` (once) |
| `npm run local:backup` / `local:restore -- -File <f>` | Back up / restore the database (`D:\eos-backups`) |
| `npm run local:clear-data` | Remove all EOS data (keeps users and settings) after a backup |
| `npm run dev` | API (watch mode) + web app |
| `npm run build` / `npm start` | Production build (Prisma client + web app) / serve API + built web app |
| `npm test` | Unit tests and API integration tests (needs the seeded database) |
| `npm run db:migrate` | Create a new migration after editing `schema.prisma` |
| `npm run db:seed -- --fresh` | Replace EOS records with fresh dummy data (`--scale=12000` for load testing) |
| `npm run samples -w server` | Regenerate the fictional sample import files in `database/samples/` |
| `npm run docs:dictionary -w server` | Regenerate `docs/DATA_DICTIONARY.md` from the field catalog |
| `npm run recommendations:recompute -w server` | Recompute all recommendations (also runs daily and after rule changes) |

## Documentation

- [docs/LOCAL_USE.md](docs/LOCAL_USE.md) — daily use on the laptop: start/stop, clearing demo data, backups, restore
- [docs/SETUP.md](docs/SETUP.md) — install PostgreSQL, connect DBeaver, migrate, seed, run
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md) — ERD and design decisions
- [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) — every workbook column → database column
- [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) — recommendation, status, matching and import rules; open questions
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, API endpoints, security model
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — production build, configuration, backups, checklist
