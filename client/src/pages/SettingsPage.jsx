import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { ErrorState, PageHeader, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, errorMessage } from '@/lib/api';
import { IMPORT_KIND } from '@/lib/imports';
import { DataTab } from '@/components/settings/DataTab';
import { DropdownListsTab } from '@/components/settings/DropdownListsTab';
import { PatchingScoringTab } from '@/components/settings/PatchingScoringTab';
import { PhaseRulesCard, thresholdErrors } from '@/components/settings/PhaseRulesCard';
import { pointsError, ScorePointsCard, setPoint } from '@/components/settings/ScorePointsCard';
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { formatDateTime, PHASE_LABEL, PRIORITY_LABEL } from '@/lib/format';
import { cn } from '@/lib/utils';

const CATEGORIES = ['OS', 'DB', 'HW'];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** First day of the month eight months from now: medium-term with the default windows. */
function defaultExampleEos() {
  const n = new Date();
  return new Date(Date.UTC(n.getFullYear(), n.getMonth() + 8, 1)).toISOString().slice(0, 10);
}

function RulesTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['rules'], queryFn: () => api.get('/settings/recommendation') });
  const [form, setForm] = useState(null);
  const [exampleEos, setExampleEos] = useState(defaultExampleEos);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (q.data) setForm(structuredClone(q.data));
  }, [q.data]);
  const body = () => ({ thresholds: form.thresholds, cutoffs: form.cutoffs, points: form.points, approachingWindowMonths: form.approachingWindowMonths });
  const check = useMutation({
    mutationFn: () => api.post('/settings/recommendation/preview', body()),
    onSuccess: setPreview,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const save = useMutation({
    mutationFn: () => api.put('/settings/recommendation', body()),
    onSuccess: async (r) => {
      setPreview(null);
      await qc.invalidateQueries();
      toast.success(r.changed.length ? `Rules saved as version ${r.rulesVersion}; ${r.recomputed ?? 0} recommendations recomputed` : 'No changes to save');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!form) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const setT = (c, k, v) =>
    setForm((f) => f && { ...f, thresholds: { ...f.thresholds, [c]: { ...f.thresholds[c], [k]: v === '' ? Number.NaN : Number(v) } } });
  const resetT = (c) => setForm((f) => f && { ...f, thresholds: { ...f.thresholds, [c]: { ...f.defaults[c] } } });
  const setP = (path, v) => setForm((f) => f && { ...f, points: setPoint(f.points, path, v === '' ? Number.NaN : Number(v)) });
  const dirty = JSON.stringify(form) !== JSON.stringify(q.data);
  const invalid = CATEGORIES.some((c) => thresholdErrors(form.thresholds[c])) || !!pointsError(form.points);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Phases and action timing</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">All windows count back from the EOS date; criticality comes from each record’s Critical column.</p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Example EOS date</span>
          <Input type="date" className="h-8 w-40" value={exampleEos} onChange={(e) => setExampleEos(e.target.value)} />
        </label>
      </div>
      {CATEGORIES.map((c) => (
        <PhaseRulesCard
          key={c}
          category={c}
          value={form.thresholds[c]}
          defaults={form.defaults[c]}
          points={form.points.phase}
          exampleEos={exampleEos}
          onChange={(k, v) => setT(c, k, v)}
          onReset={() => resetT(c)}
          disabled={save.isPending}
        />
      ))}
      <ScorePointsCard
        value={form.points}
        defaults={form.defaultPoints}
        onChange={setP}
        onReset={() => setForm((f) => f && { ...f, points: structuredClone(f.defaultPoints) })}
        disabled={save.isPending}
      />
      <Panel title="Priority cut-offs and dashboard window">
        <div className="grid gap-4 sm:grid-cols-4">
          {['critical', 'high', 'medium'].map((k) => (
            <label key={k} className="space-y-1 text-sm">
              <span>{{ critical: 'Critical', high: 'High', medium: 'Medium' }[k]} priority from score</span>
              <Input type="number" min={1} max={100} className="h-8" value={form.cutoffs[k]} onChange={(e) => setForm((f) => f && { ...f, cutoffs: { ...f.cutoffs, [k]: Number(e.target.value) } })} />
            </label>
          ))}
          <label className="space-y-1 text-sm">
            <span>“Approaching EOS” window (months)</span>
            <Input type="number" min={1} max={60} className="h-8" value={form.approachingWindowMonths} onChange={(e) => setForm((f) => f && { ...f, approachingWindowMonths: Number(e.target.value) })} />
          </label>
        </div>
      </Panel>
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setForm(structuredClone(q.data))}>
          Discard changes
        </Button>
        <Button disabled={!dirty || invalid || save.isPending || check.isPending} onClick={() => check.mutate()}>
          {check.isPending && <Loader2 className="animate-spin" />}
          Save rules…
        </Button>
      </div>
      <AlertDialog open={!!preview} onOpenChange={(o) => !save.isPending && !o && setPreview(null)}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Save as rules version {form.rulesVersion + 1}?</AlertDialogTitle>
            <AlertDialogDescription>
              All {plural(preview?.total ?? 0, 'recommendation')} are recomputed with the new rules. The change is recorded in the audit log.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {preview && <PreviewSummary preview={preview} />}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>Cancel</AlertDialogCancel>
            <Button onClick={() => save.mutate()} disabled={save.isPending}>
              {save.isPending && <Loader2 className="animate-spin" />}
              Save version {form.rulesVersion + 1}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PreviewSummary({ preview }) {
  const phaseMoves = [...preview.phaseMoves].sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category) || b.count - a.count);
  const priorityMoves = [...preview.priorityMoves].sort((a, b) => b.count - a.count);
  if (!phaseMoves.length && !priorityMoves.length) {
    return <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">No record changes phase or priority today.</p>;
  }
  return (
    <div className="max-h-72 space-y-3 overflow-y-auto text-sm scrollbar-thin">
      {phaseMoves.length > 0 && (
        <div>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">Phase changes</h3>
          <ul className="divide-y rounded-md border">
            {phaseMoves.map((m) => (
              <li key={`${m.category}${m.from}${m.to}`} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
                <span>
                  <span className="text-muted-foreground">{m.category}</span> · {PHASE_LABEL[m.from]} → <span className="font-medium">{PHASE_LABEL[m.to]}</span>
                </span>
                <span className="tabular-nums text-muted-foreground">{plural(m.count, 'record')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {priorityMoves.length > 0 && (
        <div>
          <h3 className="mb-1 text-xs font-medium text-muted-foreground">Priority changes</h3>
          <ul className="divide-y rounded-md border">
            {priorityMoves.map((m) => (
              <li key={`${m.from}${m.to}`} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
                <span>
                  {PRIORITY_LABEL[m.from]} → <span className="font-medium">{PRIORITY_LABEL[m.to]}</span>
                </span>
                <span className="tabular-nums text-muted-foreground">{plural(m.count, 'record')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Since 2026-12-09 only the Critical column; Status and Tindak Lanjut are under Dropdown lists. */
const TYPE_LABEL = { CRITICALITY: 'Critical → criticality level' };

function MappingsTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['value-mappings'], queryFn: () => api.get('/settings/value-mappings') });
  const [draft, setDraft] = useState({});
  const [removing, setRemoving] = useState(null);
  const save = useMutation({
    mutationFn: (b) => api.put('/settings/value-mappings', b),
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      toast.success(`Mapping saved; ${r.affectedRecords} records updated`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const del = useMutation({
    mutationFn: (id) => api.delete(`/settings/value-mappings/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries();
      setRemoving(null);
      toast.success('Mapping removed');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const d = q.data;
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">Mappings decide which criticality level each Critical value counts as; the original value is always kept.</p>
      {Object.keys(TYPE_LABEL).map((type) => {
        const observed = d.observed.filter((o) => o.mappingType === type);
        const mappings = d.mappings.filter((m) => m.mappingType === type);
        const unmapped = observed.filter((o) => !o.mapped);
        return (
          <Panel key={type} title={TYPE_LABEL[type]} description={unmapped.length ? `${unmapped.length} value(s) in the data have no mapping yet.` : 'Every value in the data is mapped.'} bodyClassName="p-0">
            {unmapped.length > 0 && (
              <div className="space-y-2 border-b bg-st-unmapped-soft/50 px-4 py-3">
                {unmapped.map((o) => {
                  const k = `${type}|${o.sourceValue}`;
                  return (
                    <div key={k} className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="rounded-sm border bg-card px-1.5 py-0.5 font-mono text-xs">{o.sourceValue}</span>
                      <span className="text-xs text-muted-foreground">{o.count} records · unmapped</span>
                      <span className="text-muted-foreground">→</span>
                      <Select value={draft[k] ?? ''} onValueChange={(v) => setDraft((s) => ({ ...s, [k]: v }))}>
                        <SelectTrigger size="sm" className="h-8 w-44 bg-card">
                          <SelectValue placeholder="Choose standard value" />
                        </SelectTrigger>
                        <SelectContent>
                          {d.standardValues[type].map((v) => (
                            <SelectItem key={v} value={v}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button size="sm" variant="outline" className="h-8" disabled={!draft[k] || save.isPending} onClick={() => save.mutate({ mappingType: type, sourceValue: o.sourceValue, standardValue: draft[k] })}>
                        Save mapping
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2 font-medium">Workbook value</th>
                  <th className="px-4 py-2 font-medium">Standard value</th>
                  <th className="px-4 py-2 text-right font-medium">Records</th>
                  <th className="w-12" />
                </tr>
              </thead>
              <tbody>
                {mappings.map((m) => (
                  <tr key={m.id} className="border-b last:border-0">
                    <td className="px-4 py-1.5 font-mono text-xs">{m.sourceValue}</td>
                    <td className="px-4 py-1.5">
                      <Select value={m.standardValue} onValueChange={(v) => save.mutate({ mappingType: type, sourceValue: m.sourceValue, standardValue: v })}>
                        <SelectTrigger size="sm" className="h-7 w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {d.standardValues[type].map((v) => (
                            <SelectItem key={v} value={v}>
                              {v}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="num px-4 py-1.5 text-right text-muted-foreground">{observed.find((o) => o.sourceValue.toLowerCase() === m.sourceValue.toLowerCase())?.count ?? 0}</td>
                    <td className="px-2 py-1.5 text-right">
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove mapping for ${m.sourceValue}`} onClick={() => setRemoving(m)}>
                        <Trash2 className="text-muted-foreground" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        );
      })}
      <ConfirmRemove
        item={removing}
        text={(m) => ({ title: `Remove the mapping for "${m.sourceValue}"?`, description: `Records with the value "${m.sourceValue}" go back to unmapped.` })}
        pending={del.isPending}
        onConfirm={() => del.mutate(removing.id)}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}

/** Asks before a saved mapping is removed (2026-12-11, after one was removed by mistake). */
function ConfirmRemove({ item, text, pending, onConfirm, onCancel }) {
  const last = useRef(null);
  if (item) last.current = item;
  const t = last.current ? text(last.current) : {};
  return (
    <AlertDialog open={!!item} onOpenChange={(o) => !o && !pending && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t.title}</AlertDialogTitle>
          <AlertDialogDescription>{t.description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />}
            Remove
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ColumnMappingsTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['column-mappings'], queryFn: () => api.get('/settings/column-mappings') });
  const [removing, setRemoving] = useState(null);
  const del = useMutation({
    mutationFn: (id) => api.delete(`/settings/column-mappings/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['column-mappings'] });
      setRemoving(null);
      toast.success('Saved mapping removed');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <Panel title="Saved column mappings" description="Header choices remembered from earlier imports. Built-in header names (from the workbook) are recognised automatically and are not listed here." bodyClassName="p-0">
      {q.data && q.data.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">No saved mappings yet. They are created when you confirm a column mapping while importing a file.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/60 text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Import</th>
              <th className="px-4 py-2 font-medium">Header</th>
              <th className="px-4 py-2 font-medium">Mapped to</th>
              <th className="px-4 py-2 font-medium">Updated</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {q.data?.map((m) => (
              <tr key={m.id} className="border-b last:border-0">
                <td className="px-4 py-1.5">{IMPORT_KIND[m.category]?.label ?? m.category}</td>
                <td className="px-4 py-1.5 font-mono text-xs">
                  {m.sourceHeader}
                  {m.occurrence > 1 ? ` (#${m.occurrence})` : ''}
                </td>
                <td className="px-4 py-1.5">{m.targetLabel}</td>
                <td className="px-4 py-1.5 text-muted-foreground">{formatDateTime(m.updatedAt)}</td>
                <td className="px-2 py-1.5 text-right">
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove saved mapping for ${m.sourceHeader}`} onClick={() => setRemoving(m)}>
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <ConfirmRemove
        item={removing}
        text={(m) => ({ title: `Remove the saved mapping for "${m.sourceHeader}"?`, description: `${IMPORT_KIND[m.category]?.label ?? m.category} imports will no longer remember "${m.sourceHeader}" → ${m.targetLabel}.` })}
        pending={del.isPending}
        onConfirm={() => del.mutate(removing.id)}
        onCancel={() => setRemoving(null)}
      />
    </Panel>
  );
}

/** One panel per viewer role: Viewer · EOS and Viewer · Patching (split on 2026-11-27). */
function AccessTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['access'], queryFn: () => api.get('/settings/access') });
  const save = useMutation({
    mutationFn: (b) => api.put('/settings/access', b),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['access'] });
      toast.success('Viewer access updated');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Viewers (other internal teams) always have read-only access. They can never import, edit records, change follow-up or manage users — the API enforces this regardless of these settings. Choose a viewer’s role in User Management.
      </p>
      {(q.data?.roles ?? []).map((role) => {
        const exportPerm = role.options.find((v) => v.permission === 'reports.export');
        return (
          <Panel key={role.code} title={role.name} description={role.description ?? undefined}>
            <label className={cn('flex items-start justify-between gap-6', !exportPerm && 'opacity-60')}>
              <span>
                <span className="block text-sm font-medium">Allow these viewers to generate and download reports</span>
                <span className="block text-xs text-muted-foreground">Includes Excel, CSV and PDF reports and filtered exports of the pages they can open. Takes effect on the viewer’s next request.</span>
              </span>
              <Switch
                aria-label={`Reports for ${role.name}`}
                checked={!!exportPerm?.enabled}
                disabled={!exportPerm || save.isPending}
                onCheckedChange={(enabled) => save.mutate({ role: role.code, permission: 'reports.export', enabled })}
              />
            </label>
          </Panel>
        );
      })}
    </div>
  );
}

const SETTINGS_TABS = ['recommendations', 'dropdowns', 'mappings', 'columns', 'access', 'data'];

/**
 * Settings. The tab and, under Recommendations, the EOS / Patching choice live in the URL
 * (?tab=recommendations&type=patching), so a link opens the right place and a refresh keeps it.
 * The Recommendations content stays mounted (hidden) so unsaved edits survive switching tabs.
 */
export function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = SETTINGS_TABS.includes(params.get('tab') ?? '') ? params.get('tab') : 'recommendations';
  // Remember the last EOS / Patching choice while another tab is open.
  const lastType = useRef('eos');
  const urlType = params.get('type');
  if (urlType === 'eos' || urlType === 'patching') lastType.current = urlType;
  const type = lastType.current;
  const go = (next) => {
    const t = next.tab ?? tab;
    setParams(t === 'recommendations' || t === 'dropdowns' ? { tab: t, type: next.type ?? type } : { tab: t }, { replace: true });
  };
  return (
    <>
      <PageHeader title="Settings" description="Recommendation rules, dropdown lists, value mappings, access options and emptying data. Every change is recorded in the audit log." />
      <Tabs value={tab} onValueChange={(v) => go({ tab: v })}>
        <TabsList className="mb-4">
          <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
          <TabsTrigger value="dropdowns">Dropdown lists</TabsTrigger>
          <TabsTrigger value="mappings">Value mappings</TabsTrigger>
          <TabsTrigger value="columns">Column mappings</TabsTrigger>
          <TabsTrigger value="access">Viewer access</TabsTrigger>
          <TabsTrigger value="data">Empty data</TabsTrigger>
        </TabsList>
        <TabsContent value="recommendations" forceMount className="data-[state=inactive]:hidden">
          <Tabs value={type} onValueChange={(v) => go({ type: v })}>
            <TabsList variant="line" className="mb-5 w-full justify-start border-b pb-1" aria-label="Recommendation rules">
              <TabsTrigger value="eos" className="flex-none px-3">
                EOS
              </TabsTrigger>
              <TabsTrigger value="patching" className="flex-none px-3">
                Patching
              </TabsTrigger>
            </TabsList>
            <TabsContent value="eos" forceMount className="data-[state=inactive]:hidden">
              <RulesTab />
            </TabsContent>
            <TabsContent value="patching" forceMount className="data-[state=inactive]:hidden">
              <PatchingScoringTab />
            </TabsContent>
          </Tabs>
        </TabsContent>
        <TabsContent value="dropdowns">
          <DropdownListsTab type={type} onTypeChange={(v) => go({ type: v })} />
        </TabsContent>
        <TabsContent value="mappings">
          <MappingsTab />
        </TabsContent>
        <TabsContent value="columns">
          <ColumnMappingsTab />
        </TabsContent>
        <TabsContent value="access">
          <AccessTab />
        </TabsContent>
        <TabsContent value="data">
          <DataTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
