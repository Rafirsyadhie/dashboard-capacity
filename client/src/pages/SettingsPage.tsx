import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ErrorState, PageHeader, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, errorMessage } from '@/lib/api';
import { CATEGORY_LABEL, formatDateTime, type Category } from '@/lib/format';
import { cn } from '@/lib/utils';

type Threshold = { immediateMonths: number; mediumTermMonths: number; longTermMonths: number; baseLeadMonths: number; criticalExtraLeadMonths: number; completionBufferDays: number };
interface RulesData {
  thresholds: Record<Category, Threshold>;
  cutoffs: { critical: number; high: number; medium: number };
  approachingWindowMonths: number;
  rulesVersion: number;
}

const T_FIELDS: { key: keyof Threshold; label: string; unit: string }[] = [
  { key: 'immediateMonths', label: 'Immediate window', unit: 'months before EOS' },
  { key: 'mediumTermMonths', label: 'Medium-term window', unit: 'months before EOS' },
  { key: 'longTermMonths', label: 'Long-term window', unit: 'months before EOS' },
  { key: 'baseLeadMonths', label: 'Start lead time', unit: 'months before EOS' },
  { key: 'criticalExtraLeadMonths', label: 'Extra lead time if critical', unit: 'months' },
  { key: 'completionBufferDays', label: 'Completion buffer', unit: 'days before EOS' },
];

function RulesTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['rules'], queryFn: () => api.get<RulesData>('/settings/recommendation') });
  const [form, setForm] = useState<RulesData | null>(null);
  useEffect(() => {
    if (q.data) setForm(structuredClone(q.data));
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => api.put<{ changed: unknown[]; rulesVersion: number; recomputed?: number }>('/settings/recommendation', {
      thresholds: form!.thresholds,
      cutoffs: form!.cutoffs,
      approachingWindowMonths: form!.approachingWindowMonths,
    }),
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      toast.success(r.changed.length ? `Rules saved as version ${r.rulesVersion}; ${r.recomputed ?? 0} recommendations recomputed` : 'No changes to save');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!form) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const setT = (c: Category, k: keyof Threshold, v: string) => setForm((f) => f && { ...f, thresholds: { ...f.thresholds, [c]: { ...f.thresholds[c], [k]: Number(v) } } });
  const dirty = JSON.stringify(form) !== JSON.stringify(q.data);

  return (
    <div className="space-y-5">
      <div className="flex gap-2 rounded-md border border-sev-medium/30 bg-sev-medium-soft px-3 py-2 text-sm text-sev-medium">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <p>The defaults are starting points for the team to adjust, not company policy. Saving creates a new rules version, is recorded in the audit log, and recomputes every recommendation.</p>
      </div>
      <Panel title="Time windows and lead times" description={`Current rules version ${form.rulesVersion}. Windows must increase: immediate < medium-term < long-term.`} bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b bg-muted/60 text-left text-xs text-muted-foreground">
                <th className="px-4 py-2 font-medium">Setting</th>
                {(['OS', 'DB', 'HW'] as Category[]).map((c) => (
                  <th key={c} className="px-4 py-2 font-medium">
                    {CATEGORY_LABEL[c]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {T_FIELDS.map((f) => (
                <tr key={f.key} className="border-b last:border-0">
                  <td className="px-4 py-2">
                    <div>{f.label}</div>
                    <div className="text-xs text-muted-foreground">{f.unit}</div>
                  </td>
                  {(['OS', 'DB', 'HW'] as Category[]).map((c) => (
                    <td key={c} className="px-4 py-2">
                      <Input type="number" min={0} className="h-8 w-24" value={form.thresholds[c][f.key]} onChange={(e) => setT(c, f.key, e.target.value)} aria-label={`${f.label} for ${CATEGORY_LABEL[c]}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Priority cut-offs and dashboard window">
        <div className="grid gap-4 sm:grid-cols-4">
          {(['critical', 'high', 'medium'] as const).map((k) => (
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
        <Button variant="outline" disabled={!dirty || save.isPending} onClick={() => setForm(structuredClone(q.data!))}>
          Discard changes
        </Button>
        <Button disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
          {save.isPending && <Loader2 className="animate-spin" />}
          Save rules
        </Button>
      </div>
    </div>
  );
}

interface MappingData {
  mappings: { id: number; mappingType: string; sourceValue: string; standardValue: string; updatedAt: string }[];
  standardValues: Record<string, string[]>;
  observed: { mappingType: string; sourceValue: string; count: number; mapped: boolean }[];
}
const TYPE_LABEL: Record<string, string> = { ACTION_STATUS: 'Summary Status → action status', MITIGATION_TYPE: 'Tindak Lanjut → mitigation', CRITICALITY: 'Critical → criticality level' };

function MappingsTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['value-mappings'], queryFn: () => api.get<MappingData>('/settings/value-mappings') });
  const [draft, setDraft] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: (b: { mappingType: string; sourceValue: string; standardValue: string }) => api.put<{ affectedRecords: number }>('/settings/value-mappings', b),
    onSuccess: async (r) => {
      await qc.invalidateQueries();
      toast.success(`Mapping saved; ${r.affectedRecords} records updated`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/settings/value-mappings/${id}`),
    onSuccess: async () => {
      await qc.invalidateQueries();
      toast.success('Mapping removed');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const d = q.data;
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">Original workbook values are always kept. Mappings decide which standard value they count as. Changing a mapping updates records that came from the workbook; statuses set manually in the app are not touched.</p>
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
                      <Button variant="ghost" size="icon-sm" aria-label={`Remove mapping for ${m.sourceValue}`} onClick={() => del.mutate(m.id)}>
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
    </div>
  );
}

function ColumnMappingsTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['column-mappings'], queryFn: () => api.get<{ id: number; category: Category; sourceHeader: string; occurrence: number; targetField: string; targetLabel: string; updatedAt: string }[]>('/settings/column-mappings') });
  const del = useMutation({
    mutationFn: (id: number) => api.delete(`/settings/column-mappings/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['column-mappings'] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  return (
    <Panel title="Saved column mappings" description="Header choices remembered from earlier imports. Built-in header names (from the workbook) are recognised automatically and are not listed here." bodyClassName="p-0">
      {q.data && q.data.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">No saved mappings yet. They are created when you confirm a column mapping while importing an EOS sheet.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/60 text-left text-xs text-muted-foreground">
              <th className="px-4 py-2 font-medium">Category</th>
              <th className="px-4 py-2 font-medium">Workbook header</th>
              <th className="px-4 py-2 font-medium">Mapped to</th>
              <th className="px-4 py-2 font-medium">Updated</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {q.data?.map((m) => (
              <tr key={m.id} className="border-b last:border-0">
                <td className="px-4 py-1.5">{m.category}</td>
                <td className="px-4 py-1.5 font-mono text-xs">
                  {m.sourceHeader}
                  {m.occurrence > 1 ? ` (#${m.occurrence})` : ''}
                </td>
                <td className="px-4 py-1.5">{m.targetLabel}</td>
                <td className="px-4 py-1.5 text-muted-foreground">{formatDateTime(m.updatedAt)}</td>
                <td className="px-2 py-1.5 text-right">
                  <Button variant="ghost" size="icon-sm" aria-label="Remove saved mapping" onClick={() => del.mutate(m.id)}>
                    <Trash2 className="text-muted-foreground" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function AccessTab() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['access'], queryFn: () => api.get<{ viewer: { permission: string; enabled: boolean }[] }>('/settings/access') });
  const save = useMutation({
    mutationFn: (b: { permission: string; enabled: boolean }) => api.put('/settings/access', b),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['access'] });
      toast.success('Viewer access updated');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const exportPerm = q.data?.viewer.find((v) => v.permission === 'reports.export');
  return (
    <Panel title="Viewer role" description="Viewers (other internal teams) always have read-only access. They can never import, edit records, change follow-up or manage users — the API enforces this regardless of these settings.">
      <label className={cn('flex items-start justify-between gap-6', !exportPerm && 'opacity-60')}>
        <span>
          <span className="block text-sm font-medium">Allow viewers to generate and download reports</span>
          <span className="block text-xs text-muted-foreground">Includes Excel, CSV and PDF reports and filtered exports. Takes effect on the viewer’s next request.</span>
        </span>
        <Switch checked={!!exportPerm?.enabled} disabled={!exportPerm || save.isPending} onCheckedChange={(enabled) => save.mutate({ permission: 'reports.export', enabled })} />
      </label>
    </Panel>
  );
}

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" description="Recommendation rules, value mappings and access options. Every change is recorded in the audit log." />
      <Tabs defaultValue="rules">
        <TabsList className="mb-4">
          <TabsTrigger value="rules">Recommendation rules</TabsTrigger>
          <TabsTrigger value="mappings">Value mappings</TabsTrigger>
          <TabsTrigger value="columns">Column mappings</TabsTrigger>
          <TabsTrigger value="access">Viewer access</TabsTrigger>
        </TabsList>
        <TabsContent value="rules">
          <RulesTab />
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
      </Tabs>
    </>
  );
}
