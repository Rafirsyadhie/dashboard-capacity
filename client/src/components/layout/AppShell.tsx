import {
  ChevronsUpDown,
  Cpu,
  Database,
  DatabaseZap,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  LayoutPanelTop,
  Lightbulb,
  LogOut,
  Menu,
  ScrollText,
  Server,
  ServerCog,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { ChangePasswordDialog } from './ChangePasswordDialog';
import { useAuth, type Permission } from '@/lib/auth';
import { cn } from '@/lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Every permission listed is needed. */
  permission?: Permission | Permission[];
  /** Hidden when the user has this permission (an alternative entry for another role). */
  without?: Permission;
  end?: boolean;
}

const NAV: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Dashboard',
    items: [
      { to: '/', label: 'EOS Dashboard', icon: LayoutDashboard, permission: 'dashboard.view', end: true },
      { to: '/dashboard/patching', label: 'Patching Dashboard', icon: LayoutPanelTop, permission: 'patching.view' },
    ],
  },
  {
    heading: 'Monitoring',
    items: [
      { to: '/monitoring/os', label: 'EOS Operating System', icon: Server, permission: 'records.view' },
      { to: '/monitoring/db', label: 'EOS DB', icon: Database, permission: 'records.view' },
      { to: '/monitoring/hw', label: 'EOS Hardware', icon: Cpu, permission: 'records.view' },
      { to: '/monitoring/patching', label: 'Patching', icon: ShieldCheck, permission: 'patching.view' },
    ],
  },
  {
    heading: 'Inventory',
    items: [
      { to: '/inventory/os', label: 'Operating System', icon: ServerCog, permission: 'records.view' },
      { to: '/inventory/db', label: 'DB', icon: DatabaseZap, permission: 'records.view' },
      { to: '/inventory/hardware', label: 'Hardware', icon: HardDrive, permission: 'records.view' },
    ],
  },
  {
    heading: 'Insights',
    items: [
      // Not for viewers (2026-11-30). EOS tab for EOS access, otherwise straight to the Patching tab.
      { to: '/recommendations', label: 'Recommendations', icon: Lightbulb, permission: ['records.view', 'recommendations.view'] },
      { to: '/recommendations/patching', label: 'Recommendations', icon: Lightbulb, permission: ['patching.view', 'recommendations.view'], without: 'records.view' },
    ],
  },
  {
    heading: 'Administration',
    items: [
      { to: '/users', label: 'User Management', icon: Users, permission: 'users.manage' },
      { to: '/settings', label: 'Settings', icon: Settings, permission: 'settings.manage' },
      { to: '/audit', label: 'Audit Log', icon: ScrollText, permission: 'audit.view' },
    ],
  },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-4 py-4">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
        <rect width="32" height="32" rx="7" fill="#16304f" />
        <path d="M14 16 21.37 10.84A9 9 0 1 0 21.37 21.16Z" fill="#f5c542" />
        <circle cx="14" cy="11.5" r="1.2" fill="#16304f" />
        <circle cx="26" cy="16" r="1.8" fill="#e5a33a" />
      </svg>
      <div className="leading-tight">
        <div className="text-sm font-semibold text-white">PAC-MAN Monitoring</div>
        <div className="text-[11px] text-sidebar-foreground/80">Patching And Capacity Management</div>
      </div>
    </div>
  );
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const { can } = useAuth();
  return (
    <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 pb-4 scrollbar-thin" aria-label="Main">
      {NAV.map((group) => {
        const items = group.items.filter((i) => [i.permission ?? []].flat().every((p) => can(p)) && !(i.without && can(i.without)));
        if (items.length === 0) return null;
        return (
          <div key={group.heading}>
            <div className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-sidebar-foreground/55">{group.heading}</div>
            <ul className="space-y-0.5">
              {items.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-md px-2 py-1.5 text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                        isActive ? 'bg-sidebar-accent font-medium text-white' : 'text-sidebar-foreground hover:bg-sidebar-accent/60 hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span aria-hidden className="absolute -left-2.5 top-1.5 bottom-1.5 w-[3px] rounded-r-sm bg-white" />}
                        <item.icon className="size-4 shrink-0 opacity-90" strokeWidth={1.75} />
                        {item.label}
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function UserFooter() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [passwordOpen, setPasswordOpen] = useState(false);
  if (!user) return null;
  const initials = user.fullName
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <div className="border-t border-sidebar-border p-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="flex w-full items-center gap-2.5 rounded-md p-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring data-[state=open]:bg-sidebar-accent"
            aria-label={`Account menu for ${user.fullName}`}
          >
            <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-accent text-xs font-semibold text-white">{initials}</div>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate text-[13px] font-medium text-white">{user.fullName}</div>
              <div className="truncate text-[11px] text-sidebar-foreground/80">
                {user.roleName}
                {user.teamName ? ` · ${user.teamName}` : ''}
              </div>
            </div>
            <ChevronsUpDown className="size-4 shrink-0 text-sidebar-foreground/70" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-52">
          <DropdownMenuLabel className="font-normal">
            <div className="truncate text-sm font-medium">{user.fullName}</div>
            <div className="truncate text-xs text-muted-foreground">{user.username}</div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
            <KeyRound />
            Change password
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={async () => {
              await logout();
              navigate('/login', { replace: true });
            }}
          >
            <LogOut />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
    </div>
  );
}

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col bg-sidebar lg:flex">
        <Brand />
        <NavList />
        <UserFooter />
      </aside>

      <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b bg-sidebar px-3 lg:hidden">
        <button type="button" onClick={() => setMobileOpen(true)} className="rounded-md p-1.5 text-white hover:bg-sidebar-accent" aria-label="Open navigation">
          <Menu className="size-5" />
        </button>
        <span className="text-sm font-semibold text-white">PAC-MAN Monitoring</span>
      </header>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-full flex-col">
            <Brand />
            <NavList onNavigate={() => setMobileOpen(false)} />
            <UserFooter />
          </div>
        </SheetContent>
      </Sheet>

      <main key={location.pathname.split('/')[1]} className="lg:pl-56">
        <div className="mx-auto max-w-[1600px] px-4 py-5 sm:px-6 lg:py-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
