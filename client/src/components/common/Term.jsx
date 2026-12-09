import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

/** Plain-language explanations for workbook and lifecycle terminology. */
export const GLOSSARY = {
  EOS: 'End of Support: the date after which the vendor stops standard support (patches, fixes, assistance).',
  EOES: 'End of Extended Support: the last date of paid or extended vendor support.',
  ESU: 'Extended Security Updates: a paid vendor programme that keeps security patches coming after EOS.',
  'Tindak Lanjut': 'Follow-up decision recorded in the workbook: Upgrade, Terminate or Manage (extend / exception).',
  Timeline: 'Target completion date of the follow-up (the Timeline column of the workbook).',
  'Target completion date': 'Date by which the follow-up should be finished, recorded in the Timeline column of the workbook.',
  'Kategori Nota Tahun': 'Category based on the EOS year, as written in the workbook (e.g. "Mendekati", "EOES").',
  'Tahun EOS': 'EOS year label from the workbook, e.g. "3. EOES 2027". Kept exactly as written.',
  'Q EOES': 'Quarter of EOS OS Date, e.g. "27-Q1". Computed by the app, as the workbook formula does.',
  'Q Penyelesaian': 'Quarter of the target completion date, e.g. "26-Q4". Computed by the app, as the workbook formula does.',
  'Escalation Trigger': 'Reason or stage that triggers escalation of this follow-up (e.g. "Project Dependency").',
  'Waktu Pelaporan Tindak Lanjut': 'Reporting period in which the follow-up is reported (e.g. "Laporan Awal tahun 2026").',
  'Summary Status': 'Original status text from the workbook. It is mapped to a standard status in Settings.',
  'Normalized IP': 'IP address cleaned into dotted form. The original value is kept because Excel converted some IPs into numbers.',
  Priority: 'Rule-based priority from the recommendation engine. Administrators and Capacity Management see every rule that contributed on the record.',
  Phase: 'Time window until EOS, using the thresholds configured in Settings.',
  'Requires attention': 'Open follow-up without a clear plan: no decision, no target completion date, or an unmapped status.',
  Overdue: 'EOS: the target completion date is overdue and the follow-up is not completed. Derived from the date — never stored.',
  'Target date missed': 'Patching: the target completion date is overdue and Status is not Done. Derived from the date — never stored.',
  'SLA overdue': 'The SLA due date (First Seen + SLA CISO days) is overdue and the finding is not Done.',
  'Start overdue': 'The start date suggested by the app is overdue, but the work has not started yet.',
};

export function Term({ term, children }) {
  const text = GLOSSARY[term];
  if (!text) return <>{children ?? term}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} className="cursor-help underline decoration-dotted decoration-muted-foreground/60 underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring/50 rounded-sm">
          {children ?? term}
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-72 text-xs leading-snug">{text}</TooltipContent>
    </Tooltip>
  );
}
