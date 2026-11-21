import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, ChevronRight, Download, FileSpreadsheet, Loader2, Upload, XCircle } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { EmptyState, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { CATEGORY_LABEL, CATEGORY_PATH, type Category } from '@/lib/format';
import { cn } from '@/lib/utils';

interface UploadResult {
  batchId: number;
  fileName: string;
  previousImport: { id: number; committedAt: string } | null;
  sheets: { name: string; hidden: boolean; rowCount: number; columnCount: number; headerRow: number; headers: string[] }[];
}
interface AnalyzeResult {
  sheetName: string;
  headerRow: number;
  dataRows: number;
  columns: { columnIndex: number; letter: string; header: string; occurrence: number; targetField: string | null; matchedBy: string | null }[];
  samples: Record<string, string | null>[];
  fields: { key: string; label: string; sourceHeader: string; group: string; type: string }[];
}
interface Summary {
  totalRows: number;
  emptyRowsIgnored: number;
  new: number;
  update: number;
  unchanged: number;
  conflict: number;
  duplicateInFile: number;
  failed: number;
  rowsWithWarnings: number;
  errors: number;
  warnings: number;
}
interface Msg {
  level: 'ERROR' | 'WARNING' | 'INFO';
  code: string;
  column: string | null;
  message: string;
}
interface PreviewRow {
  rowNumber: number;
  status: 'NEW' | 'UPDATE' | 'UNCHANGED' | 'CONFLICT' | 'DUPLICATE_IN_FILE' | 'FAILED';
  label: string;
  planned: 'INSERT' | 'UPDATE' | 'UNCHANGED' | 'SKIP' | 'FAIL';
  messages: Msg[];
  matchedRecordIds: number[];
  diffs: { field: string; label: string; oldValue: string | null; newValue: string | null }[];
}
type Strategy = 'UPSERT' | 'INSERT_ONLY' | 'REVIEW';
type Decision = 'apply' | 'skip' | 'insert';

const STEPS = ['Upload file', 'Choose sheet', 'Map columns', 'Review', 'Done'];
const GROUP_LABEL: Record<string, string> = {
  identification: 'Identification',
  specification: 'Infrastructure',
  eos: 'EOS information',
  classification: 'EOS classification',
  os: 'OS columns',
  db: 'DB columns',
  mitigation: 'Mitigation & decision flags',
  monitoring: 'Monitoring & escalation',
};
const PRESERVE = '__preserve';
const STATUS_TEXT: Record<PreviewRow['status'], string> = {
  NEW: 'New record',
  UPDATE: 'Changes an existing record',
  UNCHANGED: 'Already up to date',
  CONFLICT: 'Matches several records',
  DUPLICATE_IN_FILE: 'Duplicate row in file',
  FAILED: 'Cannot be imported',
};
const STATUS_TONE: Record<PreviewRow['status'], string> = {
  NEW: 'bg-st-progress-soft text-st-progress',
  UPDATE: 'bg-st-pending-soft text-st-pending',
  UNCHANGED: 'bg-st-notstarted-soft text-st-notstarted',
  CONFLICT: 'bg-st-attention-soft text-st-attention',
  DUPLICATE_IN_FILE: 'bg-st-hold-soft text-st-hold',
  FAILED: 'bg-st-overdue-soft text-st-overdue',
};

function Stepper({ step }: { step: number }) {
  return (
    <ol className="mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" aria-label="Import steps">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2" aria-current={i === step ? 'step' : undefined}>
          <span
            className={cn(
              'num flex size-6 items-center justify-center rounded-full border text-xs font-medium',
              i < step ? 'border-primary bg-primary text-primary-foreground' : i === step ? 'border-primary text-primary' : 'text-muted-foreground',
            )}
          >
            {i + 1}
          </span>
          <span className={cn(i === step ? 'font-medium text-foreground' : 'text-muted-foreground')}>{s}</span>
          {i < STEPS.length - 1 && <ChevronRight className="size-4 text-muted-foreground/50" />}
        </li>
      ))}
    </ol>
  );
}

function MessageLine({ m }: { m: Msg }) {
  const Icon = m.level === 'ERROR' ? XCircle : m.level === 'WARNING' ? AlertTriangle : CheckCircle2;
  return (
    <li className="flex gap-1.5 text-xs">
      <Icon className={cn('mt-px size-3.5 shrink-0', m.level === 'ERROR' ? 'text-sev-critical' : m.level === 'WARNING' ? 'text-sev-medium' : 'text-muted-foreground')} />
      <span>
        <span className="sr-only">{m.level}: </span>
        {m.column && <span className="text-muted-foreground">{m.column} — </span>}
        {m.message}
      </span>
    </li>
  );
}

export function ImportWizard() {
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<Category>('OS');
  const [file, setFile] = useState<File | null>(null);
  const [upload, setUpload] = useState<UploadResult | null>(null);
  const [sheetName, setSheetName] = useState('');
  const [headerRow, setHeaderRow] = useState(1);
  const [analysis, setAnalysis] = useState<AnalyzeResult | null>(null);
  const [mapping, setMapping] = useState<Record<number, string | null>>({});
  const [strategy, setStrategy] = useState<Strategy>('UPSERT');
  const [blankCellsClear, setBlankCellsClear] = useState(false);
  const [saveMapping, setSaveMapping] = useState(true);
  const [preview, setPreview] = useState<{ summary: Summary; batchMessages: Msg[] } | null>(null);
  const [rowFilter, setRowFilter] = useState<string>('ALL');
  const [rowPage, setRowPage] = useState(1);
  // Decision per row, remembered together with the row's status so counts stay exact.
  const [decisions, setDecisions] = useState<Record<number, { d: Decision; status: PreviewRow['status'] }>>({});
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState<{ batchId: number; inserted: number; updated: number; unchanged: number; skipped: number; failed: number } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setStep(0);
    setFile(null);
    setUpload(null);
    setAnalysis(null);
    setMapping({});
    setPreview(null);
    setDecisions({});
    setResult(null);
    setRowFilter('ALL');
    setRowPage(1);
  };

  const doUpload = useMutation({
    mutationFn: async () => {
      const fd = new FormData();
      fd.append('category', category);
      fd.append('file', file!);
      return api.post<UploadResult>('/imports', fd);
    },
    onSuccess: (r) => {
      setUpload(r);
      const preferred = r.sheets.find((s) => s.name.toUpperCase().startsWith(category === 'HW' ? 'HW' : category)) ?? r.sheets.find((s) => !s.hidden && s.rowCount > 0) ?? r.sheets[0];
      setSheetName(preferred.name);
      setHeaderRow(preferred.headerRow);
      setStep(1);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const doAnalyze = useMutation({
    mutationFn: () => api.post<AnalyzeResult>(`/imports/${upload!.batchId}/analyze`, { sheetName, headerRow }),
    onSuccess: (r) => {
      setAnalysis(r);
      setMapping(Object.fromEntries(r.columns.map((c) => [c.columnIndex, c.targetField])));
      setStep(2);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const duplicates = useMemo(() => {
    const seen = new Map<string, number>();
    for (const v of Object.values(mapping)) if (v && v !== 'snapshot') seen.set(v, (seen.get(v) ?? 0) + 1);
    return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k));
  }, [mapping]);
  const hasIdentifier = Object.values(mapping).some((v) => v === 'assetName' || v === 'ipAddress' || v === 'ipAddressNormalized' || v === 'serialNumber');

  const doPreview = useMutation({
    mutationFn: () =>
      api.post<{ summary: Summary; batchMessages: Msg[] }>(`/imports/${upload!.batchId}/preview`, {
        sheetName: analysis!.sheetName,
        headerRow: analysis!.headerRow,
        strategy,
        blankCellsClear,
        columns: analysis!.columns.map((c) => ({ columnIndex: c.columnIndex, header: c.header, targetField: mapping[c.columnIndex] ?? null })),
      }),
    onSuccess: (r) => {
      setPreview(r);
      setDecisions({});
      setRowFilter('ALL');
      setRowPage(1);
      qc.removeQueries({ queryKey: ['import-rows', upload!.batchId] });
      setStep(3);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const rows = useQuery({
    queryKey: ['import-rows', upload?.batchId, rowFilter, rowPage, preview],
    queryFn: () => api.get<{ total: number; items: PreviewRow[] }>(`/imports/${upload!.batchId}/preview/rows${toQuery({ status: rowFilter, page: rowPage, pageSize: 25 })}`),
    enabled: step === 3 && !!upload && !!preview,
  });

  const doCommit = useMutation({
    mutationFn: () =>
      api.post<{ batchId: number; inserted: number; updated: number; unchanged: number; skipped: number; failed: number }>(`/imports/${upload!.batchId}/commit`, {
        decisions: Object.fromEntries(Object.entries(decisions).map(([k, v]) => [k, v.d])),
        saveMapping,
      }),
    onSuccess: async (r) => {
      setConfirm(false);
      setResult(r);
      setStep(4);
      // The preview is gone server-side after commit; never refetch its rows.
      qc.removeQueries({ queryKey: ['import-rows'] });
      await qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'import-rows' });
      toast.success('Import completed');
    },
    onError: (e) => {
      setConfirm(false);
      toast.error(errorMessage(e));
    },
  });

  const doCancel = useMutation({
    mutationFn: () => api.post(`/imports/${upload!.batchId}/cancel`),
    onSuccess: () => {
      toast.success('Import cancelled; nothing was saved');
      qc.invalidateQueries({ queryKey: ['imports'] });
      reset();
    },
  });

  const s = preview?.summary;
  const ds = Object.values(decisions);
  const n = (status: PreviewRow['status'], d: Decision) => ds.filter((x) => x.status === status && x.d === d).length;
  const plannedUpdates = !s || strategy === 'INSERT_ONLY' ? 0 : strategy === 'UPSERT' ? s.update - n('UPDATE', 'skip') : n('UPDATE', 'apply');
  const plannedInserts = s ? s.new - n('NEW', 'skip') + n('CONFLICT', 'insert') : 0;

  return (
    <div>
      <Stepper step={step} />

      {step === 0 && (
        <Panel title="Upload an EOS workbook" description="Excel (.xlsx) or CSV. Nothing is saved until you confirm the import in the review step.">
          <div className="space-y-5">
            <fieldset>
              <legend className="mb-2 text-sm font-medium">Data category</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {(['OS', 'DB', 'HW'] as Category[]).map((c) => (
                  <label key={c} className={cn('flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm', category === c ? 'border-primary bg-accent' : 'hover:bg-muted/50')}>
                    <input type="radio" name="category" value={c} checked={category === c} onChange={() => setCategory(c)} className="mt-0.5 accent-[var(--primary)]" />
                    <span>
                      <span className="block font-medium">EOS {c === 'HW' ? 'Hardware' : c}</span>
                      <span className="block text-xs text-muted-foreground">{CATEGORY_LABEL[c]} sheet</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files[0];
                if (f) setFile(f);
              }}
              className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center"
            >
              <FileSpreadsheet className="mb-2 size-8 text-muted-foreground/60" strokeWidth={1.5} />
              {file ? (
                <p className="text-sm">
                  <span className="font-medium">{file.name}</span> <span className="text-muted-foreground">({(file.size / 1024).toFixed(0)} KB)</span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Drag a file here, or choose one.</p>
              )}
              <input ref={inputRef} type="file" accept=".xlsx,.xlsm,.csv" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} aria-label="Choose file" />
              <Button variant="outline" size="sm" className="mt-3" onClick={() => inputRef.current?.click()}>
                Choose file
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => download(`/imports/template${toQuery({ category })}`, `EOS-${category}-import-template.xlsx`).catch((e) => toast.error(errorMessage(e)))} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                <Download className="size-4" />
                Download an empty {category} template
              </button>
              <Button disabled={!file || doUpload.isPending} onClick={() => doUpload.mutate()}>
                {doUpload.isPending ? <Loader2 className="animate-spin" /> : <Upload />}
                Upload and continue
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {step === 1 && upload && (
        <Panel title="Choose the worksheet" description={`${upload.fileName} contains ${upload.sheets.length} sheet(s). Pick the one with the EOS ${category === 'HW' ? 'Hardware' : category} rows.`}>
          {upload.previousImport && (
            <div className="mb-4 flex gap-2 rounded-md border border-sev-medium/30 bg-sev-medium-soft px-3 py-2 text-sm text-sev-medium">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              This exact file was already imported (import #{upload.previousImport.id}). Importing it again will only report unchanged rows unless the data changed.
            </div>
          )}
          <ul className="space-y-2">
            {upload.sheets.map((sh) => (
              <li key={sh.name}>
                <label className={cn('flex cursor-pointer items-start gap-3 rounded-md border p-3', sheetName === sh.name ? 'border-primary bg-accent' : 'hover:bg-muted/50')}>
                  <input
                    type="radio"
                    name="sheet"
                    checked={sheetName === sh.name}
                    onChange={() => {
                      setSheetName(sh.name);
                      setHeaderRow(sh.headerRow);
                    }}
                    className="mt-1 accent-[var(--primary)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      {sh.name}
                      {sh.hidden && <span className="rounded-sm bg-muted px-1.5 text-[11px] font-normal text-muted-foreground">hidden sheet</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {sh.rowCount.toLocaleString('en-US')} rows · {sh.columnCount} columns · headers detected on row {sh.headerRow}
                    </span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{sh.headers.filter(Boolean).join(' · ')}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <Label htmlFor="headerRow">Header row</Label>
              <Input id="headerRow" type="number" min={1} max={100} value={headerRow} onChange={(e) => setHeaderRow(Number(e.target.value) || 1)} className="h-8 w-24" />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => doCancel.mutate()}>
                Cancel import
              </Button>
              <Button disabled={!sheetName || doAnalyze.isPending} onClick={() => doAnalyze.mutate()}>
                {doAnalyze.isPending && <Loader2 className="animate-spin" />}
                Read columns
              </Button>
            </div>
          </div>
        </Panel>
      )}

      {step === 2 && analysis && (
        <div className="space-y-4">
          <Panel
            title="Map workbook columns to fields"
            description={`${analysis.columns.length} columns, ${analysis.dataRows.toLocaleString('en-US')} data rows. Columns you do not map are still stored as original source values — nothing is discarded.`}
            bodyClassName="p-0"
          >
            <div className="max-h-[60vh] overflow-auto scrollbar-thin">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="sticky top-0 z-10 bg-muted">
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="w-12 px-3 py-2 font-medium">Col</th>
                    <th className="px-3 py-2 font-medium">Workbook header</th>
                    <th className="px-3 py-2 font-medium">Sample values</th>
                    <th className="w-72 px-3 py-2 font-medium">Store as</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.columns.map((c) => {
                    const value = mapping[c.columnIndex] ?? PRESERVE;
                    const dup = value !== PRESERVE && duplicates.has(value);
                    const samples = analysis.samples.map((r) => r[c.columnIndex]).filter((v) => v !== null && v !== undefined).slice(0, 3);
                    return (
                      <tr key={c.columnIndex} className={cn('border-b align-top last:border-0', dup && 'bg-sev-critical-soft/50')}>
                        <td className="num px-3 py-2 text-xs text-muted-foreground">{c.letter}</td>
                        <td className="px-3 py-2">
                          <div className="max-w-72 break-words">{c.header || <span className="italic text-muted-foreground">(no header)</span>}</div>
                          {c.matchedBy && <div className="text-[11px] text-muted-foreground">{{ alias: 'Recognised header', saved: 'Saved from an earlier import', repeat: 'Second “IP_Address” = normalized IP', prefix: 'Recognised question header', snapshot: 'Dated snapshot header' }[c.matchedBy] ?? ''}</div>}
                        </td>
                        <td className="px-3 py-2">
                          <div className="max-w-80 space-y-0.5 font-mono text-xs text-muted-foreground">
                            {samples.length ? samples.map((v, i) => <div key={i} className="truncate">{v}</div>) : <span className="font-sans italic">empty</span>}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <Select value={value} onValueChange={(v) => setMapping((m) => ({ ...m, [c.columnIndex]: v === PRESERVE ? null : v }))}>
                            <SelectTrigger size="sm" className={cn('h-8 w-full bg-card', value === PRESERVE && 'text-muted-foreground', dup && 'border-sev-critical')} aria-label={`Field for column ${c.letter}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="max-h-80">
                              <SelectItem value={PRESERVE}>Keep as original value only</SelectItem>
                              {Object.entries(GROUP_LABEL).map(([g, gl]) => {
                                const fs = analysis.fields.filter((f) => f.group === g && f.type !== 'snapshot');
                                if (!fs.length) return null;
                                return (
                                  <SelectGroup key={g}>
                                    <SelectLabel>{gl}</SelectLabel>
                                    {fs.map((f) => (
                                      <SelectItem key={f.key} value={f.key}>
                                        {f.label}
                                      </SelectItem>
                                    ))}
                                  </SelectGroup>
                                );
                              })}
                              <SelectGroup>
                                <SelectLabel>Snapshots</SelectLabel>
                                <SelectItem value="snapshot">Dated status snapshot (… per DDMMYY)</SelectItem>
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                          {dup && <p className="mt-1 text-xs text-sev-critical">This field is chosen for more than one column.</p>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel title="When a row matches an existing record">
            <div className="space-y-4">
              <div className="grid gap-2 md:grid-cols-3">
                {(
                  [
                    ['UPSERT', 'Add new and update existing', 'New rows are inserted; matching records take the file’s values.'],
                    ['INSERT_ONLY', 'Add new records only', 'Matching records are left untouched and reported as skipped.'],
                    ['REVIEW', 'Review each update', 'New rows are inserted; you choose which updates to apply.'],
                  ] as [Strategy, string, string][]
                ).map(([v, t, d]) => (
                  <label key={v} className={cn('flex cursor-pointer gap-3 rounded-md border p-3 text-sm', strategy === v ? 'border-primary bg-accent' : 'hover:bg-muted/50')}>
                    <input type="radio" name="strategy" checked={strategy === v} onChange={() => setStrategy(v)} className="mt-0.5 accent-[var(--primary)]" />
                    <span>
                      <span className="block font-medium">{t}</span>
                      <span className="block text-xs text-muted-foreground">{d}</span>
                    </span>
                  </label>
                ))}
              </div>
              <label className="flex items-start justify-between gap-4 text-sm">
                <span>
                  <span className="block font-medium">Blank cells clear existing values</span>
                  <span className="block text-xs text-muted-foreground">Off: an empty cell in the file keeps the value already stored. Turn on only when the file is the complete, authoritative version.</span>
                </span>
                <Switch checked={blankCellsClear} onCheckedChange={setBlankCellsClear} />
              </label>
              <p className="text-xs text-muted-foreground">
                Records are matched within {CATEGORY_LABEL[category]} by name + IP{category === 'DB' ? ' + DB name' : category === 'HW' ? ' + serial number' : ''}. An IP address alone is never used to match.
              </p>
            </div>
          </Panel>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              {!hasIdentifier && <span className="text-sev-critical">Map at least one of Name, IP_Address or SerialNumber.</span>}
              {duplicates.size > 0 && <span className="text-sev-critical">Each field can be used by one column only.</span>}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button disabled={!hasIdentifier || duplicates.size > 0 || doPreview.isPending} onClick={() => doPreview.mutate()}>
                {doPreview.isPending && <Loader2 className="animate-spin" />}
                Validate rows
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === 3 && preview && s && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {(
              [
                ['NEW', 'New records', s.new],
                ['UPDATE', 'Updates', s.update],
                ['UNCHANGED', 'Unchanged', s.unchanged],
                ['CONFLICT', 'Need review', s.conflict],
                ['DUPLICATE_IN_FILE', 'Duplicates in file', s.duplicateInFile],
                ['FAILED', 'Cannot import', s.failed],
              ] as [string, string, number][]
            ).map(([k, label, n]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setRowFilter(rowFilter === k ? 'ALL' : k);
                  setRowPage(1);
                }}
                aria-pressed={rowFilter === k}
                className={cn('rounded-lg border bg-card px-4 py-3 text-left outline-none hover:bg-accent/40 focus-visible:ring-2 focus-visible:ring-ring/50', rowFilter === k && 'border-primary/50 bg-accent')}
              >
                <div className="text-xs text-muted-foreground">{label}</div>
                <div className="mt-0.5 text-2xl font-semibold">{n.toLocaleString('en-US')}</div>
              </button>
            ))}
          </div>

          <Panel title="File-level checks" description={`${s.totalRows.toLocaleString('en-US')} data rows read${s.emptyRowsIgnored ? `, ${s.emptyRowsIgnored} empty row(s) ignored` : ''}. ${s.errors} error(s), ${s.warnings} warning(s) across ${s.rowsWithWarnings} row(s).`}>
            <ul className="space-y-1.5">
              {preview.batchMessages.map((m, i) => (
                <MessageLine key={i} m={m} />
              ))}
            </ul>
          </Panel>

          <Panel
            title="Rows"
            bodyClassName="p-0"
            actions={
              <Select
                value={rowFilter}
                onValueChange={(v) => {
                  setRowFilter(v);
                  setRowPage(1);
                }}
              >
                <SelectTrigger size="sm" className="h-8 w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All rows</SelectItem>
                  <SelectItem value="WARNING">Rows with warnings or errors</SelectItem>
                  {Object.entries(STATUS_TEXT).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          >
            {rows.isLoading && <p className="p-4 text-sm text-muted-foreground">Loading rows…</p>}
            {rows.data && rows.data.items.length === 0 && <EmptyState title="No rows in this view" />}
            <ul className={cn('divide-y', rows.isFetching && 'opacity-70')}>
              {rows.data?.items.map((r) => {
                const decision = decisions[r.rowNumber]?.d;
                const decide = (d: Decision) => setDecisions((all) => ({ ...all, [r.rowNumber]: { d, status: r.status } }));
                return (
                  <li key={r.rowNumber} className="grid gap-3 px-4 py-3 md:grid-cols-[72px_minmax(0,1fr)_200px]">
                    <div className="num text-xs text-muted-foreground">Row {r.rowNumber}</div>
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('rounded-sm px-1.5 py-0.5 text-xs font-medium', STATUS_TONE[r.status])}>{STATUS_TEXT[r.status]}</span>
                        <span className="truncate text-sm font-medium">{r.label}</span>
                        {r.matchedRecordIds.map((id) => (
                          <Link key={id} to={`/records/${id}`} target="_blank" className="text-xs text-muted-foreground underline underline-offset-2">
                            record #{id}
                          </Link>
                        ))}
                      </div>
                      {r.diffs.length > 0 && (
                        <table className="text-xs">
                          <tbody>
                            {r.diffs.map((d) => (
                              <tr key={d.field}>
                                <td className="pr-3 align-top text-muted-foreground">{d.label}</td>
                                <td className="max-w-72 align-top">
                                  <span className="text-muted-foreground line-through decoration-muted-foreground/50">{d.oldValue ?? 'empty'}</span> → <span className="font-medium">{d.newValue ?? <em className="font-normal text-muted-foreground">empty</em>}</span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {r.messages.length > 0 && (
                        <ul className="space-y-1">
                          {r.messages.map((m, i) => (
                            <MessageLine key={i} m={m} />
                          ))}
                        </ul>
                      )}
                    </div>
                    <div className="text-xs">
                      {r.status === 'UPDATE' && (
                        <label className="flex items-center gap-2">
                          <Checkbox
                            checked={strategy === 'UPSERT' ? decision !== 'skip' : decision === 'apply'}
                            disabled={strategy === 'INSERT_ONLY'}
                            onCheckedChange={(v) => decide(v ? 'apply' : 'skip')}
                          />
                          Apply this update
                        </label>
                      )}
                      {r.status === 'CONFLICT' && (
                        <label className="flex items-center gap-2">
                          <Checkbox checked={decision === 'insert'} onCheckedChange={(v) => decide(v ? 'insert' : 'skip')} />
                          Insert as a new record
                        </label>
                      )}
                      {r.status === 'NEW' && (
                        <label className="flex items-center gap-2">
                          <Checkbox checked={decision !== 'skip'} onCheckedChange={(v) => decide(v ? 'apply' : 'skip')} />
                          Insert
                        </label>
                      )}
                      {(r.status === 'FAILED' || r.status === 'DUPLICATE_IN_FILE' || r.status === 'UNCHANGED') && <span className="text-muted-foreground">{r.status === 'UNCHANGED' ? 'No change needed' : 'Will not be imported (listed in the results)'}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
            {rows.data && rows.data.total > 25 && (
              <div className="flex items-center justify-between border-t px-4 py-2 text-sm text-muted-foreground">
                <span className="num">
                  {(rowPage - 1) * 25 + 1}–{Math.min(rows.data.total, rowPage * 25)} of {rows.data.total}
                </span>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" disabled={rowPage === 1} onClick={() => setRowPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button variant="outline" size="sm" disabled={rowPage * 25 >= rows.data.total} onClick={() => setRowPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Panel>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={saveMapping} onCheckedChange={(v) => setSaveMapping(!!v)} />
              Remember this column mapping for future {category} imports
            </label>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => doCancel.mutate()} disabled={doCancel.isPending}>
                Cancel import
              </Button>
              <Button variant="outline" onClick={() => setStep(2)}>
                Back to mapping
              </Button>
              <Button onClick={() => setConfirm(true)} disabled={plannedInserts + plannedUpdates === 0}>
                Import {plannedInserts + plannedUpdates} record{plannedInserts + plannedUpdates === 1 ? '' : 's'}
              </Button>
            </div>
          </div>

          <Dialog open={confirm} onOpenChange={(o) => !doCommit.isPending && setConfirm(o)}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Import into the EOS database?</DialogTitle>
                <DialogDescription>
                  {plannedInserts} new record(s) will be added and {Math.max(0, plannedUpdates)} existing record(s) updated in one transaction — if anything fails, nothing is saved. {s.failed + s.duplicateInFile} row(s) will not be imported and remain listed in the results.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setConfirm(false)} disabled={doCommit.isPending}>
                  Cancel
                </Button>
                <Button onClick={() => doCommit.mutate()} disabled={doCommit.isPending}>
                  {doCommit.isPending && <Loader2 className="animate-spin" />}
                  {doCommit.isPending ? 'Importing…' : 'Confirm import'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {step === 4 && result && (
        <Panel title="Import completed">
          <div className="space-y-4">
            <p className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="size-5 text-st-completed" />
              {result.inserted} inserted · {result.updated} updated · {result.unchanged} unchanged · {result.skipped} skipped · {result.failed} could not be imported
            </p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to={`/import/${result.batchId}`}>View import details</Link>
              </Button>
              <Button variant="outline" onClick={() => download(`/imports/${result.batchId}/results.xlsx`, `import-${result.batchId}-results.xlsx`).catch((e) => toast.error(errorMessage(e)))}>
                <Download />
                Download validation results
              </Button>
              <Button asChild variant="outline">
                <Link to={CATEGORY_PATH[category]}>Open EOS {category === 'HW' ? 'Hardware' : category}</Link>
              </Button>
              <Button onClick={reset}>Import another file</Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
