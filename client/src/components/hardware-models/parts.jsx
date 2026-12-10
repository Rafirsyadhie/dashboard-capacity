import { AlertTriangle, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDate, formatNumber, formatRelativeDays } from '@/lib/format';
import { daysUntil } from '@/lib/inventory';
import { cn } from '@/lib/utils';

export const plural = (n, word) => `${formatNumber(n)} ${word}${n === 1 ? '' : 's'}`;

/** A date with the time left (or gone) under it; red once the date is reached. */
export function DateLine({ iso }) {
  const days = daysUntil(iso);
  return (
    <>
      <div className="num font-medium">{formatDate(iso)}</div>
      <div className={cn('num text-xs', days !== null && days < 0 ? 'text-sev-critical' : 'text-muted-foreground')}>{formatRelativeDays(days)}</div>
    </>
  );
}

/**
 * End of Support of a model: the EOS date on the EOS Hardware records of its servers. Several dates
 * are all shown, with a warning, so the team can see that the servers of one model differ.
 */
export function EndOfSupport({ m }) {
  const missing = m.serversWithoutDate > 0 && m.eosDates.length > 0 && <div className="text-xs text-muted-foreground">{plural(m.serversWithoutDate, 'server')} without a date</div>;
  if (m.eosDates.length === 0) return <span className="text-muted-foreground">No date</span>;
  if (m.eosDates.length === 1) {
    return (
      <div>
        <DateLine iso={m.eosDates[0]} />
        {missing}
      </div>
    );
  }
  return (
    <div>
      <div className="inline-flex items-center gap-1 font-medium text-sev-high">
        <AlertTriangle className="size-3.5" aria-hidden="true" />
        {m.eosDates.length} dates
      </div>
      <div className="num text-xs text-muted-foreground">{m.eosDates.map(formatDate).join(' · ')}</div>
      {missing}
    </div>
  );
}

const SERVER_COLUMNS = 'sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_7rem]';

/** One value of a server row. On a phone, where there is no header row, its label shows in front of it. */
function ServerField({ label, title, className, children }) {
  return (
    <div className={cn('flex min-w-0 items-baseline gap-2', className)}>
      <span className="w-24 shrink-0 text-muted-foreground sm:sr-only">{label}</span>
      <span className="min-w-0 truncate" title={title}>
        {children}
      </span>
    </div>
  );
}

export function ServerList({ servers }) {
  return (
    <div className="space-y-1.5">
      <div className="rounded-md border bg-muted/30 text-xs">
        <div aria-hidden="true" className={cn('hidden gap-x-4 border-b px-3 py-1.5 font-medium text-muted-foreground sm:grid', SERVER_COLUMNS)}>
          <span>IP Address</span>
          <span>Fullname</span>
          <span>Application</span>
          <span className="text-right">EOS HW Date</span>
        </div>
        <ul className="divide-y">
          {servers.map((s) => (
            <li key={`${s.inventoryId}-${s.recordId}`} className={cn('grid gap-x-4 gap-y-0.5 px-3 py-2', SERVER_COLUMNS)}>
              <ServerField label="IP Address">
                <Link to={`/inventory/${s.inventoryId}`} className="num font-medium text-primary hover:underline">
                  {s.ipAddress ?? '—'}
                </Link>
              </ServerField>
              <ServerField label="Fullname" title={s.hostname ?? undefined}>
                {s.hostname ?? <span className="text-muted-foreground">No fullname</span>}
              </ServerField>
              <ServerField label="Application" title={s.application ?? undefined}>
                <span className="text-muted-foreground">{s.application}</span>
              </ServerField>
              <ServerField label="EOS HW Date" className="sm:justify-end">
                <Link to={`/records/${s.recordId}`} className="num text-primary hover:underline">
                  {s.eosDate ? formatDate(s.eosDate) : 'No date'}
                </Link>
              </ServerField>
            </li>
          ))}
        </ul>
      </div>
      <p className="text-xs text-muted-foreground">Click an IP address to open the server in Inventory, or a date to open its EOS Hardware record.</p>
    </div>
  );
}

const NO_CATEGORY = '__none__';
const NEW_CATEGORY = '__new__';

/**
 * Category dropdown. The choices are the categories already used (nothing is built in); "New
 * category…" switches to a text box, and the new name becomes a choice once saved.
 */
export function CategoryField({ id, value, options, onChange }) {
  const [typing, setTyping] = useState(() => !!value && !options.includes(value));
  if (typing) {
    return (
      <div className="space-y-1">
        <Input id={id} value={value} maxLength={50} autoFocus onChange={(e) => onChange(e.target.value)} placeholder="e.g. Server, Storage" />
        {options.length > 0 && (
          <button
            type="button"
            className="text-xs text-primary hover:underline"
            onClick={() => {
              setTyping(false);
              if (!options.includes(value)) onChange('');
            }}
          >
            Choose from the list
          </button>
        )}
      </div>
    );
  }
  return (
    <Select
      value={value || NO_CATEGORY}
      onValueChange={(v) => {
        if (v === NEW_CATEGORY) {
          setTyping(true);
          onChange('');
        } else onChange(v === NO_CATEGORY ? '' : v);
      }}
    >
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_CATEGORY}>
          <span className="text-muted-foreground">No category</span>
        </SelectItem>
        {options.map((c) => (
          <SelectItem key={c} value={c}>
            {c}
          </SelectItem>
        ))}
        <SelectSeparator />
        <SelectItem value={NEW_CATEGORY}>
          <Plus /> New category…
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
