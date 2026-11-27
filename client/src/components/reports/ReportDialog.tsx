import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, FileText, Loader2, Sheet } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { formatDateTime } from '@/lib/format';

const FORMATS = [
  { key: 'xlsx', label: 'Excel', icon: FileSpreadsheet, hint: 'Summary sheet + full detail' },
  { key: 'pdf', label: 'PDF', icon: FileText, hint: 'Layout with charts, for sharing' },
  { key: 'csv', label: 'CSV', icon: Sheet, hint: 'Detail rows only' },
] as const;

interface HistoryItem {
  id: number;
  format: string;
  filters: string | null;
  rowCount: number;
  generatedBy: string;
  generatedAt: string;
}

interface Props {
  title: string;
  /** Report endpoint under /api, e.g. "/reports/os" or "/reports/patching". */
  path: string;
  /** Query of /reports/history that lists this report's earlier runs. */
  historyQuery: Record<string, string>;
  /** "record" or "finding": what the report lists. */
  noun: string;
  /** The filters applied on the page; the report covers exactly those rows. */
  params: Record<string, unknown>;
  activeFilters: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A page's report (EOS pages, Patching), generated with the page's current filters. */
export function ReportDialog({ title, path, historyQuery, noun, params, activeFilters, open, onOpenChange }: Props) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const history = useQuery({
    queryKey: ['report-history', historyQuery, page, pageSize],
    queryFn: () => api.get<{ total: number; items: HistoryItem[] }>(`/reports/history${toQuery({ ...historyQuery, page, pageSize })}`),
  });

  async function generate(format: string) {
    setBusy(format);
    try {
      const file = path.split('/').pop() ?? 'report';
      await download(`${path}${toQuery({ ...params, format })}`, `${file}.${format}`);
      toast.success(`${title} downloaded`);
      await qc.invalidateQueries({ queryKey: ['report-history'] });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Includes the generation date, the applied filters, summary statistics and every matching {noun}.{' '}
            {activeFilters > 0 ? `Uses the ${activeFilters} filter${activeFilters === 1 ? '' : 's'} applied on this page.` : `No filters are applied on this page, so every ${noun} is included.`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">Download as</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {FORMATS.map((f) => (
                <Button key={f.key} variant="outline" className="h-auto justify-start py-2.5" disabled={!!busy} onClick={() => generate(f.key)}>
                  {busy === f.key ? <Loader2 className="animate-spin" /> : <f.icon />}
                  <span className="text-left">
                    <span className="block">{f.label}</span>
                    <span className="block text-[11px] font-normal text-muted-foreground">{f.hint}</span>
                  </span>
                </Button>
              ))}
            </div>
          </div>
          <section>
            <h3 className="mb-2 text-xs font-medium text-muted-foreground">Report history</h3>
            <div className="rounded-lg border">
              <DataTable
                minWidth={560}
                columns={[
                  { key: 'when', header: 'Generated', cell: (h) => <span className="num whitespace-nowrap">{formatDateTime(h.generatedAt)}</span> },
                  { key: 'format', header: 'Format', cell: (h) => h.format },
                  { key: 'rows', header: 'Rows', cell: (h) => <span className="num">{h.rowCount.toLocaleString('en-US')}</span> },
                  { key: 'by', header: 'By', cell: (h) => h.generatedBy },
                  { key: 'filters', header: 'Filters', cell: (h) => <div className="max-w-56 truncate text-xs text-muted-foreground" title={h.filters ?? ''}>{h.filters}</div> },
                ]}
                rows={history.data?.items}
                rowKey={(h) => h.id}
                loading={history.isLoading}
                error={history.error}
              />
              {history.data && history.data.total > 0 && <Pagination page={page} pageSize={pageSize} total={history.data.total} onPage={setPage} onPageSize={setPageSize} noun="reports" />}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
