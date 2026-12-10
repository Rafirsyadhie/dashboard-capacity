import { SheetImportDialog } from '@/components/import/SheetImportDialog';
import { PATCHING_HEADER } from '@/lib/patching';

const CONFIG = {
  apiBase: '/patching',
  queryPrefix: 'patching',
  title: 'Import patching',
  what: 'patching',
  templateFile: 'Patching-template.xlsx',
  intro: 'Upload the patching sheet. Every row is checked first; you see the result before anything is saved.',
  templateTitle: 'Patching template',
  templateText: 'An Excel file with the patching columns A–O (IP Address … Validasi Tim VA), ready to fill in.',
  fileHint: 'Columns are recognised by their headers (ip, appname, pluginName, … Validasi Tim VA), in any order. Other columns are kept as original values only.',
  noun: { one: 'finding', many: 'findings' },
  matchHint: 'A finding is matched by IP Address + Plugin Name.',
  headerOf: PATCHING_HEADER,
};

export function PatchingImportDialog({ open, onOpenChange }) {
  return <SheetImportDialog open={open} onOpenChange={onOpenChange} config={CONFIG} />;
}
