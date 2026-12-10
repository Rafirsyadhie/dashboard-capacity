import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, SearchX } from 'lucide-react';
import { Fragment } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { EmptyState, ErrorState } from './states';

// Solid colours for frozen cells, matching the translucent header and row-hover tints.
const STICKY_HEAD = 'sticky left-0 z-[2] bg-[color-mix(in_srgb,var(--muted)_60%,var(--card))] shadow-[inset_-1px_0_0_var(--border)]';
const STICKY_CELL = 'sticky left-0 z-[1] bg-card shadow-[inset_-1px_0_0_var(--border)]';
const STICKY_HOVER = 'group-hover:bg-[color-mix(in_srgb,var(--accent)_50%,var(--card))]';

/**
 * The tick column of a table with a bulk delete (2026-12-09; selection from useRowSelection). It is
 * frozen at the left, so a frozen first column moves right by its width (w-10).
 */
function selectColumn(selection, rows) {
  const onPage = rows ?? [];
  const ticked = onPage.filter((r) => selection.has(r)).length;
  const all = onPage.length > 0 && ticked === onPage.length ? true : ticked > 0 ? 'indeterminate' : false;
  return {
    key: '__select',
    sticky: true,
    headClassName: 'w-10 min-w-10 px-0 text-center',
    className: 'w-10 min-w-10 px-0 first:pl-0 text-center',
    skeleton: 'w-4 mx-auto',
    header: <Checkbox checked={all} disabled={!onPage.length} onCheckedChange={() => selection.setMany(onPage, all !== true)} aria-label="Select every row on this page" className="align-middle" />,
    cell: (row) => (
      <span onClick={(e) => e.stopPropagation()} className="mt-0.5 inline-flex">
        <Checkbox checked={selection.has(row)} onCheckedChange={() => selection.toggle(row)} aria-label="Select this row" />
      </span>
    ),
  };
}

/** `renderExpanded(row)`: content shown in a full-width row under the row, or null when it is closed. */
export function DataTable({ columns: baseColumns, rows, rowKey, loading, error, onRetry, sort, dir, onSort, onRowClick, empty, fetching, rowClassName, mobileCard, minWidth = 960, selection, renderExpanded }) {
  if (error && !rows) return <ErrorState error={error} onRetry={onRetry} />;
  const columns = selection ? [selectColumn(selection, rows), ...baseColumns.map((c) => (c.sticky ? { ...c, stickyOffset: true } : c))] : baseColumns;
  return (
    <div className="relative">
      {fetching && !loading && <div className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-primary/60" aria-hidden />}
      {mobileCard && (
        <ul className="divide-y md:hidden">
          {loading
            ? Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="space-y-2 p-3">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-40" />
                </li>
              ))
            : rows?.map((row) => (
                <li key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn('p-3', onRowClick && 'cursor-pointer active:bg-accent/60')}>
                  {mobileCard(row)}
                </li>
              ))}
        </ul>
      )}
      {/* relative: absolutely positioned content in cells (e.g. sr-only labels) stays inside the
          scroll box instead of widening the whole page. */}
      <div className={cn('relative overflow-x-auto scrollbar-thin', mobileCard && 'hidden md:block')}>
      <table className="w-full border-collapse text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b bg-muted/60 text-left">
            {columns.map((c) => {
              const active = c.sortKey && sort === c.sortKey;
              const ariaSort = active ? (dir === 'desc' ? 'descending' : 'ascending') : undefined;
              return (
                <th key={c.key} scope="col" aria-sort={ariaSort} className={cn('h-9 px-2.5 text-xs font-medium whitespace-nowrap text-muted-foreground', c.sticky && STICKY_HEAD, c.stickyOffset && 'left-10', c.headClassName)}>
                  {c.sortKey && onSort ? (
                    <button
                      type="button"
                      onClick={() => onSort(c.sortKey)}
                      className={cn('-mx-1 inline-flex items-center gap-1 rounded-sm px-1 py-0.5 text-left hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 outline-none', active && 'text-foreground')}
                    >
                      {c.header}
                      {active ? dir === 'desc' ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 10 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  {columns.map((c) => (
                    <td key={c.key} className={cn('px-3 py-3', c.sticky && STICKY_CELL, c.stickyOffset && 'left-10')}>
                      <Skeleton className={cn('h-4', c.skeleton ?? 'w-24')} />
                    </td>
                  ))}
                </tr>
              ))
            : rows?.map((row) => {
                const expanded = renderExpanded?.(row) ?? null;
                return (
                  <Fragment key={rowKey(row)}>
                    <tr
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={cn('group border-b align-top transition-colors last:border-0', expanded && 'border-b-0', onRowClick && 'cursor-pointer hover:bg-accent/50', selection?.has(row) && 'bg-accent/40', rowClassName?.(row))}
                    >
                      {columns.map((c) => (
                        <td key={c.key} className={cn('px-2.5 py-2.5 first:pl-3 last:pr-3', c.sticky && STICKY_CELL, c.stickyOffset && 'left-10', c.sticky && onRowClick && STICKY_HOVER, c.className)}>
                          {c.cell(row)}
                        </td>
                      ))}
                    </tr>
                    {expanded && (
                      <tr className="border-b last:border-0">
                        <td colSpan={columns.length} className="px-3 pt-0 pb-3">
                          {expanded}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
        </tbody>
      </table>
      </div>
      {!loading && rows && rows.length === 0 && (empty ?? <EmptyState icon={SearchX} title="No records match these filters" description="Adjust or clear the filters to see more records." />)}
    </div>
  );
}

export function Pagination({ page, pageSize, total, onPage, onPageSize, noun = 'records' }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2.5 text-sm text-muted-foreground">
      <span className="num">
        {from.toLocaleString('en-US')}–{to.toLocaleString('en-US')} of <span className="font-medium text-foreground">{total.toLocaleString('en-US')}</span> {noun}
      </span>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2">
          <span className="hidden sm:inline">Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSize(Number(v))}>
            <SelectTrigger size="sm" className="h-8 w-[72px] bg-card" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[25, 50, 100].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <span className="num">
          Page {page} of {pages.toLocaleString('en-US')}
        </span>
        <div className="flex gap-1">
          <Button variant="outline" size="icon-sm" className="bg-card" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon-sm" className="bg-card" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
