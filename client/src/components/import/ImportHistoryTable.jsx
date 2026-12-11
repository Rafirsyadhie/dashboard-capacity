import { useQuery } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/states';
import { api, toQuery } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { IMPORT_KIND } from '@/lib/imports';
import { cn } from '@/lib/utils';

const STATUS_STYLE = {
  UPLOADED: 'bg-st-notstarted-soft text-st-notstarted',
  PREVIEWED: 'bg-st-pending-soft text-st-pending',
  COMMITTED: 'bg-st-completed-soft text-st-completed',
  CANCELLED: 'bg-st-hold-soft text-st-hold',
  FAILED: 'bg-st-overdue-soft text-st-overdue',
};
const STATUS_TEXT = { UPLOADED: 'Uploaded', PREVIEWED: 'Validated, not imported', COMMITTED: 'Imported', CANCELLED: 'Cancelled', FAILED: 'Failed (rolled back)' };

export function BatchStatus({ s }) {
  return <span className={cn('rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', STATUS_STYLE[s])}>{STATUS_TEXT[s]}</span>;
}

/**
 * The imports of one kind (or all kinds), newest first; a row opens the import's details.
 * `back` is where the details page links back to (Import history, or Import CMDB since 2026-12-11).
 */
export function ImportHistoryTable({ category, back, empty }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const q = useQuery({
    queryKey: ['imports', category, page, pageSize],
    queryFn: () => api.get(`/imports${toQuery({ category: category ?? undefined, page, pageSize })}`),
  });
  return (
    <div className="rounded-lg border bg-card">
      <DataTable
        minWidth={900}
        columns={[
          { key: 'date', header: 'Uploaded', cell: (b) => <span className="num whitespace-nowrap">{formatDateTime(b.createdAt)}</span> },
          { key: 'file', header: 'File', cell: (b) => <div className="max-w-64"><div className="truncate font-medium">{b.fileName}</div><div className="truncate text-xs text-muted-foreground">{IMPORT_KIND[b.category]?.label ?? b.category}{b.sheetName ? ` · ${b.sheetName}` : ''}</div></div> },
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
        onRowClick={(b) => navigate(`/import/${b.id}`, back ? { state: { back } } : undefined)}
        empty={empty ?? <EmptyState icon={FileUp} title="No imports yet" description="Imports appear here with their results once a file is uploaded with the Import button of its page." />}
      />
      {q.data && q.data.total > 0 && <Pagination page={page} pageSize={pageSize} total={q.data.total} onPage={setPage} onPageSize={setPageSize} noun="imports" />}
    </div>
  );
}
