import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { IMPORT_KIND } from '@/lib/imports';
import { ImportWizard } from './ImportWizard';

/** The import wizard for an EOS sheet, Patching or Inventory, opened from that page's Import button. */
export function ImportDialog({ kind, open, onOpenChange }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-5xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{IMPORT_KIND[kind].dialogTitle}</DialogTitle>
          <DialogDescription>Every row is checked, and nothing is saved until you confirm.</DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          <ImportWizard kind={kind} onClose={() => onOpenChange(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
