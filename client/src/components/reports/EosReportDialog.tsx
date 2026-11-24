import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, FileText, Loader2, Sheet } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { CATEGORY_PAGE, formatDateTime, type Category } from '@/lib/format';
import { cn } from '@/lib/utils';

const REPORT_KEY: Record<Category, string> = { OS: 'os', DB: 'db', HW: 'hw' };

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
  category: Category;
  /** The filters applied on the EOS page; the report covers exactly those records. */
  params: Record<string, unknown>;
  activeFilters: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The report of one EOS category, generated from that category's page with its current filters. */
export function EosReportDialog({ category, params, activeFilters, open, onOpenChange }: Props) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const title = `${CATEGORY_PAGE[category]} Report`;
  const history = useQuery({
    queryKey: ['report-history', category, page, pageSize],
    queryFn: () => api.get<{ total: number; items: HistoryItem[] }>(`/reports/history${toQuery({ category, page, pageSize })}`),
  });

  async function generate(format: string) {
    setBusy(format);
    try {
      const key = REPORT_KEY[category];
      await download(`/reports/${key}${toQuery({ ...params, format })}`, `${key}.${format}`);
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
            Includes the generation date, the applied filters, summary statistics and every matching record.{' '}
            {activeFilters > 0 ? `Uses the ${activeFilters} filter${activeFilters === 1 ? '' : 's'} applied on this page.` : 'No filters are applied on this page, so every record is included.'}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin">
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">Download as</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {FORMATS.map((f) => (
                <Button key={f.key} variant={f.key === 'xlsx' ? 'default' : 'outline'} className="h-auto justify-start py-2.5" disabled={!!busy} onClick={() => generate(f.key)}>
                  {busy === f.key ? <Loader2 className="animate-spin" /> : <f.icon />}
                  <span className="text-left">
                    <span className="block">{f.label}</span>
                    <span className={cn('block text-[11px] font-normal', f.key === 'xlsx' ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{f.hint}</span>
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
