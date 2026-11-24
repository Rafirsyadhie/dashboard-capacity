import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, FileUp } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { DefinitionList, EmptyState, ErrorState, PageHeader, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { CATEGORY_PAGE, CATEGORY_PATH, formatDateTime, type Category } from '@/lib/format';
import { cn } from '@/lib/utils';

interface Batch {
  id: number;
  category: 'OS' | 'DB' | 'HW';
  fileName: string;
  fileSize: number;
  sheetName: string | null;
  status: 'UPLOADED' | 'PREVIEWED' | 'COMMITTED' | 'CANCELLED' | 'FAILED';
  totalRows: number;
  insertedRows: number;
  updatedRows: number;
  unchangedRows: number;
  skippedRows: number;
  failedRows: number;
  warningRows: number;
  createdAt: string;
  committedAt: string | null;
  importedBy: string;
  errorMessage: string | null;
}

const STATUS_STYLE: Record<Batch['status'], string> = {
  UPLOADED: 'bg-st-notstarted-soft text-st-notstarted',
  PREVIEWED: 'bg-st-pending-soft text-st-pending',
  COMMITTED: 'bg-st-completed-soft text-st-completed',
  CANCELLED: 'bg-st-hold-soft text-st-hold',
  FAILED: 'bg-st-overdue-soft text-st-overdue',
};
const STATUS_TEXT: Record<Batch['status'], string> = { UPLOADED: 'Uploaded', PREVIEWED: 'Validated, not imported', COMMITTED: 'Imported', CANCELLED: 'Cancelled', FAILED: 'Failed (rolled back)' };

function BatchStatus({ s }: { s: Batch['status'] }) {
  return <span className={cn('rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', STATUS_STYLE[s])}>{STATUS_TEXT[s]}</span>;
}

function History({ category }: { category: Category | null }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const q = useQuery({
    queryKey: ['imports', category, page, pageSize],
    queryFn: () => api.get<{ total: number; items: Batch[] }>(`/imports${toQuery({ category: category ?? undefined, page, pageSize })}`),
  });
  return (
    <div className="rounded-lg border bg-card">
      <DataTable
        minWidth={900}
        columns={[
          { key: 'date', header: 'Uploaded', cell: (b) => <span className="num whitespace-nowrap">{formatDateTime(b.createdAt)}</span> },
          { key: 'file', header: 'File', cell: (b) => <div className="max-w-64"><div className="truncate font-medium">{b.fileName}</div><div className="truncate text-xs text-muted-foreground">{b.category}{b.sheetName ? ` · ${b.sheetName}` : ''}</div></div> },
          { key: 'status', header: 'Status', cell: (b) => <BatchStatus s={b.status} /> },
          { key: 'by', header: 'Imported by', cell: (b) => b.importedBy },
          {
            key: 'counts',
            header: 'Rows',
            cell: (b) =>
              b.status === 'COMMITTED' ? (
                <span className="num text-xs">
                  {b.totalRows} rows · <span className="text-st-completed">{b.insertedRows} new</span> · {b.updatedRows} updated · {b.unchangedRows} unchanged · {b.skippedRows} skipped · <span className={b.failedRows ? 'text-sev-critical' : ''}>{b.failedRows} failed</span>
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">{b.totalRows ? `${b.totalRows} rows validated` : '—'}</span>
              ),
          },
        ]}
        rows={q.data?.items}
        rowKey={(b) => b.id}
        loading={q.isLoading}
        error={q.error}
        onRetry={() => q.refetch()}
        onRowClick={(b) => navigate(`/import/${b.id}`)}
        empty={<EmptyState icon={FileUp} title="No imports yet" description="Imports appear here with their results once a file has been uploaded with the Import button of an EOS page." />}
      />
      {q.data && q.data.total > 0 && <Pagination page={page} pageSize={pageSize} total={q.data.total} onPage={setPage} onPageSize={setPageSize} noun="imports" />}
    </div>
  );
}

interface BatchDetail extends Batch {
  headerRow: number | null;
  strategy: string | null;
  columnMappings: { id: number; columnIndex: number; sourceHeader: string; targetField: string | null; targetLabel: string }[];
  logLevels: Record<string, number>;
  outcomes: Record<string, number>;
  messageCodes: { code: string; level: string; count: number }[];
}
interface RowResult {
  id: number;
  rowNumber: number;
  outcome: 'INSERTED' | 'UPDATED' | 'UNCHANGED' | 'SKIPPED' | 'FAILED';
  eosRecordId: number | null;
  message: string | null;
  messages: { id: number; level: string; code: string; columnName: string | null; message: string }[];
}

function Detail({ id }: { id: number }) {
  const [outcome, setOutcome] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const b = useQuery({ queryKey: ['import', id], queryFn: () => api.get<BatchDetail>(`/imports/${id}`) });
  const rows = useQuery({ queryKey: ['import-results', id, outcome, page, pageSize], queryFn: () => api.get<{ total: number; items: RowResult[] }>(`/imports/${id}/rows${toQuery({ outcome, page, pageSize })}`) });
  if (b.error) return <ErrorState error={b.error} onRetry={() => b.refetch()} />;
  if (!b.data) return <p className="text-sm text-muted-foreground">Loading…</p>;
  const d = b.data;
  return (
    <>
      <Link to={`/import?category=${d.category}`} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" />
        Import history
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
                  header: 'Record',
                  cell: (r) =>
                    r.eosRecordId ? (
                      <Link to={`/records/${r.eosRecordId}`} className="underline underline-offset-2">
                        #{r.eosRecordId}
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
                { label: 'Category', value: d.category },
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

const CATEGORIES: Category[] = ['OS', 'DB', 'HW'];

/** Import history (all EOS categories or one) and the details of each import. New imports start from each EOS page. */
export function ImportPage() {
  const params = useParams();
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const sub = params['*'] ?? '';
  const id = Number(sub);
  if (sub && Number.isInteger(id) && id > 0) return <Detail id={id} />;
  const category = CATEGORIES.find((c) => c === sp.get('category')) ?? null;
  return (
    <>
      {category && (
        <Link to={CATEGORY_PATH[category]} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" />
          {CATEGORY_PAGE[category]}
        </Link>
      )}
      <PageHeader title="Import history" description="Every EOS import with its results. To import a file, use the Import button on the EOS page of that sheet." />
      <Tabs value={category ?? 'all'} onValueChange={(v) => navigate(v === 'all' ? '/import' : `/import?category=${v}`, { replace: true })}>
        <TabsList className="mb-4">
          <TabsTrigger value="all">All</TabsTrigger>
          {CATEGORIES.map((c) => (
            <TabsTrigger key={c} value={c}>
              {CATEGORY_PAGE[c]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <History key={category ?? 'all'} category={category} />
    </>
  );
}
