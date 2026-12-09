import { apiRouters } from './app.js';
import { actionsRouter } from './modules/actions.routes.js';
import { auditRouter } from './modules/audit.routes.js';
import { dashboardRouter } from './modules/dashboard.routes.js';
import { dropdownsRouter } from './modules/dropdowns.routes.js';
import { exportsRouter } from './modules/exports/exports.routes.js';
import { hardwareModelsRouter } from './modules/hardware-models.routes.js';
import { importsRouter } from './modules/imports/imports.routes.js';
import { inventoryRouter } from './modules/inventory/inventory.routes.js';
import { patchingDashboardRouter } from './modules/patching/patching-dashboard.routes.js';
import { patchingRouter } from './modules/patching/patching.routes.js';
import { recordsRouter } from './modules/records/records.routes.js';
import { reportsRouter } from './modules/reports/reports.routes.js';
import { settingsRouter } from './modules/settings.routes.js';
import { usersRouter } from './modules/users.routes.js';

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
  { path: '/settings/dropdowns', router: dropdownsRouter },
  { path: '/settings', router: settingsRouter },
  { path: '/exports', router: exportsRouter },
  { path: '/imports', router: importsRouter },
  { path: '/reports', router: reportsRouter },
  { path: '/users', router: usersRouter },
  { path: '/audit', router: auditRouter },
);
