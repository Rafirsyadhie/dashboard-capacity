import { AlertTriangle, FileUp, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-5">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs text-muted-foreground">{eyebrow}</div>}
        <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.01em] text-foreground">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }: { icon?: LucideIcon; title: string; description?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {Icon && <Icon className="mb-3 size-8 text-muted-foreground/60" strokeWidth={1.5} />}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * Shown when there are no EOS records at all yet (e.g. right after the demo data was cleared).
 * On an EOS page, `onImport` opens that page's import; elsewhere it links to the EOS pages.
 */
export function NoDataYet({ what = 'EOS records', className, onImport }: { what?: string; className?: string; onImport?: () => void }) {
  const { can } = useAuth();
  const canImport = can('import.run');
  return (
    <EmptyState
      icon={FileUp}
      title={`No ${what} yet`}
      description={
        canImport
          ? onImport
            ? 'Import the sheet to start monitoring. Every row is checked before anything is saved.'
            : 'Import the EOS workbook sheets with the Import button on each EOS page (Operating System, DB and Hardware). Every row is checked before anything is saved.'
          : 'The Capacity Management team has not imported the EOS data yet.'
      }
      action={
        canImport ? (
          onImport ? (
            <Button onClick={onImport}>
              <FileUp />
              Import
            </Button>
          ) : (
            <Button asChild>
              <Link to="/monitoring/os">Open EOS Operating System</Link>
            </Button>
          )
        ) : undefined
      }
      className={className}
    />
  );
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <AlertTriangle className="mb-3 size-7 text-sev-critical" strokeWidth={1.75} />
      <p className="text-sm font-medium">Could not load this data</p>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** A titled panel. Shape rule: panels use the 8px radius (rounded-lg). */
export function Panel({ title, description, actions, children, className, bodyClassName, id }: {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn('rounded-lg border bg-card', className)}>
      {(title || actions) && (
        <header className="flex items-start justify-between gap-4 border-b px-4 py-3">
          <div className="min-w-0">
            {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
      )}
      <div className={cn('p-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export type DefinitionItem = { label: ReactNode; value: ReactNode; hint?: string };

/**
 * Label/value rows in the "Label : Value" form layout: grey labels, a colon lined up in
 * one column, then the value in darker, heavier type. Each row has a hairline under it
 * and lights up on hover. The colon is CSS, so it is never copied with a value.
 */
export function DefinitionList({ items, className }: { items: DefinitionItem[]; className?: string }) {
  return (
    <dl className={cn('text-sm', className)}>
      {items.map((it, i) => (
        <div key={i} className="-mx-2 grid grid-cols-[10rem_minmax(0,1fr)] items-baseline gap-x-3 border-b border-border/70 px-2 py-2 transition-colors last:border-b-0 hover:bg-muted">
          <dt className="relative pr-3 text-[13px] text-muted-foreground after:absolute after:right-0 after:top-0 after:content-[':']" title={it.hint}>
            {it.label}
          </dt>
          <dd className="min-w-0 break-words font-medium text-foreground">
            {it.value === null || it.value === undefined || it.value === '' ? <span className="font-normal text-muted-foreground">—</span> : it.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Two DefinitionLists side by side on wide screens, split by a vertical rule so a row is never read across both. */
export function DefinitionColumns({ left, right }: { left: DefinitionItem[]; right: DefinitionItem[] }) {
  return (
    <div className="grid lg:grid-cols-2">
      <DefinitionList items={left} className="lg:pr-6" />
      <DefinitionList items={right} className="border-t border-border/70 lg:border-l lg:border-t-0 lg:pl-6" />
    </div>
  );
}
