# Architecture

```
Browser (React SPA) ──/api──▶ Express API ──Prisma──▶ PostgreSQL (eos_monitoring)
                                   │                        ▲
                                   ├─ ExcelJS / pdfmake      └── DBeaver (inspection)
                                   └─ in-process cache (30–60 s, cleared on every write)
```

- **Client** — React 19 + Vite. Server state via TanStack Query (cached, previous data kept while refetching). Filter state lives in the URL. shadcn/ui components on Tailwind CSS 4; Recharts for charts.
- **Server** — Express 5, JavaScript (ES modules, run directly by Node.js; no build step). Layers: `auth/` (sessions, permissions), `domain/` (pure business logic: field catalog, matching, mappings, recommendation engine, record writer), `modules/` (HTTP routes), `lib/` (dates, IP, audit, cache).
- **Database** — Prisma schema + SQL migrations. Writes use Prisma; filtered lists and aggregates use parameterised raw SQL (`Prisma.sql`) built by one shared filter builder (`modules/records/query.js`), so a filter means the same thing in tables, dashboard, exports and reports.

## Security model

| Control | Implementation |
|---|---|
| Authentication | Username + password; scrypt (N=2¹⁷) hashing; generic error for unknown user / wrong password; 5 failed attempts → 15-minute lock; rate limit on login. |
| Sessions | Random 256-bit token in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` when `COOKIE_SECURE=true`); only its SHA-256 hash is stored (`user_sessions`); absolute (12 h) and idle (2 h) expiry; revoked on logout, password change, role change, deactivation, deletion. |
| Authorisation | Every route declares a permission (`requirePermission`); roles map to permissions in `role_permissions`. Viewers can never receive write permissions through configuration (`VIEWER_CONFIGURABLE`). The UI hides what a role cannot do, but the API enforces it independently. |
| CSRF | State-changing requests require `X-Requested-With: XMLHttpRequest`; no CORS is enabled. |
| Input | zod validation on every body/query; parameterised SQL only; upload type/size limits; CSV formula-injection neutralised in exports. |
| Headers | helmet (CSP in production). |
| Audit | `audit_logs` + `audit_log_changes` (field, previous, new) for sign-ins, imports, record/follow-up changes, status and target-date changes, rule/mapping changes, user and permission changes, exports and reports. No API can edit or delete audit entries. |

## API

All endpoints are under `/api`, require a session (except `auth/login` and `health`) and return JSON unless they produce a file.

| Method & path | Permission | Purpose |
|---|---|---|
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password` | — / session | Authentication |
| `GET /records` | records.view | Filtered, sorted, paginated list (`category`, `q`, all filters, `page`, `pageSize`, `sort`, `dir`) |
| `GET /records/filter-options` | records.view | Distinct values for filters, from the data |
| `GET /records/fields` | records.view | Field catalog for a category |
| `GET /records/:id` | records.view | Full detail with live recommendation and risk (next step, reasons, suggested start and recommended target only with recommendations.view) |
| `POST /records`, `PATCH /records/:id`, `DELETE /records/:id`, `POST /records/:id/notes` | records.edit | Create / edit / delete / annotate |
| `GET /inventory` (`view=all\|server\|db\|hardware`, filters, paging, sort), `GET /inventory/layout`, `GET /inventory/filter-options`, `GET /inventory/:id`, `GET /inventory/template` | records.view | Inventory views with EOS-status summary, columns, filter values, detail with linked EOS records and history |
| `POST /inventory`, `PATCH /inventory/:id`, `DELETE /inventory/:id` | records.edit | Add / edit / delete a server (audited) |
| `POST /inventory/import/preview` (multipart), `POST /inventory/import/commit` | import.run | Inventory import: check every row, then save in one transaction |
| `GET /inventory/export` | reports.export | Export of the current inventory view (xlsx/csv) |
| `GET /patching` (filters, paging, sort), `GET /patching/layout`, `GET /patching/filter-options`, `GET /patching/:id`, `GET /patching/template` | patching.view | Patching findings with summary (Aging Status, Vuln Status, SLA status), columns, filter values, detail with other findings of the same IP and history |
| `POST /patching`, `PATCH /patching/:id`, `DELETE /patching/:id` | records.edit | Add / edit / delete a finding (audited) |
| `POST /patching/import/preview` (multipart), `POST /patching/import/commit` | import.run | Patching import: check every row, then save in one transaction |
| `GET /patching/export` | reports.export | Export of the filtered findings (xlsx/csv) |
| `GET /actions`, `GET /actions/summary`, `GET /actions/:id/history` | records.view | Follow-up lists, tab counts, history |
| `POST /actions`, `PATCH /actions/:id` | actions.edit | Create / update follow-up |
| `GET /dashboard`, `GET /dashboard/timeline` | dashboard.view | Aggregates (same filters as records) |
| `GET /dashboard/patching` | patching.view | Patching dashboard aggregates (same filters as `GET /patching`, no tab) |
| `GET /settings/value-mappings`, `GET /settings/column-mappings` | records.view | Mappings (read) |
| `GET /settings/recommendation` (+ records.view), `GET /settings/patching-scoring`, `GET /patching/recommendations`, `GET /patching/recommendations/rules` (+ patching.view) | recommendations.view | Recommendation rules and the Patching recommendations (not for viewers, 2026-11-30) |
| `PUT /settings/recommendation`, `PUT/DELETE /settings/value-mappings`, `DELETE /settings/column-mappings/:id`, `GET/PUT /settings/access` | settings.manage | Change rules, mappings, viewer access |
| `POST /imports` (multipart), `POST /imports/:id/analyze`, `POST /imports/:id/preview`, `GET /imports/:id/preview/rows`, `POST /imports/:id/commit`, `POST /imports/:id/cancel` | import.run | Import workflow |
| `GET /imports`, `GET /imports/:id`, `GET /imports/:id/rows`, `GET /imports/:id/results.xlsx`, `GET /imports/template` | import.view | History, results, templates |
| `GET /exports/records` | reports.export | Filtered export (xlsx/csv) |
| `GET /reports/types`, `GET /reports/history?category=`, `GET /reports/:key?format=` | reports.export | One report per EOS category (`os`, `db`, `hw`) in xlsx/csv/pdf, generated from each EOS page |
| `GET/POST /users`, `PATCH /users/:id` | users.manage | User management |
| `GET /audit`, `GET /audit/export` | audit.view | Audit trail |

## Performance

Measured on the development laptop with **12,001 records** (`npm run db:seed -- --fresh --scale=12000`):

| Operation | Time |
|---|---|
| Monitoring list (any filter/sort/page combination) | 26–108 ms |
| Dashboard aggregates (uncached / cached) | 239 ms / 5 ms |
| Record detail | 47 ms |
| Excel export, ~6,900 OS rows | 1.2 s |
| PDF summary report / risk report (Excel, 12k rows) | 1.3 s / 1.8 s |
| Recompute all recommendations | 4.2 s |

Lists, filters, sorting and pagination run in SQL on indexed columns; the browser only receives one page. Aggregates use `GROUP BY` over a single filtered CTE. Imports run inside one transaction.
