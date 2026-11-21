import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, download, errorMessage } from '@/lib/api';
import { INVENTORY_FIELDS } from '@/lib/inventory';
import { cn } from '@/lib/utils';

type Outcome = 'NEW' | 'UPDATE' | 'UNCHANGED' | 'SKIPPED' | 'FAILED' | 'DUPLICATE';

interface Preview {
  token: string;
  fileName: string;
  sheetName: string;
  sheets: string[];
  headerRow: number;
  columns: { columnIndex: number; letter: string; header: string; key: string | null; label: string | null }[];
  summary: Record<Outcome, number> & { rows: number; remove: number; warnings: number };
  rows: { rowNumber: number; outcome: Outcome; label: string; existingId: number | null; changes: { field: string; oldValue: string | null; newValue: string | null }[]; messages: { level: 'error' | 'warning'; text: string }[] }[];
  rowsShown: number;
  missing: { id: number; label: string; ipAddress: string | null }[];
}

const OUTCOME: Record<Outcome, { label: string; className: string }> = {
  NEW: { label: 'New', className: 'bg-sev-low-soft text-sev-low' },
  UPDATE: { label: 'Update', className: 'bg-primary/10 text-primary' },
  UNCHANGED: { label: 'Unchanged', className: 'bg-muted text-muted-foreground' },
  SKIPPED: { label: 'Skipped', className: 'bg-muted text-muted-foreground' },
  FAILED: { label: 'Not imported', className: 'bg-sev-critical-soft text-sev-critical' },
  DUPLICATE: { label: 'Duplicate', className: 'bg-sev-medium-soft text-sev-medium' },
};
const HEADER_OF = Object.fromEntries(INVENTORY_FIELDS.map((f) => [f.key, f.header])) as Record<string, string>;

export function InventoryImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [sheetName, setSheetName] = useState('');
  const [mode, setMode] = useState<'UPSERT' | 'INSERT_ONLY'>('UPSERT');
  const [blankCellsClear, setBlankCellsClear] = useState(false);
  const [removeMissing, setRemoveMissing] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);

  const check = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append('file', file!);
      form.append('mode', mode);
      form.append('blankCellsClear', String(blankCellsClear));
      form.append('removeMissing', String(removeMissing));
      if (sheetName) form.append('sheetName', sheetName);
      return api.post<Preview>('/inventory/import/preview', form);
    },
    onSuccess: setPreview,
    onError: (err) => toast.error(errorMessage(err)),
  });

  const commit = useMutation({
    mutationFn: () => api.post<{ created: number; updated: number; removed: number }>('/inventory/import/commit', { token: preview!.token }),
    onSuccess: async (r) => {
      await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('inventory') });
      toast.success(`Inventory imported: ${r.created} new, ${r.updated} updated${r.removed ? `, ${r.removed} removed` : ''}`);
      onOpenChange(false);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (file) check.mutate();
  }

  async function template() {
    try {
      await download('/inventory/template', 'Inventory-template.xlsx');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const s = preview?.summary;
  const writes = s ? s.NEW + s.UPDATE + s.remove : 0;
  const unrecognised = preview?.columns.filter((c) => !c.key && c.header) ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Import inventory</DialogTitle>
          <DialogDescription>
            {preview ? `${preview.fileName} · sheet "${preview.sheetName}" · header in row ${preview.headerRow}. Nothing is saved until you import.` : 'Upload the inventory sheet. Every row is checked first; you see the result before anything is saved.'}
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <form id="inventory-import" onSubmit={submit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin">
            <div className="space-y-1.5">
              <Label htmlFor="inv-file">Excel (.xlsx) or CSV file</Label>
              <Input id="inv-file" type="file" accept=".xlsx,.xlsm,.csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <p className="text-xs text-muted-foreground">
                Columns are recognised by their headers (IP_Address, Hostname, … Database Type, Version), in any order.{' '}
                <button type="button" onClick={template} className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">
                  <Download className="size-3" />
                  Download the template
                </button>
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-sheet">Sheet name (optional)</Label>
              <Input id="inv-sheet" value={sheetName} onChange={(e) => setSheetName(e.target.value)} placeholder="Found automatically" className="sm:max-w-xs" />
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">Existing servers</legend>
              {(
                [
                  ['UPSERT', 'Add new servers and update existing ones', 'A server is matched by IP_Address + Hostname + Database Type.'],
                  ['INSERT_ONLY', 'Add new servers only', 'Servers that already exist are left as they are.'],
                ] as const
              ).map(([value, label, hint]) => (
                <label key={value} className="flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-sm has-[:checked]:border-primary">
                  <input type="radio" name="mode" value={value} checked={mode === value} onChange={() => setMode(value)} className="mt-0.5 accent-[var(--primary)]" />
                  <span>
                    <span className="font-medium">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="space-y-3">
              <label className="flex items-start gap-2.5 text-sm">
                <Checkbox checked={blankCellsClear} onCheckedChange={(v) => setBlankCellsClear(v === true)} className="mt-0.5" />
                <span>
                  Blank cells clear existing values
                  <span className="block text-xs text-muted-foreground">Off: a blank cell keeps what is already stored.</span>
                </span>
              </label>
              <label className="flex items-start gap-2.5 text-sm">
                <Checkbox checked={removeMissing} onCheckedChange={(v) => setRemoveMissing(v === true)} className="mt-0.5" />
                <span>
                  Remove servers that are not in this file
                  <span className="block text-xs text-muted-foreground">Use when the file is the complete inventory. The preview lists what would be removed.</span>
                </span>
              </label>
            </div>
          </form>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
              {(['NEW', 'UPDATE', 'UNCHANGED', 'SKIPPED', 'DUPLICATE', 'FAILED'] as Outcome[]).map((o) => (
                <div key={o} className="rounded-md border px-3 py-2">
                  <div className="text-xs text-muted-foreground">{OUTCOME[o].label}</div>
                  <div className="num text-lg font-semibold">{s![o].toLocaleString('en-US')}</div>
                </div>
              ))}
              <div className={cn('rounded-md border px-3 py-2', s!.remove > 0 && 'border-sev-critical/40 bg-sev-critical-soft')}>
                <div className="text-xs text-muted-foreground">Remove</div>
                <div className="num text-lg font-semibold">{s!.remove.toLocaleString('en-US')}</div>
              </div>
            </div>

            <section>
              <h3 className="mb-2 text-sm font-medium">Columns</h3>
              <div className="flex flex-wrap gap-1.5">
                {preview.columns.filter((c) => c.header).map((c) => (
                  <span
                    key={c.columnIndex}
                    title={c.key ? `Column ${c.letter} → ${c.label}` : `Column ${c.letter} is not an inventory column; its values are kept as original cells`}
                    className={cn('rounded-sm px-1.5 py-0.5 text-xs', c.key ? 'bg-sev-low-soft text-sev-low' : 'bg-muted text-muted-foreground line-through decoration-muted-foreground/50')}
                  >
                    <span className="num opacity-70">{c.letter}</span> {c.header}
                  </span>
                ))}
              </div>
              {unrecognised.length > 0 && <p className="mt-1.5 text-xs text-muted-foreground">Crossed-out headers are not inventory columns; their cells are still kept with each row.</p>}
              {preview.sheets.length > 1 && <p className="mt-1.5 text-xs text-muted-foreground">Sheets in the file: {preview.sheets.join(', ')}. To use another sheet, go back and enter its name.</p>}
            </section>

            {preview.missing.length > 0 && (
              <section className="rounded-md border border-sev-critical/40 bg-sev-critical-soft/50 p-3">
                <h3 className="flex items-center gap-1.5 text-sm font-medium text-sev-critical">
                  <AlertTriangle className="size-4" />
                  {s!.remove.toLocaleString('en-US')} server(s) are not in the file and will be removed
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{preview.missing.slice(0, 30).map((m) => m.label).join(', ')}{s!.remove > 30 ? ', …' : ''}</p>
              </section>
            )}

            <section>
              <h3 className="mb-2 text-sm font-medium">
                Rows with changes or messages
                {preview.rowsShown < s!.rows - s!.UNCHANGED && <span className="font-normal text-muted-foreground"> (first {preview.rowsShown})</span>}
              </h3>
              {preview.rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Every row is already up to date.</p>
              ) : (
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full min-w-[640px] text-sm">
                    <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="w-14 px-3 py-2 font-medium">Row</th>
                        <th className="w-28 px-3 py-2 font-medium">Result</th>
                        <th className="w-48 px-3 py-2 font-medium">Server</th>
                        <th className="px-3 py-2 font-medium">Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.rows.map((r) => (
                        <tr key={r.rowNumber} className="border-t align-top">
                          <td className="num px-3 py-2 text-muted-foreground">{r.rowNumber}</td>
                          <td className="px-3 py-2">
                            <span className={cn('rounded-sm px-1.5 py-0.5 text-xs font-medium whitespace-nowrap', OUTCOME[r.outcome].className)}>{OUTCOME[r.outcome].label}</span>
                          </td>
                          <td className="max-w-48 truncate px-3 py-2" title={r.label}>{r.label}</td>
                          <td className="space-y-0.5 px-3 py-2 text-xs">
                            {r.messages.map((m, i) => (
                              <p key={i} className={m.level === 'error' ? 'text-sev-critical' : 'text-sev-medium'}>{m.text}</p>
                            ))}
                            {r.changes.map((c) => (
                              <p key={c.field} className="text-muted-foreground">
                                <span className="text-foreground">{HEADER_OF[c.field] ?? c.field}</span>: {c.oldValue ?? '(blank)'} → {c.newValue ?? '(blank)'}
                              </p>
                            ))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        <DialogFooter className="border-t px-6 py-3">
          {preview ? (
            <>
              <Button variant="outline" type="button" onClick={() => setPreview(null)} disabled={commit.isPending}>
                <ArrowLeft />
                Back
              </Button>
              <Button type="button" onClick={() => commit.mutate()} disabled={commit.isPending || writes === 0} variant={s!.remove > 0 ? 'destructive' : 'default'}>
                {commit.isPending && <Loader2 className="animate-spin" />}
                {writes === 0 ? 'Nothing to import' : `Import ${(s!.NEW + s!.UPDATE).toLocaleString('en-US')} row(s)${s!.remove ? ` and remove ${s!.remove}` : ''}`}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" form="inventory-import" disabled={!file || check.isPending}>
                {check.isPending ? <Loader2 className="animate-spin" /> : <FileSpreadsheet />}
                Check file
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
