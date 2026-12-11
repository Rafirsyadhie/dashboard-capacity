import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { DefinitionList, EmptyState, ErrorState, PageHeader, Panel } from '@/components/common/states';
import { BatchStatus, ImportHistoryTable } from '@/components/import/ImportHistoryTable';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { IMPORT_KIND, IMPORT_KINDS } from '@/lib/imports';
import { cn } from '@/lib/utils';

function Detail({ id }) {
  const location = useLocation();
  const [outcome, setOutcome] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const b = useQuery({ queryKey: ['import', id], queryFn: () => api.get(`/imports/${id}`) });
  const rows = useQuery({ queryKey: ['import-results', id, outcome, page, pageSize], queryFn: () => api.get(`/imports/${id}/rows${toQuery({ outcome, page, pageSize })}`) });
  if (b.error) return <ErrorState error={b.error} onRetry={() => b.refetch()} />;
  if (!b.data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const d = b.data;
  const cfg = IMPORT_KIND[d.category];
  // Back to the list it was opened from (Import history or Import CMDB); Import history by default.
  const back = location.state?.back ?? { to: `/import?category=${d.category}`, label: 'Import history' };
  return (
    <>
      <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        {back.label}
      </Link>
      <PageHeader
        title={`Import #${d.id}`}
        description={d.fileName}
        actions={
          <Button variant="outline" size="sm" onClick={() => download(`/imports/${d.id}/results.xlsx`, `import-${d.id}-results.xlsx`).catch((e) => toast.error(errorMessage(e)))}>
            <Download />
            Download validation results
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter rows by outcome">
            {[
              ['', 'All rows', d.totalRows],
              ['INSERTED', 'Inserted', d.outcomes.INSERTED ?? 0],
              ['UPDATED', 'Updated', d.outcomes.UPDATED ?? 0],
              ['UNCHANGED', 'Unchanged', d.outcomes.UNCHANGED ?? 0],
              ['SKIPPED', 'Skipped', d.outcomes.SKIPPED ?? 0],
              ['FAILED', 'Failed', d.outcomes.FAILED ?? 0],
            ].map(([k, label, n]) => (
              <button
                key={String(k)}
                type="button"
                aria-pressed={outcome === k}
                onClick={() => {
                  setOutcome(String(k));
                  setPage(1);
                }}
                className={cn('rounded-md border bg-card px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50', outcome === k ? 'border-primary bg-accent font-medium' : 'text-muted-foreground hover:text-foreground')}
              >
                {label} <span className="num ml-1 font-medium text-foreground">{n}</span>
              </button>
            ))}
          </div>
          <div className="rounded-lg border bg-card">
            <DataTable
              minWidth={640}
              columns={[
                { key: 'row', header: 'Row', cell: (r) => <span className="num">{r.rowNumber}</span> },
                { key: 'outcome', header: 'Outcome', cell: (r) => <span className="text-xs font-medium">{r.outcome}</span> },
                {
                  key: 'record',
                  header: `${cfg.noun.one[0].toUpperCase()}${cfg.noun.one.slice(1)}`,
                  cell: (r) =>
                    r[cfg.rowIdField] ? (
                      <Link to={cfg.recordPath(r[cfg.rowIdField])} className="underline underline-offset-2">
                        #{r[cfg.rowIdField]}
                      </Link>
                    ) : (
                      '—'
                    ),
                },
                {
                  key: 'msg',
                  header: 'Details',
                  cell: (r) => (
                    <div className="space-y-0.5 text-xs">
                      {r.message && <div>{r.message}</div>}
                      {r.messages.map((m) => (
                        <div key={m.id} className={m.level === 'ERROR' ? 'text-sev-critical' : m.level === 'WARNING' ? 'text-sev-medium' : 'text-muted-foreground'}>
                          {m.level}: {m.columnName ? `${m.columnName} — ` : ''}
                          {m.message}
                        </div>
                      ))}
                    </div>
                  ),
                },
              ]}
              rows={rows.data?.items}
              rowKey={(r) => r.id}
              loading={rows.isLoading}
              error={rows.error}
              empty={<EmptyState title="No rows with this outcome" />}
            />
            {rows.data && rows.data.total > 0 && <Pagination page={page} pageSize={pageSize} total={rows.data.total} onPage={setPage} onPageSize={setPageSize} noun="rows" />}
          </div>
        </div>
        <aside className="space-y-4">
          <Panel title="Summary">
            <DefinitionList
              items={[
                { label: 'Status', value: <BatchStatus s={d.status} /> },
                { label: 'Import', value: cfg.label },
                { label: 'Worksheet', value: d.sheetName ? `${d.sheetName} (header row ${d.headerRow})` : null },
                { label: 'Strategy', value: { UPSERT: 'Add new and update existing', INSERT_ONLY: 'Add new records only', REVIEW: 'Review each update' }[d.strategy ?? ''] ?? d.strategy },
                { label: 'Imported by', value: d.importedBy },
                { label: 'Uploaded', value: formatDateTime(d.createdAt) },
                { label: 'Committed', value: d.committedAt ? formatDateTime(d.committedAt) : null },
                { label: 'Messages', value: `${d.logLevels.ERROR ?? 0} errors · ${d.logLevels.WARNING ?? 0} warnings · ${d.logLevels.INFO ?? 0} info` },
              ]}
            />
            {d.errorMessage && <p className="mt-3 text-sm text-sev-critical">{d.errorMessage}</p>}
          </Panel>
          {d.messageCodes.length > 0 && (
            <Panel title="Message types">
              <ul className="space-y-1 text-sm">
                {d.messageCodes.map((m) => (
                  <li key={`${m.code}-${m.level}`} className="flex justify-between gap-3">
                    <span className="font-mono text-xs">{m.code}</span>
                    <span className="num text-muted-foreground">
                      {m.count} {m.level.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {d.columnMappings.length > 0 && (
            <Panel title="Column mapping used" bodyClassName="max-h-96 overflow-y-auto p-0 scrollbar-thin">
              <table className="w-full text-xs">
                <tbody>
                  {d.columnMappings.map((m) => (
                    <tr key={m.id} className="border-b last:border-0">
                      <td className="px-4 py-1.5 text-muted-foreground">{m.sourceHeader}</td>
                      <td className="px-4 py-1.5">{m.targetLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </aside>
      </div>
    </>
  );
}

/**
 * Import history and the details of each import: one tab per EOS sheet, Patching and CMDB
 * (2026-12-10), for the areas the user can view. New imports start from each page's Import button
 * (the CMDB from Inventory → Import CMDB since 2026-12-11).
 */
export function ImportPage() {
  const params = useParams();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const { can } = useAuth();
  const sub = params['*'] ?? '';
  const id = Number(sub);
  if (sub && Number.isInteger(id) && id > 0) return <Detail id={id} />;
  const kinds = IMPORT_KINDS.filter((k) => can(IMPORT_KIND[k].permission));
  const category = kinds.find((c) => c === sp.get('category')) ?? null;
  return (
    <>
      {category && (
        <Link to={IMPORT_KIND[category].path} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {IMPORT_KIND[category].page}
        </Link>
      )}
      <PageHeader title="Import history" description="Every import with its results. To import a file, use the Import button on its page." />
      <Tabs value={category ?? 'all'} onValueChange={(v) => navigate(v === 'all' ? '/import' : `/import?category=${v}`, { replace: true })}>
        <div className="mb-4 overflow-x-auto scrollbar-thin">
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            {kinds.map((c) => (
              <TabsTrigger key={c} value={c}>
                {IMPORT_KIND[c].tab}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
      </Tabs>
      <ImportHistoryTable key={category ?? 'all'} category={category} back={{ to: category ? `/import?category=${category}` : '/import', label: 'Import history' }} />
    </>
  );
}
