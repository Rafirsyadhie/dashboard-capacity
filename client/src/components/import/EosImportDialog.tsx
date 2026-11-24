import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CATEGORY_PAGE, type Category } from '@/lib/format';
import { ImportWizard } from './ImportWizard';

/** The EOS import wizard for one category, opened from that category's monitoring page. */
export function EosImportDialog({ category, open, onOpenChange }: { category: Category; open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-5xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Import {CATEGORY_PAGE[category]}</DialogTitle>
          <DialogDescription>Every column is kept, every row is checked, and nothing is saved until you confirm.</DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          <ImportWizard category={category} onClose={() => onOpenChange(false)} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
