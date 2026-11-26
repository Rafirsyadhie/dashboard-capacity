import { apiRouters } from './app';
import { actionsRouter } from './modules/actions.routes';
import { auditRouter } from './modules/audit.routes';
import { dashboardRouter } from './modules/dashboard.routes';
import { exportsRouter } from './modules/exports/exports.routes';
import { hardwareModelsRouter } from './modules/hardware-models.routes';
import { importsRouter } from './modules/imports/imports.routes';
import { inventoryRouter } from './modules/inventory/inventory.routes';
import { patchingDashboardRouter } from './modules/patching/patching-dashboard.routes';
import { patchingRouter } from './modules/patching/patching.routes';
import { recordsRouter } from './modules/records/records.routes';
import { reportsRouter } from './modules/reports/reports.routes';
import { settingsRouter } from './modules/settings.routes';
import { usersRouter } from './modules/users.routes';

/**
 * Registers feature routers on the protected /api router (authentication is applied
 * to all of them). Each module declares the permissions it requires on its own routes.
 */
apiRouters.push(
  { path: '/records', router: recordsRouter },
  { path: '/hardware-models', router: hardwareModelsRouter },
  { path: '/inventory', router: inventoryRouter },
  { path: '/patching', router: patchingRouter },
  { path: '/actions', router: actionsRouter },
  { path: '/dashboard/patching', router: patchingDashboardRouter },
  { path: '/dashboard', router: dashboardRouter },
  { path: '/settings', router: settingsRouter },
  { path: '/exports', router: exportsRouter },
  { path: '/imports', router: importsRouter },
  { path: '/reports', router: reportsRouter },
  { path: '/users', router: usersRouter },
  { path: '/audit', router: auditRouter },
);
