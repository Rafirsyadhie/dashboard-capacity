import { ChevronDown, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { download, errorMessage, toQuery } from '@/lib/api';

/** Exports exactly the rows matching the current filters. */
export function ExportButton({ path, params, label }: { path: string; params: Record<string, string | string[]>; label: string }) {
  const [busy, setBusy] = useState(false);
  async function run(format: 'xlsx' | 'csv') {
    setBusy(true);
    try {
      await download(`${path}${toQuery({ ...params, format })}`, `${label}.${format}`);
      toast.success('Export downloaded');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-8 bg-card" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Download />}
          Export
          <ChevronDown className="size-3.5 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Export filtered results</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => run('xlsx')}>Excel workbook (.xlsx)</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run('csv')}>CSV file (.csv)</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
