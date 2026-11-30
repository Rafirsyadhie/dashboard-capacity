import { PriorityBadge, StatusBadge } from '@/components/common/badges';
import type { DisplayStatus, Priority } from '@/lib/format';

/**
 * Priority and follow-up status a record or finding had when a team note was written
 * (added 2026-11-27). Older notes have neither and show nothing.
 */
export function NoteSnapshot({ priority, status, patching = false }: { priority: Priority | null; status: DisplayStatus | 'UNMAPPED' | null; patching?: boolean }) {
  if (!priority && !status) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5" title="Priority and status when this note was written">
      {priority && <PriorityBadge priority={priority} />}
      {status && <StatusBadge status={status} patching={patching} />}
    </span>
  );
}
