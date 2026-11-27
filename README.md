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
| **EOS OS / DB / Hardware** | Summary charts above the table (follow-up status, priority, records by EOS year; each narrows the table). Tabs (All, Overdue, Requires attention, On track, Due in 30 days, Completed) and a Compact table (Priority with EOS date, server/application, IP, OS/Database/Hardware, target date, status, progress, PIC, Update) or the Sheet layout. Server-side search, multi-filter, sort and pagination; filters persist and are shareable via URL; filtered export to Excel/CSV. |
| **Inventory** | All / Server / DB / Hardware views of the inventory sheet; every view has the sheet's 22 columns (IP_Address … Version) in order with the exact headers. Server = every host with its OS and EOS_EOES_OS; DB = Function "Database" or a Database Type; Hardware = IsVirtual "Physic". EOS DB and EOS Hardware dates are looked up from the EOS records by IP address (and host name). EOS-status tiles, filters, export, add/edit/delete with history, and an import with preview. |
| **Patching** (Monitoring) | Summary charts above the table (action status, priority, SLA due). Vulnerability findings from the patching sheet, with its 18 columns (ip … Note; Dept shown as Department, Column2 and Column3 not imported) in order with the exact headers; one row per ip + pluginName. Tabs (All, Overdue, SLA passed, Due in 30 days, Not started, Completed), a Compact or Sheet table, filters, export, add/edit/delete with history, an import with preview, and a detail page with the other findings of the same ip. Not linked to the inventory or the EOS records. The app adds three columns: **SLA due** = First Seen + sla_cisa days, **Priority** (score from SLA due, priority_cisa, Tindak Lanjut, Timeline, Status) and **Action status** (from Status, Overdue when Timeline has passed). |
| **Record detail** | General info, specifications, EOS information and classification, recommended mitigation, action timeline, risk assessment, escalation, monitoring history, remarks and notes, related records, and every original Excel cell. |
| **Recommendation engine** | Deterministic, explainable rules: phase windows per category, lead times, priority score with a written reason for every point. Thresholds and score points are configurable by administrators; nothing assumes an upgrade by default. |
| **Risk assessment** | Category-level general risks kept strictly apart from facts recorded for the asset. |
| **Follow-up** | Updated from the Update button on the EOS pages and the record page (status, target date, owner, progress, remarks) with field-level history. Overdue is derived, never stored. The separate Follow-up Management page was removed on 2026-11-25. |
| **Data import** | From each EOS page (Import button; history under Import history): upload XLSX/CSV → choose sheet → automatic column mapping (incl. the repeated `IP_Address` header) → row validation and diff against existing records → transactional commit → downloadable results. Unknown columns are kept as original values; only the workbook's note columns (Ya/Tidak decision flags, OS Januari '26, Cek OS M vs Jan26, LKTI OJK, XX) are skipped. |
| **Reports** | From each EOS page (Report button): the report of that category in Excel, CSV or PDF, using the filters applied on the page, with summary statistics, charts and the report history. |
| **Security** | Server-side sessions, scrypt password hashing, role-based authorisation on every API route, CSRF protection, login lockout (administrators can unlock), self-service password change, audit trail with previous/new values. |

## Roles

| Role | Access |
|---|---|
| **Administrator** | Everything, including User Management and Settings. |
| **Capacity Management** | View everything, import data, edit records, update follow-up, reports and exports, audit log. |
| **Viewer** (other teams) | Read-only: dashboard, records, recommendations, risks, follow-up progress. Reports only if an administrator allows it (Settings → Viewer access). |

## Technology

React 19 · TypeScript · Vite · Tailwind CSS 4 · shadcn/ui · Recharts · Lucide — Node.js · Express 5 · Prisma 6 — **MySQL 8.x** (managed with DBeaver) — ExcelJS (XLSX/CSV), pdfmake (PDF).

```
├── client/                 React app (Vite)
│   └── src/
│       ├── pages/          Dashboard, monitoring, record detail, patching, inventory, recommendations, follow-up, import, reports, users, settings, audit
│       ├── components/     ui/ (shadcn), common/, dashboard/, records/, inventory/, patching/, import/, layout/
│       └── lib/            API client, auth, filters, formatting
├── server/                 Express API
│   ├── prisma/             schema.prisma, migrations/ (SQL), seed.ts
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

Double-click **`start-eos.cmd`** in the project folder: it starts MySQL and the app at http://localhost:4000 and opens the browser. **`stop-eos.cmd`** stops both, **`backup-eos.cmd`** makes a backup (one is also made automatically each day). Before importing the real workbook, clear the demo data once with `npm run local:clear-data`. Details: **[docs/LOCAL_USE.md](docs/LOCAL_USE.md)**.

## Quick start (development)

Prerequisites: Node.js 20.19+ and a running MySQL 8.x server. Full instructions, including DBeaver: **[docs/SETUP.md](docs/SETUP.md)**.

```powershell
# 1. Create the database and user (run as MySQL root, e.g. in DBeaver)
#    database/01_create_database.sql   (replace CHANGE_ME)
# 2. Configure
copy server\.env.example server\.env      # set DATABASE_URL / SHADOW_DATABASE_URL
npm install
# 3. Schema and dummy data
npm run db:deploy
npm run db:seed
# 4. Run
npm run dev                               # http://localhost:5173 (API on :4000)
```

Demo accounts are created by the seed (`admin`, `cm.rina`, `cm.bayu`, `viewer.ops`, `viewer.audit`) with the passwords set in `server/.env` (`SEED_*_PASSWORD`). The seed contains **fictional data only**.

## Useful commands

| Command | Purpose |
|---|---|
| `npm run local:start` / `local:stop` | Run / stop the production build with MySQL on this laptop (same as the `.cmd` files) |
| `npm run local:backup` / `local:restore -- -File <f>` | Back up / restore the database (`D:\eos-backups`) |
| `npm run local:clear-data` | Remove all EOS data (keeps users and settings) after a backup |
| `npm run dev` | API (watch mode) + web app |
| `npm run build` / `npm start` | Production build / serve API + built web app |
| `npm test` | Unit tests and API integration tests (needs the seeded database) |
| `npm run typecheck` | TypeScript checks for server and client |
| `npm run db:migrate` | Create a new migration after editing `schema.prisma` |
| `npm run db:seed -- --fresh` | Replace EOS records with fresh dummy data (`--scale=12000` for load testing) |
| `npm run samples -w server` | Regenerate the fictional sample import files in `database/samples/` |
| `npm run docs:dictionary -w server` | Regenerate `docs/DATA_DICTIONARY.md` from the field catalog |
| `npm run recommendations:recompute -w server` | Recompute all recommendations (also runs daily and after rule changes) |

## Documentation

- [docs/LOCAL_USE.md](docs/LOCAL_USE.md) — daily use on the laptop: start/stop, clearing demo data, backups, restore
- [docs/SETUP.md](docs/SETUP.md) — install MySQL, connect DBeaver, migrate, seed, run
- [docs/DATA_MODEL.md](docs/DATA_MODEL.md) — ERD and design decisions
- [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) — every workbook column → database column
- [docs/BUSINESS_RULES.md](docs/BUSINESS_RULES.md) — recommendation, status, matching and import rules; open questions
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — modules, API endpoints, security model
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — production build, configuration, backups, checklist
