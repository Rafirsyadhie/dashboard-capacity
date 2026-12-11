import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertTriangle, ShieldOff } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useRouteError } from 'react-router';
import { EmptyState } from '@/components/common/states';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ApiError } from '@/lib/api';
import { AuthProvider, useAuth } from '@/lib/auth';
import { LoginPage } from '@/pages/LoginPage';

// Route-level code splitting: heavy pages (charts, import wizard) load on first visit.
// After a rebuild, a tab opened earlier still asks for the old chunk names, which no longer
// exist. Reload once to pick up the new build; if it fails again right away, show the error.
const RELOAD_KEY = 'chunk-reload-at';
const page = (load, name) =>
  lazy(async () => {
    try {
      const mod = await load();
      sessionStorage.removeItem(RELOAD_KEY);
      return { default: mod[name] };
    } catch (err) {
      const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
      if (Date.now() - last > 10_000) {
        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        window.location.reload();
        return new Promise(() => {}); // keep the skeleton up while the page reloads
      }
      throw err;
    }
  });
const DashboardPage = page(() => import('@/pages/DashboardPage'), 'DashboardPage');
const PatchingDashboardPage = page(() => import('@/pages/PatchingDashboardPage'), 'PatchingDashboardPage');
const MonitoringPage = page(() => import('@/pages/MonitoringPage'), 'MonitoringPage');
const RecordDetailPage = page(() => import('@/pages/RecordDetailPage'), 'RecordDetailPage');
const RecommendationsPage = page(() => import('@/pages/RecommendationsPage'), 'RecommendationsPage');
const ImportPage = page(() => import('@/pages/ImportPage'), 'ImportPage');
const UsersPage = page(() => import('@/pages/UsersPage'), 'UsersPage');
const SettingsPage = page(() => import('@/pages/SettingsPage'), 'SettingsPage');
const AuditPage = page(() => import('@/pages/AuditPage'), 'AuditPage');
const InventoryPage = page(() => import('@/pages/InventoryPage'), 'InventoryPage');
const InventoryDetailPage = page(() => import('@/pages/InventoryDetailPage'), 'InventoryDetailPage');
const CmdbImportPage = page(() => import('@/pages/CmdbImportPage'), 'CmdbImportPage');
const PatchingPage = page(() => import('@/pages/PatchingPage'), 'PatchingPage');
const PatchingDetailPage = page(() => import('@/pages/PatchingDetailPage'), 'PatchingDetailPage');
const HardwareModelsPage = page(() => import('@/pages/HardwareModelsPage'), 'HardwareModelsPage');
const HardwareModelDetailPage = page(() => import('@/pages/HardwareModelDetailPage'), 'HardwareModelDetailPage');

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-7 w-64" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

function RequireAuth() {
  const { user, loading, sessionEnd } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="flex min-h-dvh">
        <div className="hidden w-56 bg-sidebar lg:block" />
        <div className="flex-1 space-y-4 p-8">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }
  if (!user) {
    // After Sign out the next person starts on their own start page; after an expired
    // session the same person returns to where they were (see LoginPage).
    const { signedOut, previousUser } = sessionEnd();
    return <Navigate to="/login" replace state={signedOut ? null : { from: `${location.pathname}${location.search}`, fromUser: previousUser }} />;
  }
  return <Outlet />;
}

/** Hides pages the user cannot use. The API enforces the same permission independently. */
/**
 * The start page: the EOS dashboard, or the Patching dashboard for a Patching-only viewer
 * (the Viewer role was split on 2026-11-27).
 */
function Home() {
  const { can } = useAuth();
  if (!can('dashboard.view') && can('patching.view')) return <Navigate to="/dashboard/patching" replace />;
  return <Guard permission="dashboard.view"><DashboardPage /></Guard>;
}

/** Shows the page only if the user has every permission given. */
function Guard({ permission, children }) {
  const { can } = useAuth();
  if (!(Array.isArray(permission) ? permission : [permission]).every((p) => can(p))) {
    return (
      <EmptyState
        icon={ShieldOff}
        title="You do not have access to this page"
        description="Your role does not include this function. Ask a Capacity Management administrator if you need access."
      />
    );
  }
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>;
}

/** Replaces React Router's developer error screen. */
function RouteError({ inShell = false }) {
  const error = useRouteError();
  console.error(error);
  return (
    <EmptyState
      icon={AlertTriangle}
      title="This page could not be loaded"
      description="Something went wrong while opening this page. Reloading usually fixes it; if it keeps happening, tell a Capacity Management administrator."
      action={<Button size="sm" onClick={() => window.location.reload()}>Reload page</Button>}
      className={inShell ? undefined : 'min-h-dvh'}
    />
  );
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            // Errors inside a page render here, inside the shell, so the sidebar stays usable.
            errorElement: <RouteError inShell />,
            children: [
              { index: true, element: <Home /> },
              { path: 'dashboard/patching', element: <Guard permission="patching.view"><PatchingDashboardPage /></Guard> },
              { path: 'monitoring/os', element: <Guard permission="records.view"><MonitoringPage key="OS" category="OS" /></Guard> },
              { path: 'monitoring/db', element: <Guard permission="records.view"><MonitoringPage key="DB" category="DB" /></Guard> },
              { path: 'monitoring/hw', element: <Guard permission="records.view"><MonitoringPage key="HW" category="HW" /></Guard> },
              // Opened from the "Model EOS reference" button on EOS Hardware (no sidebar item; Rafi 2026-11-26).
              { path: 'monitoring/hw/models', element: <Guard permission="records.view"><HardwareModelsPage key="eos" scope="eos" /></Guard> },
              { path: 'monitoring/hw/models/:modelKey', element: <Guard permission="records.view"><HardwareModelDetailPage key="eos" scope="eos" /></Guard> },
              { path: 'monitoring/hw-models', element: <Navigate to="/monitoring/hw/models" replace /> },
              { path: 'monitoring/patching', element: <Guard permission="patching.view"><PatchingPage /></Guard> },
              { path: 'monitoring/patching/:id', element: <Guard permission="patching.view"><PatchingDetailPage /></Guard> },
              { path: 'records/:id', element: <Guard permission="records.view"><RecordDetailPage /></Guard> },
              { path: 'inventory', element: <Navigate to="/inventory/os" replace /> },
              { path: 'inventory/os', element: <Guard permission="records.view"><InventoryPage key="server" view="server" /></Guard> },
              { path: 'inventory/server', element: <Navigate to="/inventory/os" replace /> },
              { path: 'inventory/db', element: <Guard permission="records.view"><InventoryPage key="db" view="db" /></Guard> },
              { path: 'inventory/hardware', element: <Guard permission="records.view"><InventoryPage key="hardware" view="hardware" /></Guard> },
              { path: 'inventory/hardware/models', element: <Guard permission="records.view"><HardwareModelsPage key="inventory" scope="inventory" /></Guard> },
              { path: 'inventory/hardware/models/:modelKey', element: <Guard permission="records.view"><HardwareModelDetailPage key="inventory" scope="inventory" /></Guard> },
              { path: 'inventory/import', element: <Guard permission={['records.view', 'import.view']}><CmdbImportPage /></Guard> },
              { path: 'inventory/:id', element: <Guard permission="records.view"><InventoryDetailPage /></Guard> },
              { path: 'recommendations', element: <Guard permission={['records.view', 'recommendations.view']}><RecommendationsPage key="eos" /></Guard> },
              { path: 'recommendations/patching', element: <Guard permission={['patching.view', 'recommendations.view']}><RecommendationsPage key="patching" tab="patching" /></Guard> },
              // Follow-up Management was removed (2026-11-25); old links open the dashboard.
              { path: 'follow-up', element: <Navigate to="/" replace /> },
              { path: 'reports', element: <Navigate to="/monitoring/os" replace /> },
              { path: 'import/*', element: <Guard permission="import.view"><ImportPage /></Guard> },
              { path: 'users', element: <Guard permission="users.manage"><UsersPage /></Guard> },
              { path: 'settings', element: <Guard permission="settings.manage"><SettingsPage /></Guard> },
              { path: 'audit', element: <Guard permission="audit.view"><AuditPage /></Guard> },
              { path: '*', element: <EmptyState title="Page not found" description="The address does not match any page in PAC-MAN Monitoring." /> },
            ],
          },
        ],
      },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider delayDuration={300}>
          <RouterProvider router={router} />
          <Toaster position="bottom-right" />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
