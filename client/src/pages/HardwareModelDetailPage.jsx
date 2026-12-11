import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Pencil } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { toast } from 'sonner';
import { DefinitionColumns, ErrorState, Panel } from '@/components/common/states';
import { CategoryField, DateLine, EndOfSupport, ServerList, TypedTag } from '@/components/hardware-models/parts';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, formErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDate, formatDateTime } from '@/lib/format';
import { HW_MODEL_SCOPE, hwScopeQuery } from '@/lib/hardwareModels';

const FIELDS = ['category', 'generation', 'firstAvailable', 'salesStatus', 'endOfSale', 'replacement', 'notes', 'referenceEosDate'];
const REFERENCE_HINT = 'Used only for servers without an EOS Hardware record.';

function InformationDialog({ item, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((k) => [k, item[k] ?? ''])));
  const [errors, setErrors] = useState({});
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = useMutation({
    mutationFn: () => api.put('/hardware-models', { model: item.model, ...Object.fromEntries(FIELDS.map((k) => [k, form[k].trim() || null])) }),
    onSuccess: async (r) => {
      // The reference EOS date also shows in Inventory (EOS Hardware of servers without a record).
      await Promise.all(['hardware-models', 'inventory', 'inventory-item', 'inventory-filter-options'].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      toast.success(r.changed.length ? 'Information saved' : 'Nothing changed');
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && Array.isArray(e.details)) setErrors(Object.fromEntries(e.details.map((d) => [d.path, d.message])));
      toast.error(formErrorMessage(e));
    },
  });
  const text = (key, label, max, placeholder) => (
    <div className="space-y-1">
      <Label htmlFor={`hm-${key}`}>{label}</Label>
      <Input id={`hm-${key}`} value={form[key]} maxLength={max} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} aria-invalid={!!errors[key] || undefined} />
      {errors[key] && <p className="text-xs text-sev-critical">{errors[key]}</p>}
    </div>
  );
  const date = (key, label, hint) => (
    <div className="space-y-1">
      <Label htmlFor={`hm-${key}`}>{label}</Label>
      <Input id={`hm-${key}`} type="date" value={form[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={!!errors[key] || undefined} aria-describedby={hint ? `hm-${key}-hint` : undefined} />
      {hint && !errors[key] && (
        <p id={`hm-${key}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {errors[key] && <p className="text-xs text-sev-critical">{errors[key]}</p>}
    </div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit information · {item.model}</DialogTitle>
          <DialogDescription>End of Support comes from the EOS Hardware records; the reference EOS date fills in only where a server has none.</DialogDescription>
        </DialogHeader>
        <form
          id="hw-model-info"
          className="space-y-3"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setErrors({});
            save.mutate();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {text('generation', 'Generation', 100, 'e.g. 14th Gen')}
            {date('firstAvailable', 'First available')}
            {text('salesStatus', 'Sales status', 100, 'e.g. No longer sold')}
            {date('endOfSale', 'End of Sale')}
            {text('replacement', 'Replacement', 150, 'e.g. the model that replaces it')}
            <div className="space-y-1">
              <Label htmlFor="hm-category">Category</Label>
              <CategoryField id="hm-category" value={form.category} options={item.categories} onChange={(v) => set('category', v)} />
              {errors.category && <p className="text-xs text-sev-critical">{errors.category}</p>}
            </div>
            {date('referenceEosDate', 'EOS date (reference)', REFERENCE_HINT)}
          </div>
          <div className="space-y-1">
            <Label htmlFor="hm-notes">Notes</Label>
            <Textarea id="hm-notes" value={form.notes} maxLength={500} rows={2} onChange={(e) => set('notes', e.target.value)} placeholder="Source, e.g. vendor bulletin" />
          </div>
          {errors.model && <p className="text-xs text-sev-critical">{errors.model}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="hw-model-info" disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const ORIGIN_LABEL = { SEED: 'Demo data', MANUAL: null, IMPORT: null };

/** A model's page; `scope` is the reference it was opened from (EOS Hardware or Inventory → Hardware). */
export function HardwareModelDetailPage({ scope = 'eos' }) {
  const { modelKey } = useParams();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  const q = useQuery({ queryKey: ['hardware-models', 'model', scope, modelKey], queryFn: () => api.get(`/hardware-models/${encodeURIComponent(modelKey)}${hwScopeQuery(scope)}`) });
  const back = (
    <Link to={HW_MODEL_SCOPE[scope].path} className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" />
      Hardware model EOS
    </Link>
  );

  if (q.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  const m = q.data;
  if (q.error || !m) {
    return (
      <>
        {back}
        <ErrorState error={q.error ?? new Error('Model not found')} onRetry={() => q.refetch()} />
      </>
    );
  }

  const dated = (iso) => iso && <DateLine iso={iso} />;
  const changedBy = m.updatedBy ?? ORIGIN_LABEL[m.origin] ?? null;

  return (
    <>
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div className="min-w-0">
          <div className="mb-1.5 text-sm text-muted-foreground">Hardware model</div>
          <h1 className="break-words text-[22px] font-semibold leading-tight tracking-[-0.01em]">{m.model}</h1>
          <div className="mt-1 text-sm text-muted-foreground">
            {m.vendor ?? 'Vendor not set'}
            {m.category && <> · {m.category}</>}
          </div>
        </div>
        {can('records.edit') && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil />
            Edit information
          </Button>
        )}
      </div>

      <Panel title="Model information">
        <DefinitionColumns
          left={[
            { label: 'Generation', value: m.generation },
            { label: 'First available', value: m.firstAvailable && formatDate(m.firstAvailable) },
            { label: 'Sales status', value: m.salesStatus },
            { label: 'End of Sale', value: dated(m.endOfSale) },
            {
              label: 'End of Support',
              value: m.hasRecord ? <EndOfSupport m={m} /> : <span className="font-normal text-muted-foreground">No EOS Hardware record</span>,
              hint: 'The EOS HW Date on the EOS Hardware records of this model’s servers',
            },
            { label: 'EOS date (reference)', value: m.referenceEosDate && <DateLine iso={m.referenceEosDate} tag={<TypedTag />} />, hint: `Typed for this model. ${REFERENCE_HINT}` },
            { label: 'Replacement', value: m.replacement },
          ]}
          right={[
            { label: 'Vendor', value: m.vendor },
            { label: 'Category', value: m.category },
            { label: 'Notes', value: m.notes && <span className="whitespace-pre-line font-normal">{m.notes}</span> },
            {
              label: 'Last change',
              value: m.updatedAt && (
                <span className="font-normal">
                  <span className="num">{formatDateTime(m.updatedAt)}</span>
                  {changedBy && <span className="text-muted-foreground"> · {changedBy}</span>}
                </span>
              ),
            },
          ]}
        />
      </Panel>

      <Panel
        className="mt-4"
        title={`Servers (${m.servers.length})`}
        description={
          scope === 'inventory'
            ? 'Physical inventory servers with this model; one without an EOS Hardware record uses the reference EOS date.'
            : 'Physical inventory servers with this model that have an EOS Hardware record.'
        }
      >
        <ServerList servers={m.servers} />
      </Panel>

      {editing && <InformationDialog item={m} onClose={() => setEditing(false)} />}
    </>
  );
}
