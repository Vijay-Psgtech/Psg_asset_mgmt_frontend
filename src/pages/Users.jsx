import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import DetailTableRow from '../components/DetailTableRow.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const filterOptions = [
  { value: 'all', label: 'List All' },
  { value: 'superadmin', label: 'Superusers' },
  { value: 'admin', label: 'Admin Users' },
  { value: 'service_technician', label: 'Service Technicians' },
  { value: 'asset_user', label: 'Asset Users' },
  { value: 'deleted', label: 'Deleted Users' },
  { value: 'active', label: 'Active Accounts' },
  { value: 'inactive', label: 'Inactive Accounts' },
  { value: 'login-enabled', label: 'Can Log In' },
  { value: 'inventory-only', label: 'Inventory Only' },
];

function getRoleLabel(role) {
  if (role === 'superadmin') return 'Superadmin';
  if (role === 'admin') return 'Admin';
  if (role === 'service_technician') return 'Service Technician';
  return 'Asset User';
}

function getRolePill(role) {
  if (role === 'superadmin') return 'bg-violet-100 text-violet-700';
  if (role === 'admin') return 'bg-sky-100 text-sky-700';
  if (role === 'service_technician') return 'bg-amber-100 text-amber-700';
  return 'bg-emerald-100 text-emerald-700';
}

export default function Users() {
  const { user: currentUser, beginImpersonation } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [institutionsLoading, setInstitutionsLoading] = useState(currentUser?.role === 'superadmin');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [assigningUser, setAssigningUser] = useState(null);
  const [assignmentInstitutionId, setAssignmentInstitutionId] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [assignedInventory, setAssignedInventory] = useState(null);
  const [permissionGroups, setPermissionGroups] = useState([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState([]);
  const [groupDialogOpen, setGroupDialogOpen] = useState(false);
  const [assignmentError, setAssignmentError] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'asset_user',
    institutionId: '',
    loginEnabled: true,
  });

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      const activeInstitutionId = currentUser?.institution?.id || currentUser?.institution?._id;
      if (currentUser?.role === 'superadmin' && activeInstitutionId) params.institutionId = activeInstitutionId;
      if (filter !== 'all') {
        if (filter === 'deleted') params.deleted = true;
        else if (filter === 'login-enabled') params.loginEnabled = true;
        else if (filter === 'inventory-only') params.loginEnabled = false;
        else if (filter === 'active') params.active = true;
        else if (filter === 'inactive') params.active = false;
        else params.role = filter;
      }
      const { data } = await api.get('/users', { params });
      setUsers(Array.isArray(data.users) ? data.users : []);
      setPage(1);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load users.');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [filter, search, currentUser?.role, currentUser?.institution?.id, currentUser?.institution?._id]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    if (currentUser?.role !== 'superadmin') return;
    let active = true;
    setInstitutionsLoading(true);
    api.get('/institutions')
      .then(({ data }) => {
        if (active) {
          const activeInstitutions = (Array.isArray(data.institutions) ? data.institutions : [])
            .filter((institution) => institution.status === 'active');
          setInstitutions(activeInstitutions);
          const currentInstitutionId = currentUser.institution?.id || currentUser.institution?._id || '';
          setCreateForm((form) => ({
            ...form,
            institutionId: form.institutionId
              || (activeInstitutions.some((institution) => (institution.id || institution._id) === currentInstitutionId)
                ? currentInstitutionId
                : ''),
          }));
        }
      })
      .catch((err) => {
        if (active) setError(err?.response?.data?.message || 'Could not load institutions.');
      })
      .finally(() => {
        if (active) setInstitutionsLoading(false);
      });
    return () => { active = false; };
  }, [currentUser?.institution?._id, currentUser?.institution?.id, currentUser?.role]);

  const visibleUsers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return users.slice(start, start + pageSize);
  }, [users, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(users.length / pageSize));
  const selectableUsers = visibleUsers.filter((user) => (user.id || user._id) !== (currentUser?.id || currentUser?._id));

  const handleStatusToggle = async (user) => {
    try {
      await api.patch(`/users/${user.id || user._id}`, { active: !user.active });
      await loadUsers();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not update user status.');
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete ${user.name}?`)) return;
    try {
      await api.delete(`/users/${user.id || user._id}`);
      await loadUsers();
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not delete user.');
    }
  };

  const runBulkAction = async (action, updates) => {
    if (!selectedIds.length) return;
    if (['delete', 'checkin'].includes(action) && !window.confirm(`${action === 'delete' ? 'Soft-delete' : 'Check in inventory for'} ${selectedIds.length} selected users?`)) return;
    try {
      const { data } = await api.post('/users/bulk-actions', { userIds: selectedIds, action, updates });
      setNotice(action === 'password_reset' ? `${data.sent || 0} password reset link(s) sent.` : action === 'email_assigned' ? `${data.sent || 0} assigned item list(s) sent.` : 'Selected user accounts updated.');
      setSelectedIds([]);
      await loadUsers();
    } catch (err) { setError(err?.response?.data?.message || 'Bulk user action failed.'); }
  };

  const runBulkDelete = async () => {
    if (!selectedIds.length || !window.confirm(`Check in active inventory and soft-delete ${selectedIds.length} selected users?`)) return;
    try {
      await api.post('/users/bulk-actions', { userIds: selectedIds, action: 'checkin' });
      await api.post('/users/bulk-actions', { userIds: selectedIds, action: 'delete' });
      setNotice('Selected accounts were checked in and soft-deleted.');
      setSelectedIds([]);
      await loadUsers();
    } catch (err) { setError(err?.response?.data?.message || 'Could not complete bulk check-in and delete.'); }
  };

  const handleMerge = async () => {
    if (selectedIds.length !== 2) return;
    const survivor = users.find((entry) => (entry.id || entry._id) === selectedIds[0]);
    const source = users.find((entry) => (entry.id || entry._id) === selectedIds[1]);
    if (!window.confirm(`Merge ${source?.name} into ${survivor?.name}? The second selected account will be soft-deleted.`)) return;
    try {
      await api.post(`/users/${selectedIds[1]}/merge`, { targetUserId: selectedIds[0] });
      setSelectedIds([]);
      await loadUsers();
    } catch (err) { setError(err?.response?.data?.message || 'Could not merge users.'); }
  };

  const handleTransfer = async (source) => {
    const targetEmail = window.prompt('Enter the recipient email address:');
    if (!targetEmail) return;
    const target = users.find((entry) => entry.email?.toLowerCase() === targetEmail.trim().toLowerCase());
    if (!target) { setError('Recipient must be visible in this institution’s People list.'); return; }
    try {
      const { data } = await api.post(`/users/${source.id || source._id}/transfer-inventory`, { targetUserId: target.id || target._id });
      window.alert(`${data.transferred} inventory records transferred to ${target.name}.`);
    } catch (err) { setError(err?.response?.data?.message || 'Could not transfer inventory.'); }
  };

  const showAssigned = async (person) => {
    try {
      const { data } = await api.get(`/users/${person.id || person._id}/assigned-items`);
      setAssignedInventory(data);
    } catch (err) { setError(err?.response?.data?.message || 'Could not load assigned inventory.'); }
  };

  const openPermissionGroupPicker = async () => {
    try {
      const { data } = await api.get('/permission-groups');
      setPermissionGroups(data.groups || []);
      setSelectedGroupIds([]);
      setGroupDialogOpen(true);
    } catch (err) { setError(err?.response?.data?.message || 'Could not load permission groups.'); }
  };

  const openCreateForm = () => {
    setCreateError('');
    const currentInstitutionId = currentUser?.institution?.id || currentUser?.institution?._id || '';
    const selectedInstitutionId = institutions.some(
      (institution) => (institution.id || institution._id) === currentInstitutionId
    ) ? currentInstitutionId : '';
    setCreateForm({
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      role: 'asset_user',
      institutionId: selectedInstitutionId,
      loginEnabled: true,
    });
    setCreateOpen(true);
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreateError('');
    if (createForm.loginEnabled && createForm.password !== createForm.confirmPassword) {
      setCreateError('The passwords do not match.');
      return;
    }
    if (currentUser?.role === 'superadmin' && !createForm.institutionId) {
      setCreateError('Select an institution for this account.');
      return;
    }

    setCreating(true);
    try {
      await api.post('/users', {
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        ...(createForm.loginEnabled ? { password: createForm.password } : {}),
        loginEnabled: createForm.loginEnabled,
        role: currentUser?.role === 'superadmin' ? createForm.role : 'asset_user',
        ...(currentUser?.role === 'superadmin' ? { institutionId: createForm.institutionId } : {}),
      });
      setCreateOpen(false);
      setCreateForm({ name: '', email: '', password: '', confirmPassword: '', role: 'asset_user', institutionId: '', loginEnabled: true });
      await loadUsers();
    } catch (err) {
      setCreateError(err?.response?.data?.message || 'Could not create user.');
    } finally {
      setCreating(false);
    }
  };

  const openInstitutionAssignment = (targetUser) => {
    setAssignmentError('');
    setAssignmentInstitutionId(targetUser.institution?.id || targetUser.institution?._id || '');
    setAssigningUser(targetUser);
  };

  const handleInstitutionAssignment = async (event) => {
    event.preventDefault();
    if (!assignmentInstitutionId) {
      setAssignmentError('Select an institution for this account.');
      return;
    }

    setAssignmentError('');
    setAssigning(true);
    try {
      await api.patch(`/users/${assigningUser.id || assigningUser._id}`, {
        institutionId: assignmentInstitutionId,
      });
      setAssigningUser(null);
      await loadUsers();
    } catch (err) {
      setAssignmentError(err?.response?.data?.message || 'Could not assign institution.');
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#eff3f7] px-2 py-3 text-slate-700 lg:px-4">
      <div className="mx-auto max-w-[1500px] rounded-md border border-slate-200 bg-[#f4f6f8] shadow-sm">
        <div className="px-5 pt-5">
          <h1 className="text-[40px] font-light tracking-tight text-slate-700">Users</h1>
        </div>

        <div className="px-5 pb-3 pt-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="h-11 min-w-[220px] rounded border border-slate-300 bg-white px-3 text-sm text-slate-600 shadow-sm outline-none"
              >
                {filterOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => loadUsers()}
                className="h-11 rounded bg-[#3e95d1] px-5 text-sm font-medium text-white shadow-sm hover:bg-[#3388c0]"
              >
                Go
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search"
                  className="h-11 w-full rounded border border-slate-300 bg-white px-3 pr-10 text-sm text-slate-700 outline-none lg:w-72"
                />
                {search && (
                  <button type="button" onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500">×</button>
                )}
              </div>
              <button type="button" onClick={openCreateForm} disabled={currentUser?.role === 'superadmin' && institutionsLoading} className="flex h-11 w-11 items-center justify-center rounded border border-slate-300 bg-[#ecf5fb] text-lg text-slate-700 disabled:cursor-wait disabled:opacity-50" title="Create user" aria-label="Create user">＋</button>
            </div>
          </div>
        </div>

        {error && <div className="mx-5 mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {notice && <div className="mx-5 mb-3 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700" role="status">{notice}</div>}

        {selectedIds.length > 0 && <div className="mx-5 mb-3 flex flex-wrap items-center gap-2 rounded border border-sky-200 bg-sky-50 p-3 text-xs">
          <strong>{selectedIds.length} selected</strong>
          <button className="btn-outline" onClick={() => runBulkAction('checkin')}>Bulk check-in</button>
          <button className="btn-outline" onClick={() => runBulkAction('email_assigned')}>Email assigned list</button>
          <button className="btn-outline" onClick={() => runBulkAction('password_reset')}>Send reset link</button>
          <button className="btn-outline" onClick={() => runBulkAction('edit', { active: false })}>Disable accounts</button>
          <button className="btn-outline" onClick={() => runBulkAction('edit', { active: true })}>Enable accounts</button>
          <button className="btn-outline" onClick={() => { const department = window.prompt('Set department for selected users:'); if (department !== null) runBulkAction('edit', { department }); }}>Set department</button>
          <button className="btn-outline" onClick={openPermissionGroupPicker}>Set permission groups</button>
          <button className="btn-outline text-red-700" onClick={runBulkDelete}>Check in &amp; delete</button>
          <button className="btn-outline" disabled={selectedIds.length !== 2} onClick={handleMerge}>Merge selected (first keeps account)</button>
          <button className="text-slate-500 underline" onClick={() => setSelectedIds([])}>Clear</button>
        </div>}

        <div className="px-5 pb-4">
          <div className="flex flex-col gap-3 border-t border-slate-300 py-3 md:flex-row md:items-center md:justify-between">
            <div className="text-sm text-slate-500">
              Showing {users.length ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, users.length)} of {users.length} rows
            </div>

            <div className="flex items-center gap-2 text-sm text-slate-600">
              <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="h-9 rounded border border-slate-300 bg-white px-3 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
              <button type="button" className="h-9 rounded bg-[#3e95d1] px-3 text-white">{page}</button>
              <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="h-9 rounded border border-slate-300 bg-white px-3 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
              <span className="ml-2 text-slate-500">{page} of {totalPages}</span>
              <label className="ml-3 flex items-center gap-2 text-slate-500">
                <span>rows per page</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-9 rounded border border-slate-300 bg-white px-2"
                >
                  {PAGE_SIZE_OPTIONS.map((option) => (
                    <option key={option} value={option}>{option}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-separate border-spacing-0">
            <thead>
              <tr className="bg-[#dfe3e7] text-left text-sm font-semibold text-slate-700">
                <th className="border-b border-t border-slate-300 px-3 py-3"><input aria-label="Select visible users" type="checkbox" checked={selectableUsers.length > 0 && selectableUsers.every((user) => selectedIds.includes(user.id || user._id))} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, ...selectableUsers.map((user) => user.id || user._id)])] : current.filter((id) => !selectableUsers.some((user) => (user.id || user._id) === id)))} /></th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Username</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Name</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Title</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Email</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Department</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Location</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Institution</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Role</th>
                <th className="border-b border-t border-slate-300 px-3 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="10" className="px-3 py-10 text-center text-slate-500">Loading users...</td>
                </tr>
              ) : visibleUsers.length === 0 ? (
                <tr>
                  <td colSpan="10" className="px-3 py-10 text-center text-slate-500">No users found.</td>
                </tr>
              ) : (
                visibleUsers.map((user) => {
                  const userId = user.id || user._id;
                  const username = user.email?.split('@')[0] || '—';
                  const department = user.department || '—';
                  const location = user.location || '—';
                  const roleText = getRoleLabel(user.role);
                  const canManageAccount = currentUser?.role === 'superadmin'
                    || (currentUser?.role === 'admin' && user.role === 'asset_user');
                  return (
                    <DetailTableRow key={userId} record={user} title="User details" className="border-b border-slate-200 bg-white hover:bg-slate-50">
                      <td className="border-b border-slate-200 px-3 py-3"><input type="checkbox" aria-label={`Select ${user.name}`} disabled={userId === (currentUser?.id || currentUser?._id)} checked={selectedIds.includes(userId)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, userId] : current.filter((id) => id !== userId))} /></td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">{username}</td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">{user.name || '—'}</td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">{user.title || '—'}</td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-slate-200 text-[10px] text-slate-600">✉</span>
                          <span>{user.email || '—'}</span>
                        </div>
                      </td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">{department}</td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">{location}</td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle text-slate-700">{user.institution?.name || user.institution?.code || '—'}</td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle">
                        <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${getRolePill(user.role)}`}>{roleText}</span>
                      </td>
                      <td className="border-b border-slate-200 px-3 py-3 align-middle">
                        <div className="flex items-center justify-end gap-2">
                          {canManageAccount ? (
                            <>
                              <button type="button" onClick={() => showAssigned(user)} className="flex h-8 items-center justify-center rounded border border-slate-300 bg-white px-2 text-xs" title="View and print assigned items">Items</button>
                              <button type="button" onClick={() => handleTransfer(user)} className="flex h-8 items-center justify-center rounded border border-slate-300 bg-white px-2 text-xs" title="Transfer active inventory">Transfer</button>
                              {currentUser?.role === 'superadmin' && userId !== (currentUser.id || currentUser._id) && <button type="button" onClick={async () => { const reason = window.prompt('Reason for impersonation (recorded in the audit log):'); if (reason) { try { await beginImpersonation(userId, reason); navigate('/my-assets'); } catch (err) { setError(err?.response?.data?.message || 'Could not start impersonation.'); } } }} className="flex h-8 items-center justify-center rounded border border-amber-300 bg-amber-50 px-2 text-xs" title="Troubleshoot as this user">Login as</button>}
                              {currentUser?.role === 'superadmin' && (
                                <button
                                  type="button"
                                  onClick={() => openInstitutionAssignment(user)}
                                  className="flex h-8 items-center justify-center rounded border border-slate-300 bg-white px-2 text-xs text-slate-700"
                                  title="Assign institution"
                                >
                                  Assign
                                </button>
                              )}
                              <button type="button" onClick={() => handleStatusToggle(user)} className={`flex h-8 w-8 items-center justify-center rounded text-sm ${user.active ? 'bg-[#3e95d1] text-white' : 'bg-[#e7a86d] text-white'}`} title={user.active ? 'Disable account' : 'Enable account'}>{user.active ? '✓' : '⏳'}</button>
                              <button type="button" onClick={() => handleDelete(user)} className="flex h-8 w-8 items-center justify-center rounded bg-[#e76a6a] text-sm text-white" title="Delete user">✕</button>
                            </>
                          ) : <span className="text-xs text-slate-400">—</span>}
                        </div>
                      </td>
                    </DetailTableRow>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="create-user-title">
            <div>
              <h2 id="create-user-title" className="text-xl font-semibold text-slate-900">Create user</h2>
              <p className="mt-1 text-sm text-slate-500">Create a login account or an inventory-only person record.</p>
            </div>
            {createError && <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{createError}</div>}
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Full name
              <input className="input" value={createForm.name} onChange={(event) => setCreateForm((form) => ({ ...form, name: event.target.value }))} required minLength={2} maxLength={80} autoComplete="name" />
            </label>
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Email / username
              <input className="input" type="email" value={createForm.email} onChange={(event) => setCreateForm((form) => ({ ...form, email: event.target.value }))} required maxLength={254} autoComplete="email" />
            </label>
            {currentUser?.role === 'superadmin' && (
              <label className="block space-y-1 text-sm font-medium text-slate-700">
                Role
                <select className="input" value={createForm.role} onChange={(event) => setCreateForm((form) => ({ ...form, role: event.target.value }))}>
                  <option value="asset_user">Asset User</option>
                  <option value="service_technician">Service Technician</option>
                  <option value="admin">Admin</option>
                  <option value="superadmin">Superadmin</option>
                </select>
              </label>
            )}
            {currentUser?.role === 'superadmin' && (
              <label className="block space-y-1 text-sm font-medium text-slate-700">
                Institution
                <select
                  className="input"
                  value={createForm.institutionId}
                  onChange={(event) => setCreateForm((form) => ({ ...form, institutionId: event.target.value }))}
                  required
                  disabled={institutionsLoading || !institutions.length}
                >
                  <option value="">{institutionsLoading ? 'Loading institutions…' : 'Select an institution'}</option>
                  {institutions.map((institution) => (
                    <option key={institution.id || institution._id} value={institution.id || institution._id}>
                      {institution.name} {institution.code ? `(${institution.code})` : ''}
                    </option>
                  ))}
                </select>
                {!institutionsLoading && !institutions.length && <span className="block text-xs text-red-600">No active institutions available. Add or activate an institution first.</span>}
              </label>
            )}
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={createForm.loginEnabled} onChange={(event) => setCreateForm((form) => ({ ...form, loginEnabled: event.target.checked }))} />This person can log in</label>
            {createForm.loginEnabled && <>
              <label className="block space-y-1 text-sm font-medium text-slate-700">Initial password<input className="input" type="password" value={createForm.password} onChange={(event) => setCreateForm((form) => ({ ...form, password: event.target.value }))} required minLength={8} maxLength={128} autoComplete="new-password" /></label>
              <label className="block space-y-1 text-sm font-medium text-slate-700">Confirm password<input className="input" type="password" value={createForm.confirmPassword} onChange={(event) => setCreateForm((form) => ({ ...form, confirmPassword: event.target.value }))} required minLength={8} maxLength={128} autoComplete="new-password" /></label>
              <p className="text-xs text-slate-500">Passwords are stored securely and cannot be viewed later. Users can reset them from the login page.</p>
            </>}
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} disabled={creating} className="btn-outline">Cancel</button>
              <button type="submit" disabled={creating || (currentUser?.role === 'superadmin' && (institutionsLoading || !institutions.length))} className="btn-primary">{creating ? 'Creating…' : 'Create user'}</button>
            </div>
          </form>
        </div>
      )}
      {assignedInventory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" role="presentation">
          <section className="max-h-[85vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="assigned-items-title">
            <div className="flex items-center justify-between gap-3"><div><h2 id="assigned-items-title" className="text-xl font-semibold">Assigned items · {assignedInventory.user.name}</h2><p className="text-sm text-slate-500">{assignedInventory.user.email}</p></div><button className="btn-outline" onClick={() => window.print()}>Print</button></div>
            {[['Assets', assignedInventory.assets.map((entry) => `${entry.asset?.assetTag || 'Asset'} · ${entry.asset?.name || 'Unknown'} · ${entry.status}`)], ['Accessories', assignedInventory.accessories.map((entry) => `${entry.item} · qty ${entry.quantity} · ${entry.checkinDate ? 'returned' : 'checked out'}`)], ['Consumables', assignedInventory.consumables.map((entry) => `${entry.item} · qty ${entry.quantity} · issued ${new Date(entry.issuedDate).toLocaleDateString()}`)], ['Licenses', assignedInventory.licenses.map((entry) => `${entry.item}${entry.vendor ? ` · ${entry.vendor}` : ''}`)]].map(([title, entries]) => <section key={title}><h3 className="mb-2 text-sm font-semibold">{title}</h3>{entries.length ? <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">{entries.map((entry, index) => <li key={`${title}-${index}`}>{entry}</li>)}</ul> : <p className="text-sm text-slate-400">None</p>}</section>)}
            <div className="flex justify-end"><button className="btn-outline" onClick={() => setAssignedInventory(null)}>Close</button></div>
          </section>
        </div>
      )}
      {groupDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="bulk-groups-title">
            <h2 id="bulk-groups-title" className="text-xl font-semibold">Set permission groups</h2>
            <p className="text-sm text-slate-500">The selected users will receive exactly these groups.</p>
            <div className="max-h-72 space-y-2 overflow-y-auto">{permissionGroups.map((group) => <label key={group._id} className="flex items-start gap-2 rounded border border-slate-200 p-3 text-sm"><input type="checkbox" checked={selectedGroupIds.includes(group._id)} onChange={(event) => setSelectedGroupIds((current) => event.target.checked ? [...current, group._id] : current.filter((id) => id !== group._id))} /><span><strong>{group.name}</strong>{group.description && <span className="block text-xs text-slate-500">{group.description}</span>}</span></label>)}{!permissionGroups.length && <p className="text-sm text-slate-500">No permission groups are configured.</p>}</div>
            <div className="flex justify-end gap-2"><button className="btn-outline" onClick={() => setGroupDialogOpen(false)}>Cancel</button><button className="btn-primary" disabled={!permissionGroups.length} onClick={async () => { await runBulkAction('edit', { permissionGroups: selectedGroupIds }); setGroupDialogOpen(false); }}>Apply groups</button></div>
          </section>
        </div>
      )}
      {assigningUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form onSubmit={handleInstitutionAssignment} className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="assign-institution-title">
            <div>
              <h2 id="assign-institution-title" className="text-xl font-semibold text-slate-900">Assign institution</h2>
              <p className="mt-1 text-sm text-slate-500">{assigningUser.name} · {assigningUser.email}</p>
            </div>
            {assignmentError && <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{assignmentError}</div>}
            <label className="block space-y-1 text-sm font-medium text-slate-700">
              Institution
              <select className="input" value={assignmentInstitutionId} onChange={(event) => setAssignmentInstitutionId(event.target.value)} required>
                <option value="">Select an institution</option>
                {institutions.map((institution) => (
                  <option key={institution.id || institution._id} value={institution.id || institution._id}>
                    {institution.name} {institution.code ? `(${institution.code})` : ''}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-xs text-slate-500">The user should sign out and back in after assignment. This does not reveal or change their password.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setAssigningUser(null)} disabled={assigning} className="btn-outline">Cancel</button>
              <button type="submit" disabled={assigning || !institutions.length} className="btn-primary">{assigning ? 'Assigning…' : 'Assign institution'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
