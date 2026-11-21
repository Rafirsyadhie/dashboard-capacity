import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ChevronDown, Download, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Pagination } from '@/components/common/DataTable';
import { MultiSelect } from '@/components/common/MultiSelect';
import { EmptyState, ErrorState, PageHeader } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { api, download, errorMessage, toQuery } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

interface AuditItem {
  id: number;
  username: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  ipAddress: string | null;
  createdAt: string;
  changes: { id: number; fieldName: string; oldValue: string | null; newValue: string | null }[];
}
interface AuditData {
  total: number;
  items: AuditItem[];
  actions: { action: string; count: number }[];
  users: { id: number; fullName: string; username: string }[];
}

const ENTITY_LINK: Record<string, (id: string) => string> = {
  eos_record: (id) => `/records/${id}`,
  import_batch: (id) => `/import/${id}`,
};

function AuditRow({ item }: { item: AuditItem }) {
  const [open, setOpen] = useState(false);
  const link = item.entityId && ENTITY_LINK[item.entityType]?.(item.entityId);
  return (
    <li className="border-b last:border-0">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={item.changes.length === 0} className="grid w-full gap-x-4 gap-y-1 px-4 py-2.5 text-left outline-none hover:bg-muted/40 focus-visible:bg-muted/60 disabled:cursor-default md:grid-cols-[150px_120px_200px_minmax(0,1fr)_20px]">
        <span className="num text-xs text-muted-foreground">{formatDateTime(item.createdAt)}</span>
        <span className="truncate text-sm">{item.username ?? 'system'}</span>
        <span className="truncate font-mono text-xs">{item.action}</span>
        <span className="min-w-0 text-sm">
          <span className="line-clamp-2">{item.summary}</span>
          <span className="text-xs text-muted-foreground">
            {item.entityType}
            {item.entityId ? ` #${item.entityId}` : ''}
            {item.ipAddress ? ` · ${item.ipAddress}` : ''}
          </span>
        </span>
        {item.changes.length > 0 && <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} />}
      </button>
      {open && (
        <div className="bg-muted/30 px-4 py-3 md:pl-[510px]">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="py-1 pr-3 font-medium">Field</th>
                <th className="py-1 pr-3 font-medium">Previous value</th>
                <th className="py-1 font-medium">New value</th>
              </tr>
            </thead>
            <tbody>
              {item.changes.map((c) => (
                <tr key={c.id} className="align-top">
                  <td className="py-1 pr-3 font-mono">{c.fieldName}</td>
                  <td className="max-w-72 break-words py-1 pr-3 text-muted-foreground">{c.oldValue ?? '—'}</td>
                  <td className="max-w-72 break-words py-1">{c.newValue ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {link && (
            <a href={link} className="mt-2 inline-block text-xs underline underline-offset-2">
              Open {item.entityType.replace('_', ' ')}
            </a>
          )}
        </div>
      )}
    </li>
  );
}

export function AuditPage() {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [actions, setActions] = useState<string[]>([]);
  const [userId, setUserId] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);
  const params = { q, action: actions, userId: userId === 'all' ? undefined : userId, from, to };
  const data = useQuery({ queryKey: ['audit', params, page, pageSize], queryFn: () => api.get<AuditData>(`/audit${toQuery({ ...params, page, pageSize })}`), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader
        title="Audit Log"
        description="Who did what and when: imports, record and follow-up changes, rule and mapping changes, sign-ins and permission changes. Entries cannot be edited."
        actions={
          <Button variant="outline" size="sm" onClick={() => download(`/audit/export${toQuery(params)}`, 'audit-trail.xlsx').catch((e) => toast.error(errorMessage(e)))}>
            <Download />
            Export
          </Button>
        }
      />
      <div className="rounded-lg border bg-card">
        <div className="flex flex-wrap items-center gap-2 border-b p-3">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search summary or user" className="h-8 pl-8" aria-label="Search audit log" />
          </div>
          <MultiSelect
            label="Action"
            options={(data.data?.actions ?? []).map((a) => ({ value: a.action, label: a.action, count: a.count }))}
            value={actions}
            onChange={(v) => {
              setActions(v);
              setPage(1);
            }}
          />
          <Select
            value={userId}
            onValueChange={(v) => {
              setUserId(v);
              setPage(1);
            }}
          >
            <SelectTrigger size="sm" className="h-8 w-48 bg-card" aria-label="User">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All users</SelectItem>
              {data.data?.users.map((u) => (
                <SelectItem key={u.id} value={String(u.id)}>
                  {u.fullName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            From
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-36" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            to
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-36" />
          </label>
          {data.data && <span className="num ml-auto text-sm text-muted-foreground">{data.data.total.toLocaleString('en-US')} entries</span>}
        </div>
        <div className="hidden grid-cols-[150px_120px_200px_minmax(0,1fr)_20px] gap-x-4 border-b bg-muted/60 px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
          <span>When</span>
          <span>User</span>
          <span>Action</span>
          <span>Details</span>
          <span />
        </div>
        {data.error && !data.data && <ErrorState error={data.error} onRetry={() => data.refetch()} />}
        {data.isLoading && (
          <div className="space-y-3 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        )}
        {data.data && data.data.items.length === 0 && <EmptyState title="No audit entries match" description="Adjust the filters or the date range." />}
        <ul className={cn(data.isFetching && 'opacity-70')}>
          {data.data?.items.map((i) => (
            <AuditRow key={i.id} item={i} />
          ))}
        </ul>
        {data.data && data.data.total > 0 && <Pagination page={page} pageSize={pageSize} total={data.data.total} onPage={setPage} onPageSize={setPageSize} noun="entries" />}
      </div>
    </>
  );
}
