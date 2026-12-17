import { createContext, useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/client.js';
import BrandMark from '../components/BrandMark.jsx';
import ProfileAvatar from '../components/ProfileAvatar.jsx';
import { ErrorBanner } from '../components/Common.jsx';
import { useTranslate } from '../context/LocaleContext.jsx';

const MENU = [
  { key: 'dashboard', label: 'Dashboard', icon: '⌂', to: '/', end: true },
  { key: 'service-dashboard', label: 'Service Technician Dashboard', icon: '⚒', to: '/service-dashboard' },
  { key: 'calendar', label: 'Calendar', icon: '▦', to: '/calendar' },
  { key: 'messages', label: 'Messages', icon: '✉', to: '/messages' },
  { key: 'super-dashboard', label: 'System control center', icon: '✦', to: '/super-dashboard' },
  // { key: 'requirements', label: 'Requirements', icon: '✓', to: '/requirements' },
  {
    key: 'assets',
    label: 'Asset Management',
    icon: '▦',
    children: [
      { key: 'all-assets', label: 'Asset Inventory', to: '/assets' },
      { key: 'add-asset', label: 'Add Asset', to: '/assets/new' },
      { key: 'deployed-assets', label: 'Deployed Assets', to: '/assets?status=assigned' },
      { key: 'ready-assets', label: 'Ready to Deploy', to: '/assets?status=available' },
      { key: 'pending-assets', label: 'Pending deployment', to: '/assets?status=pending_deployment' },
      { key: 'undeployable-assets', label: 'Un-deployable', to: '/assets?status=lost' },
      { key: 'byod-assets', label: 'BYOD', to: '/assets?status=byod' },
      { key: 'archived-assets', label: 'Archived', to: '/assets?status=archived' },
      { key: 'requestable-assets', label: 'Requestable', to: '/requestable-items' },
      { key: 'audit-due', label: 'Due for Audit', to: '/asset-audits' },
      { key: 'checkin-due', label: 'Due for Checkin', to: '/assignments?status=overdue' },
      { key: 'scan-asset', label: 'Scan Asset Tag', to: '/scan' },
      { key: 'quick-scan-checkin', label: 'Quick Scan Checkin', to: '/scan' },
      { key: 'bulk-checkout', label: 'Bulk Checkout', to: '/assignments?mode=bulk' },
      { key: 'requested-assets', label: 'Requested', to: '/my-assets?tab=requested' },
      { key: 'deleted-assets', label: 'Deleted', to: '/assets?status=deleted' },
      { key: 'scanner-audit', label: 'Scanner Bulk Audit', to: '/asset-audits' },
      { key: 'qr-labels', label: 'Printable QR Labels', to: '/qr-labels' },
    ],
  },
  { key: 'assignments', label: 'Assignments', icon: '⇄', to: '/assignments' },
  { key: 'unaccepted-items', label: 'Unaccepted items', icon: '◷', to: '/unaccepted-items' },
  { key: 'maintenance', label: 'Maintenances', icon: '⚒', to: '/maintenance' },
  {
    key: 'inventory',
    label: 'Inventory',
    icon: '▤',
    children: [
      { key: 'accessories', label: 'Accessories', to: '/accessories' },
      { key: 'consumables', label: 'Consumables', to: '/consumables' },
      { key: 'licenses', label: 'Licenses', to: '/licenses' },
      { key: 'documents', label: 'Documents', to: '/documents' },
      { key: 'components', label: 'Components', to: '/components' },
      { key: 'kits', label: 'Predefined Kits', to: '/kits' },
    ],
  },
  { key: 'vendors', label: 'Vendors', icon: '▣', to: '/vendors' },
  { key: 'endpoint-inventory', label: 'Endpoint inventory', icon: '▤', to: '/endpoints' },
  { key: 'approvals', label: 'Approvals', icon: '✓', to: '/approvals' },
  { key: 'tickets', label: 'Tickets', icon: '▤', to: '/tickets' },
  { key: 'tasks', label: 'Tasks', icon: '☑', to: '/tasks' },
  { key: 'problems', label: 'Problems', icon: '⚠', to: '/problems' },
  { key: 'changes', label: 'Changes', icon: '↔', to: '/changes', requires: ['approvals'] },
  { key: 'releases', label: 'Releases', icon: '⇧', to: '/releases' },
  { key: 'knowledge-base', label: 'Knowledge Base', icon: '▧', to: '/knowledge' },
  { key: 'deployment-tracking', label: 'Deployment tracking', icon: '▣', to: '/deployments' },
  { key: 'reports', label: 'Reports', icon: '▥', to: '/reports' },
  {
    key: 'people',
    label: 'People',
    icon: '♟',
    children: [
      { key: 'all-users', label: 'All Users', to: '/users' },
      { key: 'permission-groups', label: 'Permission Groups', to: '/permission-groups' },
      { key: 'my-profile', label: 'My Profile', to: '/profile' },
    ],
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: '⚙',
    children: [
      { key: 'institutions', label: 'Institutions', to: '/institutions' },
      { key: 'admin-settings', label: 'Admin settings', to: '/admin-settings' },
      { key: 'asset-settings', label: 'Asset settings', to: '/asset-settings' },
      { key: 'setup-config', label: 'Service setup', to: '/setup' },
    ],
  },
  { key: 'audit-log', label: 'Audit Log', icon: '≣', to: '/audit-log' },
  { key: 'login-attempts', label: 'Login attempts', icon: '⊙', to: '/login-attempts' },
  { key: 'admin-tools', label: 'Backup and data tools', icon: '▣', to: '/admin-tools' },
  { key: 'api-tokens', label: 'API tokens', icon: '⌘', to: '/integrations/api-tokens' },
  { key: 'my-assets', label: 'My Asset Dashboard', icon: '▣', to: '/my-assets' },
  { key: 'requestable-items', label: 'Requestable Items', icon: '＋', to: '/requestable-items' },
  { key: 'import', label: 'Import', icon: '↥', to: '/import' },
  { key: 'module-settings', label: 'Module access', icon: '⚙', to: '/module-settings' },
];

export const ModuleAccessContext = createContext(null);

const ACCESS_MODULE_KEYS = {
  'all-assets': 'assets',
  'add-asset': 'assets',
  'deployed-assets': 'assets',
  'ready-assets': 'assets',
  'pending-assets': 'assets',
  'undeployable-assets': 'assets',
  'byod-assets': 'assets',
  'archived-assets': 'assets',
  'requestable-assets': 'requestable-items',
  'audit-due': 'audit-log',
  'scanner-audit': 'audit-log',
  'checkin-due': 'assignments',
  'scan-asset': 'assets',
  'quick-scan-checkin': 'assets',
  'bulk-checkout': 'assignments',
  'requested-assets': 'my-assets',
  'deleted-assets': 'assets',
  'qr-labels': 'assets',
  'all-users': 'people',
  'my-profile': 'people',
  institutions: 'settings',
  'asset-settings': 'setup-config',
  'admin-settings': 'setup-config',
  'unaccepted-items': 'assignments',
  'login-attempts': 'audit-log',
  'admin-tools': 'setup-config',
  'permission-groups': 'settings',
  'api-tokens': 'settings',
  documents: 'inventory',
  accessories: 'inventory',
  consumables: 'inventory',
  licenses: 'inventory',
  components: 'inventory',
  kits: 'inventory',
  messages: 'dashboard',
};

export const moduleForAccessKey = (accessKey) => ACCESS_MODULE_KEYS[accessKey] || accessKey;

export const DEFAULT_ROLE_ACCESS = {
  superadmin: MENU.flatMap((item) => item.children ? [item.key, ...item.children.map((child) => child.key)] : [item.key]),
  admin: ['dashboard', 'calendar', 'requirements', 'assets', 'all-assets', 'deployed-assets', 'ready-assets', 'pending-assets', 'undeployable-assets', 'byod-assets', 'archived-assets', 'requestable-assets', 'audit-due', 'checkin-due', 'add-asset', 'scan-asset', 'quick-scan-checkin', 'bulk-checkout', 'requested-assets', 'deleted-assets', 'scanner-audit', 'qr-labels', 'assignments', 'unaccepted-items', 'maintenance', 'inventory', 'accessories', 'consumables', 'licenses', 'documents', 'components', 'kits', 'vendors', 'endpoint-inventory', 'approvals', 'tickets', 'tasks', 'problems', 'changes', 'releases', 'knowledge-base', 'deployment-tracking', 'setup-config', 'asset-settings', 'admin-settings', 'reports', 'people', 'all-users', 'permission-groups', 'institutions', 'my-profile', 'audit-log', 'login-attempts', 'import', 'my-assets', 'requestable-items'],
  auditor: ['dashboard', 'assets', 'all-assets', 'audit-due', 'scanner-audit', 'audit-log', 'my-profile'],
  service_technician: ['service-dashboard', 'maintenance', 'tickets', 'tasks', 'problems', 'changes', 'releases', 'knowledge-base', 'my-profile'],
  asset_user: ['dashboard', 'calendar', 'my-assets', 'requestable-items', 'documents', 'profile', 'approvals', 'tickets', 'tasks', 'changes', 'knowledge-base'],
};

export const MENU_ACCESS_OPTIONS = MENU.flatMap((item) => item.children ? item.children.map((child) => ({ key: child.key, label: child.label, route: child.to })) : [{ key: item.key, label: item.label, route: item.to }]);

const ADDED_MODULE_ACCESS = {
  admin: ['vendors', 'endpoint-inventory', 'approvals', 'tickets', 'tasks', 'problems', 'changes', 'releases', 'knowledge-base', 'deployment-tracking', 'qr-labels', 'setup-config'],
  service_technician: ['maintenance', 'tickets', 'tasks', 'problems', 'changes', 'releases', 'knowledge-base'],
  asset_user: ['approvals', 'tickets', 'tasks', 'changes', 'knowledge-base'],
  superadmin: [],
};

const getMenuAccessSet = (user) => {
  const access = Array.isArray(user?.menuAccess) && user.menuAccess.length ? user.menuAccess : DEFAULT_ROLE_ACCESS[user?.role] || [];
  const groupedAccess = MENU_ACCESS_OPTIONS
    .filter((option) => user?.groupModules?.includes(moduleForAccessKey(option.key)))
    .map((option) => option.key);
  return new Set([...access, ...groupedAccess, ...(ADDED_MODULE_ACCESS[user?.role] || []), 'messages', 'api-tokens']);
};

export const hasMenuAccess = (user, accessKey) => {
  if (!user) return false;
  if (accessKey === 'setup-config') return ['admin', 'superadmin'].includes(user.role);
  if (accessKey === 'service-dashboard') return user.role === 'service_technician';
  if (accessKey === 'dashboard' && ['admin', 'superadmin'].includes(user.role)) return true;
  if (accessKey === 'api-tokens') return true;
  if (['asset-settings', 'admin-settings'].includes(accessKey)) return ['admin', 'superadmin'].includes(user.role);
  if (user.role === 'superadmin') return true;
  if (accessKey === 'module-settings') return user.role === 'admin';
  return getMenuAccessSet(user).has(accessKey);
};

const getVisibleMenu = (user, enabledModules) => {
  if (!user) return [];

  const isSuperadmin = user.role === 'superadmin';
  const allowed = isSuperadmin
    ? new Set(MENU.flatMap((item) => item.children ? [item.key, ...item.children.map((child) => child.key)] : [item.key]))
    : getMenuAccessSet(user);
  if (!['admin', 'superadmin'].includes(user.role)) allowed.delete('setup-config');
  if (['admin', 'superadmin'].includes(user.role)) allowed.add('dashboard');
  if (user.role === 'admin') {
    allowed.add('module-settings');
    allowed.add('asset-settings');
    allowed.add('admin-settings');
  }
  const isChildModuleEnabled = (parentKey, childKey) => {
    if (!enabledModules) return true;
    const moduleKey = childKey === 'setup-config' ? childKey : moduleForAccessKey(childKey) || parentKey;
    return enabledModules.has(moduleKey);
  };
  return MENU.filter((item) => {
    if (item.key === 'service-dashboard' && user.role !== 'service_technician') return false;
    if (!['dashboard', 'module-settings', 'service-dashboard', 'api-tokens'].includes(item.key) && enabledModules && (!enabledModules.has(moduleForAccessKey(item.key)) || item.requires?.some((key) => !enabledModules.has(key)))) return false;
    if (isSuperadmin) return true;
    if (item.children) {
      const children = item.children.filter((child) => allowed.has(child.key) && isChildModuleEnabled(item.key, child.key));
      if (!children.length) return false;
      return true;
    }
    return allowed.has(item.key);
  }).map((item) => (
    item.children
      ? { ...item, children: item.children.filter((child) => allowed.has(child.key) && isChildModuleEnabled(item.key, child.key)) }
      : item
  )).filter((item) => !item.children || item.children.length);
};

const CREATE_ITEMS = [
  ['Asset', '/assets/new'],
  ['Accessory', '/accessories'],
  ['Consumable', '/consumables'],
  ['License', '/licenses'],
  ['Maintenance record', '/maintenance'],
];

function MenuItem({ item, open, onToggle }) {
  const t = useTranslate();
  const location = useLocation();
  const active = item.to === location.pathname || item.children?.some((child) => location.pathname.startsWith(child.to));
  if (!item.children) {
    return <NavLink to={item.to} end={item.end} className={({ isActive }) => `group mx-2 flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition ${isActive ? 'bg-[#eaf2ff] text-[#0f2d52] shadow-[inset_0_0_0_1px_rgba(18,77,154,0.08)]' : 'text-[#4b5d71] hover:bg-[#f2f5f8] hover:text-[#0f172a]'}`}><span className="w-5 text-center text-base text-[#5b88c7]">{item.icon}</span>{t(item.label)}</NavLink>;
  }
  return <div>
    <button type="button" onClick={onToggle} className={`mx-2 flex w-[calc(100%-1rem)] items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${active ? 'bg-[#eaf2ff] text-[#0f2d52]' : 'text-[#4b5d71] hover:bg-[#f2f5f8] hover:text-[#0f172a]'}`}>
      <span className="w-5 text-center text-base text-[#5b88c7]">{item.icon}</span><span className="flex-1">{t(item.label)}</span><span className={`text-xs text-[#74859a] transition-transform ${open ? 'rotate-180' : ''}`}>⌄</span>
    </button>
    {open && <div className="mx-2 mt-1 space-y-1 rounded-lg border border-[#e5edf5] bg-[#f8fafc] px-2 py-2">{item.children.map((child) => <NavLink key={`${item.key}-${child.key}`} to={child.to} className={({ isActive }) => `block rounded-md px-2.5 py-2 text-xs transition ${isActive ? 'bg-white font-semibold text-[#0f2d52] shadow-[inset_0_0_0_1px_rgba(18,77,154,0.06)]' : 'text-[#5b6f82] hover:bg-white hover:text-[#0f172a]'}`}>{t(child.label)}</NavLink>)}</div>}
  </div>;
}

export default function AppLayout() {
  const { user, institutions, switchInstitution, logout } = useAuth();
  const t = useTranslate();
  const location = useLocation();
  const navigate = useNavigate();
  const [openGroups, setOpenGroups] = useState(() => Object.fromEntries(MENU.filter((item) => item.children).map((item) => [item.label, false])));
  const [institutionMenuOpen, setInstitutionMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [assetResults, setAssetResults] = useState([]);
  const [systemOnline, setSystemOnline] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('assetrak_theme') === 'midnight');
  const [enabledModules, setEnabledModules] = useState(null);
  const [moduleLoadError, setModuleLoadError] = useState('');
  const menu = getVisibleMenu(user, enabledModules);
  const currentLabel = useMemo(() => {
    const entries = menu.flatMap((item) => item.children ? item.children : [item]);
    const match = entries.find((item) => item.to === location.pathname) || entries.filter((item) => item.to && item.to !== '/').find((item) => location.pathname.startsWith(`${item.to}/`));
    return t(match?.label || 'Dashboard');
  }, [location.pathname, menu, t]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'midnight' : 'royal';
    localStorage.setItem('assetrak_theme', darkMode ? 'midnight' : 'royal');
  }, [darkMode]);

  useEffect(() => {
    if (!user) {
      setEnabledModules(null);
      setModuleLoadError('');
      return undefined;
    }
    let active = true;
    api.get('/modules')
      .then(({ data }) => {
        if (active) {
          setEnabledModules(new Set((data.modules || []).filter((module) => module.enabled).map((module) => module.key)));
          setModuleLoadError('');
        }
      })
      .catch((err) => {
        if (active) {
          setEnabledModules(new Set());
          setModuleLoadError(err.response?.data?.message || 'Module access could not be loaded.');
        }
      });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {  
    const onShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen(true);
      }
      if (event.key === 'Escape') {
        setPaletteOpen(false);
        setCreateOpen(false); 
        setProfileOpen(false);  
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  useEffect(() => {
    let active = true;
    const checkHealth = () => api.get('/health').then(() => active && setSystemOnline(true)).catch(() => active && setSystemOnline(false));
    checkHealth();
    const timer = window.setInterval(checkHealth, 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setAssetResults([]);
      return undefined;
    }
    if (user?.role !== 'superadmin' && !user?.institution) {
      setAssetResults([]);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      api.get('/assets', { params: { search: search.trim(), limit: 6 } })
        .then(({ data }) => setAssetResults(data.items || data.data || data || []))
        .catch(() => setAssetResults([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search, user]);

  useEffect(() => {
    if (!user || (user.role !== 'superadmin' && !user.institution)) return undefined;
    let active = true;
    const loadNotifications = () => api.get('/notifications', { params: { limit: 30 } })
      .then(({ data }) => active && setNotifications(data.notifications || []))
      .catch(() => {});
    loadNotifications();
    const timer = window.setInterval(loadNotifications, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, [user]);

  const commands = [
    ['Open dashboard', '/', '⌂'],
    ['Manage assets', '/assets', '▦'],
    ['Create an asset', '/assets/new', '+'],
    ['Open reports', '/reports', '▥'],
    ['Open calendar', '/calendar', '▦'],
    ['Open profile', '/profile', '♟'],
  ];
  const go = (path) => {
    setPaletteOpen(false);
    setSearch('');
    navigate(path);
  };
  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const notificationPath = (notification) => {
    if (notification.entityType === 'Assignment') return '/assignments';
    if (notification.entityType === 'Maintenance') return '/maintenance';
    return '/';
  };
  const openNotification = async (notification) => {
    setNotificationsOpen(false);
    if (!notification.readAt) {
      setNotifications((items) => items.map((item) => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item));
      await api.patch(`/notifications/${notification._id}/read`).catch(() => {});
    }
    navigate(notificationPath(notification));
  };
  const markAllNotificationsRead = async () => {
    setNotifications((items) => items.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
    await api.patch('/notifications/read-all').catch(() => {});
  };

  const brandColor = user?.institution?.branding?.primaryColor || '#0f6cbd';
  const organizationName = user?.institution?.branding?.organizationName || '';
  return <div className={`app-shell flex min-h-screen ${darkMode ? 'theme-midnight' : ''}`} style={{ '--accent': brandColor, '--accent-deep': brandColor }}>
    {mobileNavOpen && <button type="button" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)} className="fixed inset-0 z-20 bg-slate-950/50 lg:hidden" />}
    <aside className={`sidebar-scroll fixed inset-y-0 left-0 z-30 w-60 flex-col overflow-y-auto border-r border-[#e3eaf2] bg-[#f6f8fb] ${mobileNavOpen ? 'flex' : 'hidden'} lg:flex`}>
      <div className="flex h-16 items-center gap-3 border-b border-[#e5edf5] px-4">
        <BrandMark compact organizationName={organizationName} />
      </div>
      <nav className="flex-1 py-3">{menu.map((item) => <MenuItem key={item.key} item={item} open={openGroups[item.label]} onToggle={() => setOpenGroups((prev) => ({ ...prev, [item.label]: !prev[item.label] }))} />)}</nav>
      <div className="border-t border-[#e5edf5] p-3"><Link to="/profile" className="flex items-center gap-3 rounded-lg px-2 py-2 transition hover:bg-[#edf3f9]"><ProfileAvatar user={user} size="sm" className="ring-0" /><div className="min-w-0"><div className="truncate text-sm font-semibold text-[#1d2a38]">{user?.name}</div><div className="truncate text-xs text-[#6a7b8c]">{user?.role}</div></div></Link><button onClick={logout} className="mt-3 w-full rounded-lg border border-[#d5dfeb] bg-white px-3 py-1.5 text-xs font-medium text-[#4b5d71] transition hover:border-[#b9cfe8] hover:text-[#0f172a]">Sign out</button></div>
    </aside>
    <div className="ml-0 flex min-h-screen min-w-0 flex-1 flex-col lg:ml-60">
      <header className="app-header sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-2 border-b border-line bg-[#fff] px-3 py-2 text-ink shadow-sm sm:gap-3 sm:px-5">
        <button type="button" onClick={() => setMobileNavOpen((value) => !value)} className="rounded border border-line px-3 py-2 text-xs text-muted lg:hidden" aria-label="Toggle navigation">Menu</button>
        <div className="mr-auto min-w-0"><div className="truncate text-[10px] font-mono uppercase tracking-[0.18em] text-muted">Workspace</div><div className="truncate text-base font-semibold text-[#1d2a38]">{currentLabel}</div></div>
        {(institutions?.length || user?.institution) && (
          <div className="relative">
            <button type="button" onClick={() => setInstitutionMenuOpen((value) => !value)} className="rounded border border-[#dfe7f1] bg-[#f5f7fa] px-3 py-2 text-xs font-medium text-[#49607a]">
              {user?.institution?.name || user?.institution?.code || 'Institution'}
            </button>
            {institutionMenuOpen && (
              <div className="absolute right-0 top-11 z-50 w-56 rounded-md border border-line bg-panel text-ink shadow-xl">
                {institutions.length ? institutions.map((institution) => (
                  <button
                    key={institution.id || institution._id}
                    type="button"
                    onClick={async () => {
                      setInstitutionMenuOpen(false);
                      if ((user?.institution?._id || user?.institution?.id) !== (institution.id || institution._id)) {
                        await switchInstitution(institution.id || institution._id);
                        window.location.reload();
                      }
                    }}
                    className="block w-full px-3 py-2 text-left text-xs hover:bg-[#f1f5f9]"
                  >
                    {institution.name || institution.code}
                  </button>
                )) : <div className="px-3 py-2 text-xs text-muted">No institutions</div>}
              </div>
            )}
          </div>
        )}
        <div className="relative hidden w-64 md:block"><input value={search} onFocus={() => setPaletteOpen(true)} onChange={(e) => setSearch(e.target.value)} placeholder="Search asset tag..." className="w-full rounded-md border border-[#dfe7f1] bg-[#f5f7fa] px-3 py-2 text-xs text-ink outline-none placeholder:text-muted focus:border-[#8db3ff]" />{search && <button onClick={() => setSearch('')} className="absolute right-2 top-1.5 text-sm text-muted">×</button>}{search && paletteOpen && <div className="absolute left-0 top-11 z-50 w-full rounded-md border border-line bg-[#fff] py-2 text-ink shadow-xl">{assetResults.length ? assetResults.map((asset) => <button type="button" onClick={() => go(`/assets/${asset._id}`)} className="block w-full px-3 py-2 text-left hover:bg-[#f3f7fb]" key={asset._id}><div className="text-xs font-semibold">{asset.name}</div><div className="text-[10px] text-muted">{asset.assetTag} · {asset.status}</div></button>) : <div className="px-3 py-2 text-xs text-muted">No matching assets</div>}</div>}</div>
        <button onClick={() => setPaletteOpen(true)} className="hidden rounded border border-[#dfe7f1] bg-[#f5f7fa] px-2 py-2 text-[10px] font-medium text-[#49607a] lg:block">CTRL K</button>
        <button type="button" onClick={() => setPaletteOpen(true)} className="rounded border border-[#dfe7f1] bg-[#f5f7fa] px-3 py-2 text-xs font-medium text-[#49607a] md:hidden" aria-label="Search assets">Search</button>
        <div className="hidden items-center gap-1 text-[10px] text-[#5e7d5a] xl:flex"><span className={`h-2 w-2 rounded-full ${systemOnline ? 'bg-emerald-500' : 'bg-red-500'}`} />{systemOnline ? 'ONLINE' : 'OFFLINE'}</div>
        <button type="button" onClick={() => setDarkMode((value) => !value)} className="rounded px-2 py-2 text-sm text-muted hover:bg-[#f3f7fb]" title="Toggle visual mode">{darkMode ? '☀' : '◐'}</button>
        <div className="relative"><button type="button" onClick={() => setNotificationsOpen((value) => !value)} className="relative rounded px-2 py-2 text-lg text-muted hover:bg-[#f3f7fb]" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} title="Notifications">♢{unreadCount > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}</button>{notificationsOpen && <div className="absolute right-0 top-11 z-50 w-[min(22rem,calc(100vw-1.5rem))] rounded-md border border-line bg-panel text-ink shadow-xl"><div className="flex items-center justify-between border-b border-line px-4 py-3"><strong className="text-sm">Notifications</strong><button type="button" onClick={markAllNotificationsRead} className="text-[10px] text-accent hover:underline">Mark all read</button></div><div className="max-h-80 overflow-y-auto">{notifications.length ? notifications.map((notification) => <button type="button" key={notification._id} onClick={() => openNotification(notification)} className={`block w-full border-b border-line px-4 py-3 text-left hover:bg-panel2 ${notification.readAt ? 'opacity-60' : ''}`}><span className="block text-xs font-semibold">{notification.title}</span><span className="mt-1 block text-xs text-muted">{notification.message}</span><span className="mt-1 block text-[10px] text-muted">{new Date(notification.createdAt).toLocaleString()}</span></button>) : <p className="px-4 py-8 text-center text-xs text-muted">No notifications yet.</p>}</div></div>}</div>
        {user?.role !== 'asset_user' && <div className="relative"><button onClick={() => setCreateOpen((value) => !value)} className="rounded-lg bg-[#0f5bb8] px-4 py-2 text-xs font-semibold text-white shadow-[0_10px_18px_rgba(15,91,184,0.18)] transition hover:bg-[#0b3f7a]">Create new ▾</button>{createOpen && <div className="absolute right-0 top-11 w-52 rounded-md border border-line bg-panel py-2 text-sm text-ink shadow-xl">{CREATE_ITEMS.map(([label, to]) => <Link onClick={() => setCreateOpen(false)} className="block px-4 py-2 hover:bg-[#f1f5f9] hover:text-accent" key={to} to={to}>{label}</Link>)}</div>}</div>}
        <div className="relative"><button onClick={() => setProfileOpen((value) => !value)} className="flex items-center gap-2 rounded-lg px-2 py-1 hover:bg-[#f3f7fb]"><ProfileAvatar user={user} size="xs" className="ring-0" /><span className="hidden text-xs font-semibold text-[#1d2a38] sm:block">{user?.name || 'Admin'}</span><span className="text-xs text-muted">▾</span></button>{profileOpen && <div className="absolute right-0 top-11 w-44 rounded-md border border-line bg-panel py-2 text-sm text-ink shadow-xl"><Link className="block px-4 py-2 hover:bg-[#f1f5f9]" to="/profile">My profile</Link><Link className="block px-4 py-2 hover:bg-[#f1f5f9]" to="/reports">Reports</Link><button onClick={logout} className="block w-full px-4 py-2 text-left hover:bg-[#f1f5f9]">Sign out</button></div>}</div>
      </header>
      <main className="flex-1 bg-[var(--bg)]"><div className="page-enter mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
        {moduleLoadError && <ErrorBanner message={moduleLoadError} />}
        {user?.role !== 'superadmin' && !user?.institution && location.pathname !== '/profile' ? (
          <section className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-white p-6 shadow-sm" role="alert">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">Institution access required</p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">Your account is not assigned to an institution</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Asset and dashboard data is isolated by institution. Ask a superadmin to assign your account to the correct institution, then sign out and sign in again.
            </p>
            <p className="mt-3 text-sm text-slate-500">Your account and profile remain available; workspace data is blocked until an assignment is made.</p>
            <Link to="/profile" className="btn-outline mt-5 inline-flex">Open profile</Link>
          </section>
        ) : <ModuleAccessContext.Provider value={enabledModules}><Outlet /></ModuleAccessContext.Provider>}
      </div></main>
    </div>
    {paletteOpen && <div className="fixed inset-0 z-40 bg-[#10212a]/50 p-4 pt-[12vh]" onMouseDown={() => setPaletteOpen(false)}><div className="app-palette mx-auto max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl" onMouseDown={(event) => event.stopPropagation()}><div className="border-b border-slate-200 px-4 py-3"><input autoFocus value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search assets or type a command..." className="w-full text-sm text-[#172033] outline-none" /></div><div className="max-h-80 overflow-y-auto p-2">{search && assetResults.map((asset) => <button type="button" onClick={() => go(`/assets/${asset._id}`)} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-blue-50" key={asset._id}><span className="text-accent">▦</span><span><b className="block text-sm text-[#172033]">{asset.name}</b><small className="text-xs text-slate-500">{asset.assetTag} · {asset.status}</small></span></button>)}{!search && commands.map(([label, path, icon]) => <button type="button" onClick={() => go(path)} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-blue-50" key={path}><span className="grid h-7 w-7 place-items-center rounded bg-blue-50 text-accent">{icon}</span><span className="text-sm text-[#172033]">{label}</span><span className="ml-auto text-xs text-slate-400">↵</span></button>)}{search && !assetResults.length && <div className="p-5 text-center text-sm text-slate-500">No results found.</div>}</div><div className="border-t border-slate-200 px-4 py-2 text-[10px] text-slate-400">ESC to close · CTRL K to open</div></div></div>}
  </div>;
}


