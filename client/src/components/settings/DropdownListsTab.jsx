import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { ErrorState, Panel } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { api, ApiError, errorMessage, formErrorMessage } from '@/lib/api';
import { countsAsLabel, normValue, useDropdowns } from '@/lib/dropdowns';
import { cn } from '@/lib/utils';

const rowsText = (n) => `${n} row${n === 1 ? '' : 's'}`;
/** What a value that is not in the list shows as. */
const notInListAs = (list) => (list.field === 'Status' ? 'Unmapped status' : 'Undecided');
/** The choice or blank word a word already belongs to, case and spacing ignored. */
function wordOwner(list, word) {
  const k = normValue(word);
  const option = list.options.find((o) => normValue(o.label) === k || o.aliases.some((a) => normValue(a.value) === k));
  if (option) return `already read as ${option.label}`;
  if (list.blank.some((b) => normValue(b.value) === k)) return 'already read as blank';
  return null;
}

const CAPTION = {
  EOS_STATUS: 'Choices for Summary Status; Done is saved with the Tindak Lanjut, as in “Done Upgrade”.',
  EOS_TINDAK_LANJUT: 'Choices for Tindak Lanjut; each counts as Upgrade, Manage or Terminate in the recommendations.',
  PATCHING_STATUS: 'Choices for Status; Done is saved with the Tindak Lanjut, as in “Done Patch”.',
  PATCHING_TINDAK_LANJUT: 'Choices for Tindak Lanjut.',
};

/** Where "View rows" opens the rows whose value is not in the list. */
const ROW_LINKS = {
  EOS_STATUS: ['OS', 'DB', 'HW'].map((c) => ({ label: c, to: `/monitoring/${c.toLowerCase()}?notInList=summaryStatus` })),
  EOS_TINDAK_LANJUT: ['OS', 'DB', 'HW'].map((c) => ({ label: c, to: `/monitoring/${c.toLowerCase()}?notInList=tindakLanjut` })),
  PATCHING_STATUS: [{ label: 'View rows', to: '/monitoring/patching?notInList=status' }],
  PATCHING_TINDAK_LANJUT: [{ label: 'View rows', to: '/monitoring/patching?notInList=tindakLanjut' }],
};

function useListChange() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ method, path, body }) => api[method](path, body),
    onSuccess: async (r, v) => {
      await qc.invalidateQueries();
      toast.success(r?.rowsUpdated ? `${v.done}; ${rowsText(r.rowsUpdated)} updated` : v.done);
      v.after?.();
    },
    onError: (e, v) => {
      if (v.onFieldErrors && e instanceof ApiError && Array.isArray(e.details)) v.onFieldErrors(Object.fromEntries(e.details.map((d) => [d.path, d.message])));
      toast.error(v.onFieldErrors ? formErrorMessage(e) : errorMessage(e));
    },
  });
}

function CountsAsSelect({ list, value, onChange, id }) {
  return (
    <Select value={value ?? ''} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder="Choose" />
      </SelectTrigger>
      <SelectContent>
        {list.countsAs.map((s) => (
          <SelectItem key={s} value={s}>
            {countsAsLabel(list.key, s)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Add or edit a choice: its name, what it counts as and its "also read as" words. */
function OptionDialog({ list, option, onClose }) {
  const [label, setLabel] = useState(option?.label ?? '');
  const [countsAs, setCountsAs] = useState(option?.countsAs ?? null);
  const [aliases, setAliases] = useState((option?.aliases ?? []).map((a) => a.value).join('\n'));
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const change = useListChange();
  const renamed = option && label.trim() && label.trim() !== option.label;
  const words = aliases.split('\n').map((a) => a.trim()).filter(Boolean);
  // Words taken out of "Also read as": files that still use them show as Not in list after the next import.
  const removed = (option?.aliases ?? []).filter((a) => !words.some((w) => normValue(w) === normValue(a.value)) && normValue(a.value) !== normValue(label));
  const save = (e) => {
    e?.preventDefault();
    if (removed.length && !confirming) {
      setConfirming(true);
      return;
    }
    setErrors({});
    const body = { label, aliases: words, ...(list.countsAs ? { countsAs } : {}) };
    change.mutate({
      method: option ? 'patch' : 'post',
      path: option ? `/settings/dropdowns/options/${option.id}` : `/settings/dropdowns/${list.key}/options`,
      body,
      done: option ? 'Choice saved' : 'Choice added',
      after: onClose,
      onFieldErrors: (e) => {
        setConfirming(false);
        setErrors(e);
      },
    });
  };
  if (confirming) {
    return (
      <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Remove {removed.length === 1 ? `“${removed[0].value}”` : `${removed.length} words`} from “{option.label}”?
            </DialogTitle>
            <DialogDescription>
              Rows keep their value; a file that still says {removed.length === 1 ? 'it' : 'one of them'} shows as Not in list ({notInListAs(list)}) after the next import.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-1 text-sm">
            {removed.map((a) => (
              <li key={a.id} className="flex items-baseline justify-between gap-3">
                <span className="rounded-sm border bg-muted/40 px-1.5 py-0.5 text-xs">{a.value}</span>
                <span className="text-xs text-muted-foreground">{a.originalRows ? `in ${a.originalRows} imported row${a.originalRows === 1 ? '' : 's'}` : 'not in any imported row'}</span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={change.isPending}>
              Back
            </Button>
            <Button variant="destructive" onClick={() => save()} disabled={change.isPending}>
              {change.isPending && <Loader2 className="animate-spin" />}
              Remove and save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{option ? `Edit “${option.label}”` : `Add a ${list.field} choice`}</DialogTitle>
          <DialogDescription>{option ? 'Rows using this choice follow the change.' : 'It shows in the dropdown right away.'}</DialogDescription>
        </DialogHeader>
        <form id="dd-option" onSubmit={save} className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="dd-label" required>
              Name
            </Label>
            <Input id="dd-label" value={label} maxLength={100} onChange={(e) => setLabel(e.target.value)} aria-invalid={!!errors.label || undefined} autoFocus />
            {errors.label && <p className="text-xs text-sev-critical">{errors.label}</p>}
            {renamed && option.rows > 0 && <p className="text-xs text-muted-foreground">{rowsText(option.rows)} will show the new name; the old name stays readable.</p>}
          </div>
          {list.countsAs && (
            <div className="space-y-1">
              <Label htmlFor="dd-counts" required>
                Counts as
              </Label>
              <CountsAsSelect id="dd-counts" list={list} value={countsAs} onChange={setCountsAs} />
              {errors.countsAs && <p className="text-xs text-sev-critical">{errors.countsAs}</p>}
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor="dd-aliases">Also read as</Label>
            <Textarea id="dd-aliases" rows={3} value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="One per line, e.g. 2. Done" />
            <p className="text-xs text-muted-foreground">Other wording in imported files that means this choice.</p>
          </div>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="dd-option" disabled={change.isPending || !label.trim() || (list.countsAs && !countsAs)}>
            {change.isPending && <Loader2 className="animate-spin" />}
            {option ? 'Save' : 'Add choice'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const BLANK = '__blank__';

/** Delete a choice; rows using it first get a replacement (another choice or blank). */
function DeleteDialog({ list, option, onClose }) {
  const [replacement, setReplacement] = useState('');
  const change = useListChange();
  const lastOfKind = list.required?.includes(option.countsAs) && list.options.filter((o) => o.countsAs === option.countsAs).length === 1;
  const others = list.options.filter((o) => o.id !== option.id);
  const used = option.rows > 0;
  const remove = () =>
    change.mutate({
      method: 'delete',
      path: `/settings/dropdowns/options/${option.id}`,
      body: !used && !replacement ? {} : replacement === BLANK ? { blank: true } : { replacementId: Number(replacement) },
      done: `“${option.label}” deleted`,
      after: onClose,
    });
  return (
    <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete “{option.label}”?</DialogTitle>
          <DialogDescription>
            {lastOfKind
              ? `It is the only choice that counts as ${countsAsLabel(list.key, option.countsAs)}, so it cannot be deleted. Rename it instead.`
              : used
                ? `${rowsText(option.rows)} use it. Choose what they become; its name and words then read as that choice.`
                : 'No row uses it. It is removed from the dropdown.'}
          </DialogDescription>
        </DialogHeader>
        {!lastOfKind && used && (
          <div className="space-y-1">
            <Label htmlFor="dd-replace">Replace with</Label>
            <Select value={replacement} onValueChange={setReplacement}>
              <SelectTrigger id="dd-replace" className="w-full">
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                {others.map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.label}
                  </SelectItem>
                ))}
                <SelectItem value={BLANK}>(blank)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            {lastOfKind ? 'Close' : 'Cancel'}
          </Button>
          {!lastOfKind && (
            <Button variant="destructive" onClick={remove} disabled={change.isPending || (used && !replacement)}>
              {change.isPending && <Loader2 className="animate-spin" />}
              {used ? `Delete and update ${rowsText(option.rows)}` : 'Delete'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Stop reading a word as blank: asks first (a word removed by mistake on 2026-12-10). */
function RemoveBlankDialog({ list, word, onClose }) {
  const change = useListChange();
  const remove = () => change.mutate({ method: 'delete', path: `/settings/dropdowns/aliases/${word.id}`, done: `“${word.value}” no longer reads as blank`, after: onClose });
  const shownAs = notInListAs(list);
  return (
    <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Stop reading “{word.value}” as blank?</DialogTitle>
          <DialogDescription>
            Rows are not changed; from now on “{word.value}” is kept as written and shows as Not in list ({shownAs}).
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={remove} disabled={change.isPending}>
            {change.isPending && <Loader2 className="animate-spin" />}
            Stop reading as blank
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Add a word read as blank: rows holding it become blank, and later imports read it as blank. */
function AddBlankWordDialog({ list, onClose }) {
  const [word, setWord] = useState('');
  const [errors, setErrors] = useState({});
  const change = useListChange();
  const value = word.replace(/\s+/g, ' ').trim();
  const taken = value ? wordOwner(list, value) : null;
  const rows = value ? (list.notInList.find((v) => normValue(v.value) === normValue(value))?.rows ?? 0) : 0;
  const add = (e) => {
    e.preventDefault();
    setErrors({});
    change.mutate({
      method: 'post',
      path: `/settings/dropdowns/${list.key}/values`,
      body: { value, optionId: null },
      done: `“${value}” now reads as blank`,
      after: onClose,
      onFieldErrors: (e2) => setErrors({ word: e2.label ?? e2.value ?? Object.values(e2)[0] }),
    });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add a word read as blank</DialogTitle>
          <DialogDescription>A value with this word counts as {list.field === 'Status' ? 'Not started' : 'Undecided'}, in files and forms.</DialogDescription>
        </DialogHeader>
        <form id="dd-blank-add" onSubmit={add} className="space-y-1">
          <Label htmlFor="dd-blank-word" required>
            Word
          </Label>
          <Input id="dd-blank-word" value={word} maxLength={100} onChange={(e) => setWord(e.target.value)} placeholder="e.g. N/A" aria-invalid={!!(taken || errors.word) || undefined} autoFocus />
          {taken || errors.word ? (
            <p className="text-xs text-sev-critical">{taken ? `“${value}” is ${taken}.` : errors.word}</p>
          ) : (
            value && <p className="text-xs text-muted-foreground">{rows ? `${rowsText(rows)} hold “${value}”; they become blank.` : `No row holds “${value}” now.`}</p>
          )}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="dd-blank-add" disabled={change.isPending || !value || !!taken}>
            {change.isPending && <Loader2 className="animate-spin" />}
            {rows ? `Add and update ${rowsText(rows)}` : 'Add word'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** A word read as blank: read it as a choice or a new choice instead, or stop reading it as blank. */
function BlankWordDialog({ list, word, onClose }) {
  const [how, setHow] = useState('choice');
  const [optionId, setOptionId] = useState('');
  const [countsAs, setCountsAs] = useState(null);
  const change = useListChange();
  const target = how === 'choice' ? list.options.find((o) => String(o.id) === optionId)?.label : how === 'new' ? `a new choice “${word.value}”` : null;
  const apply = () => {
    if (how === 'stop') {
      change.mutate({ method: 'delete', path: `/settings/dropdowns/aliases/${word.id}`, done: `“${word.value}” no longer reads as blank`, after: onClose });
      return;
    }
    change.mutate({
      method: 'patch',
      path: `/settings/dropdowns/aliases/${word.id}`,
      body: how === 'new' ? { newChoice: true, ...(list.countsAs ? { countsAs } : {}) } : { optionId: Number(optionId) },
      done: how === 'new' ? `“${word.value}” added as a choice` : `“${word.value}” now reads as ${target}`,
      after: onClose,
    });
  };
  const ready = how === 'stop' || (how === 'choice' && optionId) || (how === 'new' && (!list.countsAs || countsAs));
  const radio = (value, text) => (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name="dd-blank" value={value} checked={how === value} onChange={() => setHow(value)} className="size-4 accent-primary" />
      {text}
    </label>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change “{word.value}”</DialogTitle>
          <DialogDescription>It is read as blank now.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {radio('choice', 'Read it as an existing choice')}
          {how === 'choice' && (
            <Select value={optionId} onValueChange={setOptionId}>
              <SelectTrigger className="ml-6 w-[calc(100%-1.5rem)]" aria-label="Choice">
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                {list.options.map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {radio('new', 'Add it as a new choice')}
          {how === 'new' && list.countsAs && (
            <div className="ml-6 space-y-1">
              <Label htmlFor="dd-blank-counts">Counts as</Label>
              <CountsAsSelect id="dd-blank-counts" list={list} value={countsAs} onChange={setCountsAs} />
            </div>
          )}
          {radio('stop', 'Stop reading it as blank')}
          <p className="text-xs text-muted-foreground">
            {how === 'stop'
              ? `Rows are not changed; from now on “${word.value}” is kept as written and shows as Not in list (${notInListAs(list)}).`
              : `Rows that are blank now stay blank; the next import reads “${word.value}” as ${target ?? 'that choice'}.`}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button variant={how === 'stop' ? 'destructive' : 'default'} onClick={apply} disabled={change.isPending || !ready}>
            {change.isPending && <Loader2 className="animate-spin" />}
            {how === 'stop' ? 'Stop reading as blank' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Fix a value that is not in the list: read it as a choice, add it as a new choice, or read it as blank. */
function FixDialog({ list, item, onClose }) {
  const [how, setHow] = useState('choice');
  const [optionId, setOptionId] = useState('');
  const [countsAs, setCountsAs] = useState(null);
  const change = useListChange();
  const apply = () => {
    if (how === 'new') {
      change.mutate({ method: 'post', path: `/settings/dropdowns/${list.key}/options`, body: { label: item.value, ...(list.countsAs ? { countsAs } : {}) }, done: `“${item.value}” added as a choice`, after: onClose });
    } else {
      change.mutate({
        method: 'post',
        path: `/settings/dropdowns/${list.key}/values`,
        body: { value: item.value, optionId: how === 'blank' ? null : Number(optionId) },
        done: how === 'blank' ? `“${item.value}” now reads as blank` : `“${item.value}” now reads as ${list.options.find((o) => String(o.id) === optionId)?.label}`,
        after: onClose,
      });
    }
  };
  const ready = how === 'blank' || (how === 'choice' && optionId) || (how === 'new' && (!list.countsAs || countsAs));
  const radio = (value, text) => (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="radio" name="dd-fix" value={value} checked={how === value} onChange={() => setHow(value)} className="size-4 accent-primary" />
      {text}
    </label>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && !change.isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Fix “{item.value}”</DialogTitle>
          <DialogDescription>{rowsText(item.rows)} hold this value. Later imports read it the same way.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {radio('choice', 'Same as an existing choice')}
          {how === 'choice' && (
            <Select value={optionId} onValueChange={setOptionId}>
              <SelectTrigger className="ml-6 w-[calc(100%-1.5rem)]" aria-label="Choice">
                <SelectValue placeholder="Choose" />
              </SelectTrigger>
              <SelectContent>
                {list.options.map((o) => (
                  <SelectItem key={o.id} value={String(o.id)}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {radio('new', 'Add it as a new choice')}
          {how === 'new' && list.countsAs && (
            <div className="ml-6 space-y-1">
              <Label htmlFor="dd-fix-counts">Counts as</Label>
              <CountsAsSelect id="dd-fix-counts" list={list} value={countsAs} onChange={setCountsAs} />
            </div>
          )}
          {radio('blank', 'Read it as blank')}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button onClick={apply} disabled={change.isPending || !ready}>
            {change.isPending && <Loader2 className="animate-spin" />}
            Apply to {rowsText(item.rows)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ListPanel({ list }) {
  const [dialog, setDialog] = useState(null);
  const change = useListChange();
  const move = (i, d) => {
    const ids = list.options.map((o) => o.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    change.mutate({ method: 'post', path: `/settings/dropdowns/${list.key}/order`, body: { ids }, done: 'Order saved' });
  };
  const close = () => setDialog(null);
  return (
    <Panel
      title={list.field === 'Status' && list.module === 'EOS' ? 'Summary Status' : list.field}
      description={CAPTION[list.key]}
      bodyClassName="p-0"
      actions={
        <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'option' })}>
          <Plus />
          Add choice
        </Button>
      }
    >
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="px-4 py-2 font-medium">Choice</th>
            {list.countsAs && <th className="px-4 py-2 font-medium">Counts as</th>}
            <th className="px-4 py-2 font-medium">Also read as</th>
            <th className="px-4 py-2 text-right font-medium">Rows</th>
            <th className="w-40" />
          </tr>
        </thead>
        <tbody>
          {list.options.map((o, i) => (
            <tr key={o.id} className="border-b last:border-0">
              <td className="px-4 py-1.5 font-medium">{o.label}</td>
              {list.countsAs && <td className="px-4 py-1.5">{countsAsLabel(list.key, o.countsAs)}</td>}
              <td className="px-4 py-1.5">
                {o.aliases.length ? (
                  <div className="flex flex-wrap gap-1">
                    {o.aliases.map((a) => (
                      <span key={a.id} className="rounded-sm border bg-muted/40 px-1.5 py-0.5 text-xs">
                        {a.value}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="num px-4 py-1.5 text-right text-muted-foreground">{o.rows}</td>
              <td className="px-2 py-1 text-right whitespace-nowrap">
                <Button variant="ghost" size="icon-sm" aria-label={`Move ${o.label} up`} disabled={i === 0 || change.isPending} onClick={() => move(i, -1)}>
                  <ArrowUp className="text-muted-foreground" />
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Move ${o.label} down`} disabled={i === list.options.length - 1 || change.isPending} onClick={() => move(i, 1)}>
                  <ArrowDown className="text-muted-foreground" />
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${o.label}`} onClick={() => setDialog({ kind: 'option', option: o })}>
                  <Pencil className="text-muted-foreground" />
                </Button>
                <Button variant="ghost" size="icon-sm" aria-label={`Delete ${o.label}`} onClick={() => setDialog({ kind: 'delete', option: o })}>
                  <Trash2 className="text-muted-foreground" />
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {list.notInList.length > 0 && (
        <div className="space-y-2 border-t bg-st-unmapped-soft/50 px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-xs font-semibold text-st-unmapped">Not in list</h3>
            <span className="text-xs text-muted-foreground">
              {ROW_LINKS[list.key].map((l, i) => (
                <span key={l.to}>
                  {i > 0 && ' · '}
                  <Link to={l.to} className="underline-offset-2 hover:underline">
                    {ROW_LINKS[list.key].length > 1 ? `View rows in ${l.label}` : l.label}
                  </Link>
                </span>
              ))}
            </span>
          </div>
          {list.notInList.map((item) => (
            <div key={item.value} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-sm border bg-card px-1.5 py-0.5 font-mono text-xs">{item.value}</span>
              <span className="text-xs text-muted-foreground">{rowsText(item.rows)}</span>
              <Button size="xs" variant="outline" className="bg-card" onClick={() => setDialog({ kind: 'fix', item })}>
                Fix
              </Button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 border-t px-4 py-2.5 text-xs">
        <span className="text-muted-foreground">Read as blank:</span>
        {list.blank.length === 0 && <span className="text-muted-foreground">none</span>}
        {list.blank.map((b) => (
          <span key={b.id} className="inline-flex items-center gap-0.5 rounded-sm border bg-muted/40 py-0.5 pr-0.5 pl-0.5">
            <button
              type="button"
              className="rounded-sm px-1 underline-offset-2 hover:underline"
              title="Read it as a choice instead, or stop reading it as blank"
              aria-label={`Change ${b.value}`}
              onClick={() => setDialog({ kind: 'blankWord', word: b })}
            >
              {b.value}
            </button>
            <button
              type="button"
              className="rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              aria-label={`Stop reading ${b.value} as blank`}
              disabled={change.isPending}
              onClick={() => setDialog({ kind: 'blank', word: b })}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <Button size="xs" variant="ghost" className="text-muted-foreground" onClick={() => setDialog({ kind: 'blankAdd' })}>
          <Plus />
          Add word
        </Button>
      </div>

      {dialog?.kind === 'option' && <OptionDialog list={list} option={dialog.option} onClose={close} />}
      {dialog?.kind === 'delete' && <DeleteDialog list={list} option={dialog.option} onClose={close} />}
      {dialog?.kind === 'fix' && <FixDialog list={list} item={dialog.item} onClose={close} />}
      {dialog?.kind === 'blank' && <RemoveBlankDialog list={list} word={dialog.word} onClose={close} />}
      {dialog?.kind === 'blankWord' && <BlankWordDialog list={list} word={dialog.word} onClose={close} />}
      {dialog?.kind === 'blankAdd' && <AddBlankWordDialog list={list} onClose={close} />}
    </Panel>
  );
}

/** Settings → Dropdown lists: Status and Tindak Lanjut choices for EOS and Patching (2026-12-09). */
export function DropdownListsTab({ type, onTypeChange }) {
  const q = useDropdowns();
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <p className="p-4 text-sm text-muted-foreground">Loading…</p>;
  const lists = q.data;
  const notIn = (m) => Object.values(lists).filter((l) => l.module === m).reduce((n, l) => n + l.notInList.length, 0);
  const tab = (value, text) => (
    <TabsTrigger value={value} className="flex-none px-3">
      {text}
      {notIn(value.toUpperCase()) > 0 && (
        <span className={cn('num ml-1.5 rounded-full bg-st-unmapped-soft px-1.5 text-[11px] font-medium text-st-unmapped')} title="Values not in the list">
          {notIn(value.toUpperCase())}
        </span>
      )}
    </TabsTrigger>
  );
  return (
    <Tabs value={type} onValueChange={onTypeChange}>
      <TabsList variant="line" className="mb-5 w-full justify-start border-b pb-1" aria-label="Dropdown lists">
        {tab('eos', 'EOS')}
        {tab('patching', 'Patching')}
      </TabsList>
      <TabsContent value="eos" className="space-y-5">
        <ListPanel list={lists.EOS_STATUS} />
        <ListPanel list={lists.EOS_TINDAK_LANJUT} />
      </TabsContent>
      <TabsContent value="patching" className="space-y-5">
        <ListPanel list={lists.PATCHING_STATUS} />
        <ListPanel list={lists.PATCHING_TINDAK_LANJUT} />
      </TabsContent>
    </Tabs>
  );
}
