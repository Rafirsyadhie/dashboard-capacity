import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, FileText, Loader2, Sheet } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, Pagination } from '@/components/common/DataTable';
import { FilterBar } from '@/components/common/FilterBar';
import { PageHeader, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { download, errorMessage, api, toQuery } from '@/lib/api';
import { useUrlFilters } from '@/lib/filters';
import { CATEGORY_LABEL, formatDateTime, type Category } from '@/lib/format';
import type { FilterOptions } from '@/lib/types';
import { cn } from '@/lib/utils';

interface ReportType {
  key: string;
  title: string;
  description: string;
  fixedCategory: Category | null;
}

const FORMATS = [
  { key: 'xlsx', label: 'Excel', icon: FileSpreadsheet, hint: 'Summary sheet + full detail' },
  { key: 'pdf', label: 'PDF', icon: FileText, hint: 'Layout with charts, for sharing' },
  { key: 'csv', label: 'CSV', icon: Sheet, hint: 'Detail rows only' },
] as const;

export function ReportsPage() {
  const qc = useQueryClient();
  const filters = useUrlFilters('reports');
  const [selected, setSelected] = useState('summary');
  const [busy, setBusy] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const types = useQuery({ queryKey: ['report-types'], queryFn: () => api.get<ReportType[]>('/reports/types'), staleTime: Infinity });
  const options = useQuery({ queryKey: ['filter-options', 'ALL'], queryFn: () => api.get<FilterOptions>('/records/filter-options'), staleTime: 60_000 });
  const history = useQuery({ queryKey: ['report-history', page, pageSize], queryFn: () => api.get<{ total: number; items: { id: number; title: string; format: string; filters: string | null; rowCount: number; generatedBy: string; generatedAt: string }[] }>(`/reports/history${toQuery({ page, pageSize })}`) });
  const report = types.data?.find((t) => t.key === selected);

  async function generate(format: string) {
    if (!report) return;
    setBusy(format);
    try {
      const params = { ...filters.apiParams, category: report.fixedCategory ? undefined : categories, format };
      await download(`/reports/${report.key}${toQuery(params)}`, `${report.key}.${format}`);
      toast.success(`${report.title} downloaded`);
      await qc.invalidateQueries({ queryKey: ['report-history'] });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader title="Reports" description="Generate EOS reports for monitoring and management reporting. Every report includes the generation date, applied filters, summary statistics and detailed records." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <Panel title="Report type" bodyClassName="p-2">
          <ul className="space-y-0.5" role="radiogroup" aria-label="Report type">
            {types.data?.map((t) => (
              <li key={t.key}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected === t.key}
                  onClick={() => setSelected(t.key)}
                  className={cn('w-full rounded-md px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50', selected === t.key ? 'bg-accent' : 'hover:bg-muted/60')}
                >
                  <div className={cn('text-sm', selected === t.key && 'font-medium text-accent-foreground')}>{t.title}</div>
                  <div className="text-xs text-muted-foreground">{t.description}</div>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="min-w-0 space-y-4">
          <Panel title={report?.title ?? 'Report'} description={report?.description}>
            <div className="space-y-4">
              {!report?.fixedCategory && (
                <div>
                  <div className="mb-1.5 text-xs font-medium text-muted-foreground">Infrastructure category</div>
                  <div className="flex flex-wrap gap-1.5">
                    {(['OS', 'DB', 'HW'] as Category[]).map((c) => {
                      const on = categories.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          aria-pressed={on}
                          onClick={() => setCategories(on ? categories.filter((x) => x !== c) : [...categories, c])}
                          className={cn('rounded-sm border px-2 py-0.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring/50', on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground')}
                        >
                          {CATEGORY_LABEL[c]}
                        </button>
                      );
                    })}
                    <span className="self-center text-xs text-muted-foreground">{categories.length ? '' : 'All categories'}</span>
                  </div>
                </div>
              )}
              <div>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">Filters</div>
                <FilterBar category={report?.fixedCategory ?? null} filters={filters} options={options.data} optionsLoading={options.isLoading} searchPlaceholder="Search name, IP, application" />
              </div>
              <div className="border-t pt-4">
                <div className="mb-2 text-xs font-medium text-muted-foreground">Download as</div>
                <div className="grid gap-2 sm:grid-cols-3">
                  {FORMATS.map((f) => (
                    <Button key={f.key} variant={f.key === 'xlsx' ? 'default' : 'outline'} className="h-auto justify-start py-2.5" disabled={!!busy || !report} onClick={() => generate(f.key)}>
                      {busy === f.key ? <Loader2 className="animate-spin" /> : <f.icon />}
                      <span className="text-left">
                        <span className="block">{f.label}</span>
                        <span className={cn('block text-[11px] font-normal', f.key === 'xlsx' ? 'text-primary-foreground/80' : 'text-muted-foreground')}>{f.hint}</span>
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </Panel>
          <Panel title="Report history" description="Who generated which report, with which filters." bodyClassName="p-0">
            <DataTable
              minWidth={760}
              columns={[
                { key: 'when', header: 'Generated', cell: (h) => <span className="num whitespace-nowrap">{formatDateTime(h.generatedAt)}</span> },
                { key: 'title', header: 'Report', cell: (h) => h.title },
                { key: 'format', header: 'Format', cell: (h) => h.format },
                { key: 'rows', header: 'Rows', cell: (h) => <span className="num">{h.rowCount.toLocaleString('en-US')}</span> },
                { key: 'by', header: 'By', cell: (h) => h.generatedBy },
                { key: 'filters', header: 'Filters', cell: (h) => <div className="max-w-80 truncate text-xs text-muted-foreground" title={h.filters ?? ''}>{h.filters}</div> },
              ]}
              rows={history.data?.items}
              rowKey={(h) => h.id}
              loading={history.isLoading}
              error={history.error}
            />
            {history.data && history.data.total > 0 && <Pagination page={page} pageSize={pageSize} total={history.data.total} onPage={setPage} onPageSize={setPageSize} noun="reports" />}
          </Panel>
        </div>
      </div>
    </>
  );
}
