import { lazy, Suspense, useContext } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout, { hasMenuAccess, ModuleAccessContext, moduleForAccessKey } from './layouts/AppLayout.jsx';
import { ErrorBanner } from './components/Common.jsx';
import { RecordDetailsProvider } from './context/RecordDetailsContext.jsx';
import { LocaleProvider } from './context/LocaleContext.jsx';
import useAutoLogout from './hooks/useAutoLogout.jsx';

const Login = lazy(() => import('./pages/Login.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Assets = lazy(() => import('./pages/Assets.jsx'));
const AssetDetail = lazy(() => import('./pages/AssetDetail.jsx'));
const AssetForm = lazy(() => import('./pages/AssetForm.jsx'));
const Assignments = lazy(() => import('./pages/Assignments.jsx'));
const Maintenance = lazy(() => import('./pages/Maintenance.jsx'));
const AuditLog = lazy(() => import('./pages/AuditLog.jsx'));
const AssetAudits = lazy(() => import('./pages/AssetAudits.jsx'));
const Scan = lazy(() => import('./pages/Scan.jsx'));
const Documents = lazy(() => import('./components/Documents.jsx'));
const Accessories = lazy(() => import('./pages/Accessories.jsx'));
const Consumables = lazy(() => import('./pages/Consumables.jsx'));
const Licenses = lazy(() => import('./pages/Licenses.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const PrivacyCenter = lazy(() => import('./pages/PrivacyCenter.jsx'));
const UserDashboard = lazy(() => import('./pages/UserDashboard.jsx'));
const Users = lazy(() => import('./pages/Users.jsx'));
const Institutions = lazy(() => import('./pages/Institutions.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Requirements = lazy(() => import('./pages/Requirements.jsx'));
const SuperDashboard = lazy(() => import('./pages/SuperDashboard.jsx'));
const RequestableItems = lazy(() => import('./pages/RequestableItems.jsx'));
const ResourcePage = lazy(() => import('./pages/ResourcePage.jsx'));
const Import = lazy(() => import('./pages/Import.jsx'));
const Calendar = lazy(() => import('./pages/Calendar.jsx'));
const Messages = lazy(() => import('./pages/Messages.jsx'));
const ModuleSettings = lazy(() => import('./pages/ModuleSettings.jsx'));
const OperationalModules = lazy(() => import('./pages/OperationalModules.jsx'));
const ServiceWorkflows = lazy(() => import('./pages/ServiceWorkflows.jsx'));
const QrLabels = lazy(() => import('./pages/QrLabels.jsx'));
const ServiceTechnicianDashboard = lazy(() => import('./pages/ServiceTechnicianDashboard.jsx'));
const AssetSettings = lazy(() => import('./pages/AssetSettings.jsx'));
const AdminSettings = lazy(() => import('./pages/AdminSettings.jsx'));
const UnacceptedItems = lazy(() => import('./pages/UnacceptedItems.jsx'));
const LoginAttempts = lazy(() => import('./pages/LoginAttempts.jsx'));
const AdminTools = lazy(() => import('./pages/AdminTools.jsx'));
const PermissionGroups = lazy(() => import('./pages/PermissionGroups.jsx'));
const ApiTokens = lazy(() => import('./pages/ApiTokens.jsx'));
const Locations = lazy(() => import('./pages/Locations.jsx'));

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[var(--bg)] text-accent stencil text-sm">
        Loading workspace...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  return children;
}

function MenuAccessRoute({ children, accessKey, moduleOnly = false }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const enabledModules = useContext(ModuleAccessContext);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[var(--bg)] text-accent stencil text-sm">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!moduleOnly && !hasMenuAccess(user, accessKey)) {
    return <Navigate to="/" replace />;
  }
  const moduleAccessExempt = ['module-settings', 'service-dashboard', 'api-tokens'].includes(accessKey);
  if (!moduleAccessExempt && !enabledModules) {
    return <div className="flex min-h-64 items-center justify-center text-sm text-muted">Loading module access…</div>;
  }
  if (!moduleAccessExempt && !enabledModules.has(moduleForAccessKey(accessKey))) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();   

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[var(--bg)] text-accent stencil text-sm">
        Loading workspace...
      </div>
    );
  }

  return user ? <Navigate to="/" replace /> : children;
}

export const resolveHomeDashboard = (user, enabledModules) => {
  if (user?.role === 'service_technician') return '/service-dashboard';
  if (user?.role === 'asset_user') {
    return hasMenuAccess(user, 'my-assets') && enabledModules?.has('my-assets') ? '/my-assets' : null;
  }
  if (['admin', 'superadmin'].includes(user?.role)) return null;
  if (
    user?.institution?.generalSettings?.defaultDashboard === 'personal'
    && hasMenuAccess(user, 'my-assets')
    && enabledModules?.has('my-assets')
  ) return '/my-assets';
  return null;
};

function HomeRoute() {
  const { user } = useAuth();
  const enabledModules = useContext(ModuleAccessContext);
  const requiresModuleList = user?.role === 'asset_user';

  if (requiresModuleList && !enabledModules) {
    return <div className="flex min-h-64 items-center justify-center text-sm text-muted">Loading dashboard access…</div>;
  }

  const destination = resolveHomeDashboard(user, enabledModules);
  if (destination) return <Navigate to={destination} replace />;

  if (requiresModuleList) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm" role="alert">
        <h1 className="text-xl font-semibold text-slate-900">Dashboard unavailable</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          The required dashboard module is disabled or its access could not be loaded. Ask an administrator to check module access and reload the workspace.
        </p>
        {user.role === 'superadmin' && <Link className="btn-outline mt-4 inline-flex" to="/module-settings">Open module access</Link>}
      </section>
    );
  }

  return <Dashboard />;
}

function SuperOnlyRoute() {
  const { user } = useAuth();
  return user?.role === 'superadmin' ? <SuperDashboard /> : <Navigate to="/" replace />;
}

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg)] px-4">
      <div className="text-center">
        <div className="stencil text-5xl font-bold text-accent">404</div>
        <h1 className="stencil mt-4 text-lg uppercase tracking-widest text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-muted">The requested asset portal page does not exist.</p>
        <Link to="/" className="btn-primary mt-6 inline-block">
          Return to dashboard
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  const { bootstrapError, clearBootstrapError } = useAuth();
  useAutoLogout(); // Automatically log out the user after a period of inactivity

  return (
    <RecordDetailsProvider>
      <LocaleProvider>
      <>
      {bootstrapError && (
        <div className="fixed inset-x-0 top-3 z-[100] mx-auto flex max-w-xl items-start gap-2 px-4">
          <div className="flex-1"><ErrorBanner message={bootstrapError} /></div>
          <button type="button" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" onClick={clearBootstrapError}>
            Dismiss
          </button>
        </div>
      )}
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-accent">Loading workspace...</div>}>
        <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomeRoute />} />
        <Route path="service-dashboard" element={<MenuAccessRoute accessKey="service-dashboard"><ServiceTechnicianDashboard /></MenuAccessRoute>} />
        <Route path="asset-settings" element={<MenuAccessRoute accessKey="asset-settings"><AssetSettings /></MenuAccessRoute>} />
        <Route path="locations" element={<MenuAccessRoute accessKey="asset-settings"><Locations /></MenuAccessRoute>} />
        <Route path="admin-settings" element={<MenuAccessRoute accessKey="admin-settings"><AdminSettings /></MenuAccessRoute>} />
        <Route path="login-attempts" element={<MenuAccessRoute accessKey="login-attempts"><LoginAttempts /></MenuAccessRoute>} />
        <Route path="admin-tools" element={<MenuAccessRoute accessKey="admin-tools"><AdminTools /></MenuAccessRoute>} />
        <Route path="permission-groups" element={<MenuAccessRoute accessKey="permission-groups"><PermissionGroups /></MenuAccessRoute>} />
        <Route path="integrations/api-tokens" element={<MenuAccessRoute accessKey="api-tokens"><ApiTokens /></MenuAccessRoute>} />
        <Route path="api-tokens" element={<MenuAccessRoute accessKey="api-tokens"><ApiTokens /></MenuAccessRoute>} />
        <Route path="assets" element={<MenuAccessRoute accessKey="all-assets"><Assets /></MenuAccessRoute>} />
        <Route path="qr-labels" element={<MenuAccessRoute accessKey="qr-labels"><QrLabels /></MenuAccessRoute>} />
        <Route path="assets/new" element={<MenuAccessRoute accessKey="add-asset"><AssetForm /></MenuAccessRoute>} />
        <Route path="assets/:id/edit" element={<MenuAccessRoute accessKey="add-asset"><AssetForm /></MenuAccessRoute>} />
        <Route path="assets/:id" element={<MenuAccessRoute accessKey="all-assets" moduleOnly><AssetDetail /></MenuAccessRoute>} />
        <Route path="assignments" element={<MenuAccessRoute accessKey="assignments"><Assignments /></MenuAccessRoute>} />
        <Route path="unaccepted-items" element={<MenuAccessRoute accessKey="unaccepted-items"><UnacceptedItems /></MenuAccessRoute>} />
        <Route path="maintenance" element={<MenuAccessRoute accessKey="maintenance"><Maintenance /></MenuAccessRoute>} />
        <Route path="accessories" element={<MenuAccessRoute accessKey="accessories"><Accessories /></MenuAccessRoute>} />
        <Route path="consumables" element={<MenuAccessRoute accessKey="consumables"><Consumables /></MenuAccessRoute>} />
        <Route path="licenses" element={<MenuAccessRoute accessKey="licenses"><Licenses /></MenuAccessRoute>} />
        <Route path="profile" element={<Profile />} />
        <Route path="privacy" element={<PrivacyCenter />} />
        <Route path="users" element={<MenuAccessRoute accessKey="all-users"><Users /></MenuAccessRoute>} />
        <Route path="institutions" element={<MenuAccessRoute accessKey="institutions"><Institutions /></MenuAccessRoute>} />
        <Route path="my-assets" element={<MenuAccessRoute accessKey="my-assets"><UserDashboard /></MenuAccessRoute>} />
        <Route path="requestable-items" element={<MenuAccessRoute accessKey="requestable-items"><RequestableItems /></MenuAccessRoute>} />
        <Route path="super-dashboard" element={<MenuAccessRoute accessKey="super-dashboard"><SuperOnlyRoute /></MenuAccessRoute>} />
        <Route path="reports" element={<MenuAccessRoute accessKey="reports"><Reports /></MenuAccessRoute>} />
        <Route path="requirements" element={<MenuAccessRoute accessKey="requirements"><Requirements /></MenuAccessRoute>} />
        <Route path="audit-log" element={<MenuAccessRoute accessKey="audit-log"><AuditLog /></MenuAccessRoute>} />
        <Route path="asset-audits" element={<MenuAccessRoute accessKey="audit-due"><AssetAudits /></MenuAccessRoute>} />
        <Route path="documents" element={<MenuAccessRoute accessKey="documents"><Documents /></MenuAccessRoute>} />
        <Route path="scan" element={<MenuAccessRoute accessKey="scan-asset"><Scan /></MenuAccessRoute>} />
        <Route path="components" element={<MenuAccessRoute accessKey="components"><ResourcePage kind="components" /></MenuAccessRoute>} />
        <Route path="kits" element={<MenuAccessRoute accessKey="kits"><ResourcePage kind="kits" /></MenuAccessRoute>} />
        <Route path="import" element={<MenuAccessRoute accessKey="import"><Import /></MenuAccessRoute>} />
        <Route path="calendar" element={<MenuAccessRoute accessKey="calendar"><Calendar /></MenuAccessRoute>} />
        <Route path="messages" element={<MenuAccessRoute accessKey="messages"><Messages /></MenuAccessRoute>} />
        <Route path="module-settings" element={<MenuAccessRoute accessKey="module-settings"><ModuleSettings /></MenuAccessRoute>} />
        <Route path="vendors" element={<MenuAccessRoute accessKey="vendors"><OperationalModules kind="vendors" /></MenuAccessRoute>} />
        <Route path="approvals" element={<MenuAccessRoute accessKey="approvals"><OperationalModules kind="approvals" /></MenuAccessRoute>} />
        <Route path="tickets" element={<MenuAccessRoute accessKey="tickets"><OperationalModules kind="tickets" /></MenuAccessRoute>} />
        <Route path="endpoints" element={<MenuAccessRoute accessKey="endpoint-inventory"><OperationalModules kind="endpoints" /></MenuAccessRoute>} />
        <Route path="setup" element={<MenuAccessRoute accessKey="setup-config"><OperationalModules kind="setup" /></MenuAccessRoute>} />
        <Route path="tasks" element={<MenuAccessRoute accessKey="tasks"><ServiceWorkflows kind="tasks" /></MenuAccessRoute>} />
        <Route path="problems" element={<MenuAccessRoute accessKey="problems"><ServiceWorkflows kind="problems" /></MenuAccessRoute>} />
        <Route path="changes" element={<MenuAccessRoute accessKey="changes"><ServiceWorkflows kind="changes" /></MenuAccessRoute>} />
        <Route path="releases" element={<MenuAccessRoute accessKey="releases"><ServiceWorkflows kind="releases" /></MenuAccessRoute>} />
        <Route path="knowledge" element={<MenuAccessRoute accessKey="knowledge-base"><ServiceWorkflows kind="knowledge-base" /></MenuAccessRoute>} />
        <Route path="deployments" element={<MenuAccessRoute accessKey="deployment-tracking"><ServiceWorkflows kind="deployment-tracking" /></MenuAccessRoute>} />
      </Route>
      <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
      </>
      </LocaleProvider>
    </RecordDetailsProvider>
  );
}
