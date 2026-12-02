import { ReportDialog } from '@/components/reports/ReportDialog';
import { CATEGORY_PAGE } from '@/lib/format';

const REPORT_KEY = { OS: 'os', DB: 'db', HW: 'hw' };

/** The report of one EOS category, generated from that category's page with its current filters. */
export function EosReportDialog({ category, ...rest }) {
  return <ReportDialog title={`${CATEGORY_PAGE[category]} Report`} path={`/reports/${REPORT_KEY[category]}`} historyQuery={{ category }} noun="record" {...rest} />;
}
