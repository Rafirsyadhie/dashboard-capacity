import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, FileSpreadsheet, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api, download, errorMessage } from '@/lib/api';
import { cn } from '@/lib/utils';

type Outcome = 'NEW' | 'UPDATE' | 'UNCHANGED' | 'SKIPPED' | 'FAILED' | 'DUPLICATE';

interface Preview {
  token: string;
  fileName: string;
  sheetName: string;
  sheets: string[];
  headerRow: number;
  columns: { columnIndex: number; letter: string; header: string; key: string | null; label: string | null }[];
  summary: Record<Outcome, number> & { rows: number; warnings: number };
  rows: { rowNumber: number; outcome: Outcome; label: string; existingId: number | null; changes: { field: string; oldValue: string | null; newValue: string | null }[]; messages: { level: 'error' | 'warning'; text: string }[] }[];
  rowsShown: number;
}

const OUTCOME: Record<Outcome, { label: string; className: string }> = {
  NEW: { label: 'New', className: 'bg-sev-low-soft text-sev-low' },
  UPDATE: { label: 'Update', className: 'bg-primary/10 text-primary' },
  UNCHANGED: { label: 'Unchanged', className: 'bg-muted text-muted-foreground' },
  SKIPPED: { label: 'Skipped', className: 'bg-muted text-muted-foreground' },
  FAILED: { label: 'Not imported', className: 'bg-sev-critical-soft text-sev-critical' },
  DUPLICATE: { label: 'Duplicate', className: 'bg-sev-medium-soft text-sev-medium' },
};
export interface SheetImportConfig {
  /** API base, e.g. "/inventory"; uses <base>/import/preview, <base>/import/commit and <base>/template. */
  apiBase: string;
  /** Query keys starting with this prefix are refreshed after an import. */
  queryPrefix: string;
  title: string;
  /** "inventory" / "patching": used in messages. */
  what: string;
  templateFile: string;
  intro: string;
  templateTitle: string;
  templateText: string;
  fileHint: string;
  /** Singular / plural noun of one row, e.g. server / servers. */
  noun: { one: string; many: string };
  matchHint: string;
  /** Column header per stored field key (for the change list). */
  headerOf: Record<string, string>;
}

export function SheetImportDialog({ open, onOpenChange, config }: { open: boolean; onOpenChange: (open: boolean) => void; config: SheetImportConfig }) {
  const HEADER_OF = config.headerOf;
  const formId = `${config.what}-import`;
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [sheetName, setSheetName] = useState('');
  const [mode, setMode] = useState<'UPSERT' | 'INSERT_ONLY'>('UPSERT');
  const [preview, setPreview] = useState<Preview | null>(null);

  const check = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append('file', file!);
      form.append('mode', mode);
      if (sheetName) form.append('sheetName', sheetName);
      return api.post<Preview>(`${config.apiBase}/import/preview`, form);
    },
    onSuccess: setPreview,
    onError: (err) => toast.error(errorMessage(err)),
  });

  const commit = useMutation({
    mutationFn: () => api.post<{ created: number; updated: number }>(`${config.apiBase}/import/commit`, { token: preview!.token }),
    onSuccess: async (r) => {
      await qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith(config.queryPrefix) });
      toast.success(`${config.what[0].toUpperCase()}${config.what.slice(1)} imported: ${r.created} new, ${r.updated} updated`);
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
      await download(`${config.apiBase}/template`, config.templateFile);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const s = preview?.summary;
  const writes = s ? s.NEW + s.UPDATE : 0;
  const unrecognised = preview?.columns.filter((c) => !c.key && c.header) ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>{config.title}</DialogTitle>
          <DialogDescription>
            {preview ? `${preview.fileName} · sheet "${preview.sheetName}" · header in row ${preview.headerRow}. Nothing is saved until you import.` : config.intro}
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <form id={formId} onSubmit={submit} className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin">
            <div className="flex flex-col gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:flex-row sm:items-center">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                <FileSpreadsheet className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{config.templateTitle}</div>
                <p className="text-xs text-muted-foreground">{config.templateText}</p>
              </div>
              <Button type="button" size="sm" variant="outline" onClick={template} className="shrink-0 border-primary/30 bg-card text-primary hover:bg-primary/10 hover:text-primary">
                <Download />
                Download
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-file`} required>
                Excel (.xlsx) or CSV file
              </Label>
              <Input id={`${formId}-file`} type="file" accept=".xlsx,.xlsm,.csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              <p className="text-xs text-muted-foreground">{config.fileHint}</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-sheet`}>Sheet name</Label>
              <Input id={`${formId}-sheet`} value={sheetName} onChange={(e) => setSheetName(e.target.value)} placeholder="Found automatically" className="sm:max-w-xs" />
            </div>
            <fieldset className="space-y-2">
              <legend className="mb-1 text-sm font-medium">Existing {config.noun.many}</legend>
              {(
                [
                  ['UPSERT', `Add new ${config.noun.many} and update existing ones`, config.matchHint],
                  ['INSERT_ONLY', `Add new ${config.noun.many} only`, `${config.noun.many[0].toUpperCase()}${config.noun.many.slice(1)} that already exist are left as they are.`],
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
          </form>
        ) : (
          <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 scrollbar-thin">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {(['NEW', 'UPDATE', 'UNCHANGED', 'SKIPPED', 'DUPLICATE', 'FAILED'] as Outcome[]).map((o) => (
                <div key={o} className="rounded-md border px-3 py-2">
                  <div className="text-xs text-muted-foreground">{OUTCOME[o].label}</div>
                  <div className="num text-lg font-semibold">{s![o].toLocaleString('en-US')}</div>
                </div>
              ))}
            </div>

            <section>
              <h3 className="mb-2 text-sm font-medium">Columns</h3>
              <div className="flex flex-wrap gap-1.5">
                {preview.columns.filter((c) => c.header).map((c) => (
                  <span
                    key={c.columnIndex}
                    title={c.key ? `Column ${c.letter} → ${c.label}` : `Column ${c.letter} is not one of the ${config.what} columns; its values are kept as original cells`}
                    className={cn('rounded-sm px-1.5 py-0.5 text-xs', c.key ? 'bg-sev-low-soft text-sev-low' : 'bg-muted text-muted-foreground line-through decoration-muted-foreground/50')}
                  >
                    <span className="num opacity-70">{c.letter}</span> {c.header}
                  </span>
                ))}
              </div>
              {unrecognised.length > 0 && <p className="mt-1.5 text-xs text-muted-foreground">Crossed-out headers are not {config.what} columns; their cells are still kept with each row.</p>}
              {preview.sheets.length > 1 && <p className="mt-1.5 text-xs text-muted-foreground">Sheets in the file: {preview.sheets.join(', ')}. To use another sheet, go back and enter its name.</p>}
            </section>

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
                        <th className="w-48 px-3 py-2 font-medium">{config.noun.one[0].toUpperCase()}{config.noun.one.slice(1)}</th>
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
              <Button type="button" onClick={() => commit.mutate()} disabled={commit.isPending || writes === 0}>
                {commit.isPending && <Loader2 className="animate-spin" />}
                {writes === 0 ? 'Nothing to import' : `Import ${(s!.NEW + s!.UPDATE).toLocaleString('en-US')} row(s)`}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" form={formId} disabled={!file || check.isPending}>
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
