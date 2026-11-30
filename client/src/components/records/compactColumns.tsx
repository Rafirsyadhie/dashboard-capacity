import { Pencil } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { PriorityBadge, StatusBadge } from '@/components/common/badges';
import type { Column } from '@/components/common/DataTable';
import { Term } from '@/components/common/Term';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { formatDate, formatRelativeDays, type Category } from '@/lib/format';
import { daysUntil } from '@/lib/inventory';
import type { RecordRow } from '@/lib/types';
import { cn } from '@/lib/utils';

/*
 * The Compact table of the EOS pages (summary columns,
 * two-line cells, badges, relative dates, an Update button), with Priority (and the EOS date)
 * first, the IP address and what the record is (OS / Database / Hardware). No Tindak Lanjut
 * and no Escalation column.
 */

const dash = <span className="text-muted-foreground">—</span>;
const join = (...v: (string | null | undefined)[]) => v.filter(Boolean).join(' · ');

/** Name of the record and what is shown under it, per sheet. */
function subject(r: RecordRow): { primary: string; secondary: string } {
  const ip = r.ipAddressNormalized ?? r.ipAddress;
  if (r.category === 'OS') return { primary: r.sheet.hostname || r.assetName || ip || `Record #${r.id}`, secondary: join(r.application, r.systemEnvironment) };
  const sn = r.category === 'HW' && r.serialNumber ? `S/N ${r.serialNumber}` : null;
  return { primary: r.application || r.assetName || ip || `Record #${r.id}`, secondary: join(sn, r.criticality, r.systemEnvironment) };
}

/** What the record is: the OS, the database or the hardware. */
function kind(r: RecordRow): string | null {
  if (r.category === 'OS') return r.osName;
  if (r.category === 'DB') return r.dbName || join(r.dbTechnology, r.dbVersion) || null;
  return join(r.hardwareVendor, r.hardwareModel) || null;
}

const KIND_HEADER: Record<Category, { label: string; sortKey: string }> = {
  OS: { label: 'OS', sortKey: 'osNormalized' },
  DB: { label: 'Database', sortKey: 'dbName' },
  HW: { label: 'Hardware', sortKey: 'hardwareModel' },
};
const SUBJECT_HEADER: Record<Category, { label: string; sortKey: string }> = {
  OS: { label: 'Server', sortKey: 'assetName' },
  DB: { label: 'Application', sortKey: 'application' },
  HW: { label: 'Application', sortKey: 'application' },
};

function TwoLines({ primary, secondary, width, mono }: { primary: ReactNode; secondary?: ReactNode; width: string; mono?: boolean }) {
  return (
    <div className={cn('min-w-0', width)}>
      <div className={cn('truncate', mono && 'font-mono text-[13px] leading-5')}>{primary}</div>
      {secondary ? <div className="truncate text-xs text-muted-foreground">{secondary}</div> : null}
    </div>
  );
}

/** EOS OS: OS and its version in two columns (decided 2026-11-25). */
function osColumns(head: string): Column<RecordRow>[] {
  return [
    {
      key: 'osName',
      header: 'OS',
      sortKey: 'osName',
      headClassName: head,
      skeleton: 'w-32',
      cell: (r) =>
        r.osName ? (
          <div className="min-w-[90px] max-w-[125px] leading-snug" title={r.osName}>
            {r.osName}
          </div>
        ) : (
          dash
        ),
    },
    {
      key: 'osVersion',
      header: 'Version',
      sortKey: 'osVersion',
      headClassName: head,
      skeleton: 'w-12',
      cell: (r) => (r.osVersion ? <span className="whitespace-nowrap">{r.osVersion}</span> : dash),
    },
  ];
}

export function compactRecordColumns(category: Category, opts: { from: string; canUpdate: boolean; onUpdate: (r: RecordRow) => void }): Column<RecordRow>[] {
  const head = 'align-bottom pb-2';
  const columns: Column<RecordRow>[] = [
    {
      // Priority with the EOS date underneath.
      key: 'priority',
      header: 'Priority',
      sortKey: 'priority',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) => (
        <div className="whitespace-nowrap">
          <span title={r.score !== null ? `Score ${r.score}` : undefined}>
            <PriorityBadge priority={r.priority} />
          </span>
          <div className={cn('num mt-0.5 text-xs', r.daysToEos !== null && r.daysToEos < 0 ? 'text-sev-critical' : 'text-muted-foreground')} title={r.eosDate ? formatRelativeDays(r.daysToEos) : undefined}>
            {r.eosDate ? `EOS ${formatDate(r.eosDate)}` : 'No EOS date'}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: SUBJECT_HEADER[category].label,
      sortKey: SUBJECT_HEADER[category].sortKey,
      headClassName: head,
      skeleton: 'w-40',
      cell: (r) => {
        const s = subject(r);
        return (
          <div className="min-w-0 max-w-[120px]">
            <Link
              to={`/records/${r.id}`}
              state={{ from: opts.from }}
              onClick={(e) => e.stopPropagation()}
              title={s.primary}
              className="block truncate rounded-sm font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/50"
            >
              {s.primary}
            </Link>
            {s.secondary && <div className="truncate text-xs text-muted-foreground" title={s.secondary}>{s.secondary}</div>}
          </div>
        );
      },
    },
    {
      key: 'ip',
      header: 'IP address',
      sortKey: 'ipAddress',
      headClassName: head,
      skeleton: 'w-24',
      cell: (r) => {
        const ip = r.ipAddressNormalized ?? r.ipAddress;
        return ip ? <span className="whitespace-nowrap font-mono text-[13px] leading-5">{ip}</span> : dash;
      },
    },
    ...(category === 'OS' ? osColumns(head) : []),
    {
      key: 'kind',
      header: KIND_HEADER[category].label,
      sortKey: KIND_HEADER[category].sortKey,
      headClassName: head,
      skeleton: 'w-32',
      cell: (r) => {
        const k = kind(r);
        return k ? (
          <div className="min-w-0 max-w-[170px] truncate" title={k}>
            {k}
          </div>
        ) : (
          dash
        );
      },
    },
    {
      // Timeline (the follow-up target date) with how far away it is.
      key: 'target',
      header: <Term term="Timeline">Timeline</Term>,
      sortKey: 'targetDate',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) => (
        <div className="whitespace-nowrap">
          <div className="num">{formatDate(r.targetDate)}</div>
          <div className={cn('num text-xs', r.displayStatus === 'OVERDUE' ? 'text-st-overdue' : 'text-muted-foreground')}>{r.targetDate ? formatRelativeDays(daysUntil(r.targetDate)) : 'Not set'}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      sortKey: 'actionStatus',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) => (
        <div>
          <StatusBadge status={r.displayStatus} />
          {r.sourceStatus && <div className="mt-0.5 max-w-[115px] truncate text-[11px] text-muted-foreground" title={r.sourceStatus}>Workbook: “{r.sourceStatus}”</div>}
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      headClassName: head,
      skeleton: 'w-20',
      cell: (r) =>
        r.actionId === null ? (
          dash
        ) : (
          <div className="flex w-[72px] items-center gap-1.5">
            <Progress value={r.progressPercent ?? 0} className="h-1.5" aria-label="Progress" />
            <span className="num w-8 text-right text-xs text-muted-foreground">{r.progressPercent ?? 0}%</span>
          </div>
        ),
    },
    {
      key: 'pic',
      header: 'PIC',
      sortKey: 'pic',
      headClassName: head,
      skeleton: 'w-24',
      cell: (r) => (r.pic || r.supportGroup ? <TwoLines primary={r.pic ?? '—'} secondary={r.supportGroup} width="max-w-[115px]" /> : dash),
    },
    {
      key: 'update',
      header: <span className="sr-only">Update</span>,
      headClassName: head,
      cell: (r) =>
        opts.canUpdate && r.actionId !== null ? (
          <Button
            variant="outline"
            size="xs"
            onClick={(e) => {
              e.stopPropagation();
              opts.onUpdate(r);
            }}
          >
            <Pencil />
            Update
          </Button>
        ) : null,
    },
  ];
  return category === 'OS' ? columns.filter((c) => c.key !== 'kind') : columns;
}
