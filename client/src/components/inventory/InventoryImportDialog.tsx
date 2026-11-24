import { SheetImportDialog, type SheetImportConfig } from '@/components/import/SheetImportDialog';
import { INVENTORY_FIELDS } from '@/lib/inventory';

const CONFIG: SheetImportConfig = {
  apiBase: '/inventory',
  queryPrefix: 'inventory',
  title: 'Import inventory',
  what: 'inventory',
  templateFile: 'Inventory-template.xlsx',
  intro: 'Upload the inventory sheet. Every row is checked first; you see the result before anything is saved.',
  templateTitle: 'Inventory template',
  templateText: 'An Excel file with every inventory column header, ready to fill in.',
  fileHint: 'Columns are recognised by their headers (Fullname, IP_Address, … Database Type, Version), in any order. A sheet whose Hostname column holds the full name is read as Fullname.',
  noun: { one: 'server', many: 'servers' },
  matchHint: 'A server is matched by Fullname + IP_Address + Database Type.',
  headerOf: Object.fromEntries(INVENTORY_FIELDS.map((f) => [f.key, f.header])),
};

export function InventoryImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return <SheetImportDialog open={open} onOpenChange={onOpenChange} config={CONFIG} />;
}
