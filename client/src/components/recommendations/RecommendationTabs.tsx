import { NavLink } from 'react-router';
import { useAuth, type Permission } from '@/lib/auth';
import { cn } from '@/lib/utils';

const TABS: { to: string; label: string; permission: Permission }[] = [
  { to: '/recommendations', label: 'EOS', permission: 'records.view' },
  { to: '/recommendations/patching', label: 'Patching', permission: 'patching.view' },
];

/** EOS | Patching tabs of the Recommendations page (Patching added 2026-11-26). */
export function RecommendationTabs() {
  const { can } = useAuth();
  // Each viewer role only sees its own tab (Viewer split, 2026-11-27).
  const tabs = TABS.filter((t) => can(t.permission) && can('recommendations.view'));
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Recommendation views" className="-mt-1 mb-4 flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--color-border)] scrollbar-thin">
      {tabs.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          end
          className={({ isActive }) =>
            cn(
              'whitespace-nowrap border-b-2 px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50',
              isActive ? 'border-primary font-medium text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
            )
          }
        >
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
