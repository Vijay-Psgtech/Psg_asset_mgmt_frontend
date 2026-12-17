import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';

const EMPTY_FORM = { name: '', description: '', modules: [], permissions: [], memberIds: [] };
const ACTION_PERMISSIONS = [
  ['assets.create', 'Create assets'], ['assets.update', 'Edit assets'], ['assets.delete', 'Delete assets'], ['assets.archive', 'Archive and restore assets'],
  ['assignments.read', 'View assignments'], ['assignments.checkout', 'Check out assets'], ['assignments.checkin', 'Check in assets'], ['assignments.transfer', 'Transfer assignments'], ['assignments.delete', 'Remove assignment records'],
  ['kits.read', 'View kits and checkouts'], ['kits.manage', 'Create and edit kits'], ['kits.checkout', 'Check out kits'], ['kits.checkin', 'Check in kits'],
  ['maintenance.read', 'View maintenance'], ['maintenance.manage', 'Manage maintenance'], ['reports.read', 'View reports'], ['users.manage', 'Manage users'],
];

export default function PermissionGroups() {
  const [groups, setGroups] = useState([]);
  const [modules, setModules] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: groupData }, { data: moduleData }, { data: userData }] = await Promise.all([
        api.get('/permission-groups'),
        api.get('/modules'),
        api.get('/users', { params: { deleted: 'false', active: 'true' } }),
      ]);
      setGroups(groupData.groups || []);
      setModules((moduleData.modules || []).filter((module) => module.enabled && module.configurable !== false));
      setUsers(userData.users || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load permission groups.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const edit = (group) => {
    setEditingId(group._id);
    setForm({
      name: group.name,
      description: group.description || '',
      modules: group.modules || [],
      permissions: group.permissions || [],
      memberIds: (group.members || []).map((member) => member._id),
    });
    setMessage('');
  };

  const clearForm = () => {
    setEditingId('');
    setForm(EMPTY_FORM);
    setMessage('');
  };

  const toggle = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: current[field].includes(value)
        ? current[field].filter((item) => item !== value)
        : [...current[field], value],
    }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = { ...form };
      if (editingId) await api.patch(`/permission-groups/${editingId}`, payload);
      else await api.post('/permission-groups', payload);
      await load();
      clearForm();
      setMessage(editingId ? 'Permission group updated.' : 'Permission group created.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save this permission group.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (group) => {
    if (!window.confirm(`Delete the "${group.name}" group? Members will lose its additional module access.`)) return;
    setError('');
    try {
      await api.delete(`/permission-groups/${group._id}`);
      if (editingId === group._id) clearForm();
      await load();
      setMessage('Permission group deleted.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not delete this permission group.');
    }
  };

  if (loading) return <Spinner label="LOADING PERMISSION GROUPS" />;

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">People / permissions</div><h1 className="mt-2 text-3xl font-semibold text-ink">Permission groups</h1><p className="mt-1 text-sm text-muted">Grant module visibility and specific API actions to selected users. Tenant boundaries remain enforced.</p></header>
      <ErrorBanner message={error} />
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <form onSubmit={save} className="card space-y-4 p-5">
          <div className="flex items-center justify-between"><h2 className="text-lg font-semibold text-ink">{editingId ? 'Edit group' : 'Create group'}</h2>{editingId && <button type="button" className="btn-outline text-xs" onClick={clearForm}>Cancel</button>}</div>
          <label className="label">Group name<input className="input mt-2" required minLength="2" maxLength="100" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
          <label className="label">Description<textarea className="input mt-2 min-h-20" maxLength="500" value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} /></label>
          <fieldset className="space-y-2"><legend className="label">Additional modules</legend><div className="grid gap-2 sm:grid-cols-2">{modules.map((module) => <label key={module.key} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.modules.includes(module.key)} onChange={() => toggle('modules', module.key)} />{module.label}</label>)}</div></fieldset>
          <fieldset className="space-y-2"><legend className="label">Action permissions</legend><p className="text-xs text-muted">These permissions supplement standard role access for group members.</p><div className="grid gap-2 sm:grid-cols-2">{ACTION_PERMISSIONS.map(([key, label]) => <label key={key} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.permissions.includes(key)} onChange={() => toggle('permissions', key)} />{label}</label>)}</div></fieldset>
          <fieldset className="space-y-2"><legend className="label">Members</legend><div className="max-h-48 space-y-2 overflow-auto rounded border border-line p-3">{users.map((user) => <label key={user._id} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.memberIds.includes(user._id)} onChange={() => toggle('memberIds', user._id)} /><span>{user.name} <span className="text-xs text-muted">({user.email} · {user.role})</span></span></label>)}</div></fieldset>
          <button type="submit" className="btn-primary text-xs" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save group' : 'Create group'}</button>
        </form>
        <section className="space-y-3">
          {groups.length ? groups.map((group) => <article key={group._id} className="card space-y-3 p-4">
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-ink">{group.name}</h2><p className="mt-1 text-sm text-muted">{group.description || 'No description'}</p></div><div className="flex gap-2"><button type="button" className="btn-outline text-xs" onClick={() => edit(group)}>Edit</button><button type="button" className="btn-outline text-xs" onClick={() => remove(group)}>Delete</button></div></div>
            <p className="text-xs text-muted">{group.modules?.length || 0} modules · {group.permissions?.length || 0} actions · {group.members?.length || 0} members</p>
          </article>) : <EmptyState title="No permission groups" subtitle="Create a group to give members shared module visibility." />}
        </section>
      </div>
    </div>
  );
}
