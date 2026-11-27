import { ReportDialog } from '@/components/reports/ReportDialog';
import { CATEGORY_PAGE, type Category } from '@/lib/format';

const REPORT_KEY: Record<Category, string> = { OS: 'os', DB: 'db', HW: 'hw' };

/** The report of one EOS category, generated from that category's page with its current filters. */
export function EosReportDialog({ category, ...rest }: { category: Category; params: Record<string, unknown>; activeFilters: number; open: boolean; onOpenChange: (open: boolean) => void }) {
  return <ReportDialog title={`${CATEGORY_PAGE[category]} Report`} path={`/reports/${REPORT_KEY[category]}`} historyQuery={{ category }} noun="record" {...rest} />;
}
