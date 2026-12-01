import { ChevronDown, FileDown, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { download, errorMessage } from '@/lib/api';

/**
 * "Download report" on the detail page of an EOS record or a patching finding (2026-12-01):
 * everything the page shows except Source and provenance, as PDF or Excel.
 */
export function DetailReportButton({ path, noun }: { path: string; noun: 'record' | 'finding' }) {
  const [busy, setBusy] = useState(false);
  async function run(format: 'pdf' | 'xlsx') {
    setBusy(true);
    try {
      await download(`${path}?format=${format}`, `${noun}-report.${format}`);
      toast.success('Report downloaded');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <FileDown />}
          Download report
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Everything on this page except Source</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => run('pdf')}>
          <FileText />
          PDF (.pdf)
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run('xlsx')}>
          <FileSpreadsheet />
          Excel workbook (.xlsx)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
