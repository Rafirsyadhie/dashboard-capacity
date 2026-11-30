import { SheetImportDialog, type SheetImportConfig } from '@/components/import/SheetImportDialog';
import { PATCHING_HEADER } from '@/lib/patching';

const CONFIG: SheetImportConfig = {
  apiBase: '/patching',
  queryPrefix: 'patching',
  title: 'Import patching',
  what: 'patching',
  templateFile: 'Patching-template.xlsx',
  intro: 'Upload the patching sheet. Every row is checked first; you see the result before anything is saved.',
  templateTitle: 'Patching template',
  templateText: 'An Excel file with every patching column header (IP Address … Note), ready to fill in.',
  fileHint: 'Columns are recognised by their headers (IP Address, App Name, Plugin Name, Solution, First Seen, … Note), in any order; the sheet\'s own headers (ip, appname, pluginName, sla_ciso, …) are read too. Dept is read as Department; Column2 and Column3 are not imported (their cells are kept as original values).',
  noun: { one: 'finding', many: 'findings' },
  matchHint: 'A finding is matched by IP Address + Plugin Name.',
  headerOf: PATCHING_HEADER,
};

export function PatchingImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <SheetImportDialog open={open} onOpenChange={onOpenChange} config={CONFIG} />;
}
