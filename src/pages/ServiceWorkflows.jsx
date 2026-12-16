import { useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/client.js';
import DetailTableRow from '../components/DetailTableRow.jsx';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';
import { ModuleAccessContext } from '../layouts/AppLayout.jsx';
import IntegrationCredentialModal from '../components/IntegrationCredentialModal.jsx';

const WORKFLOWS = {
  tasks: {
    title: 'Tasks',
    description: 'Assign and track operational work.',
    statuses: ['open', 'in_progress', 'blocked', 'completed', 'cancelled'],
    fields: [['dueAt', 'Due date', 'datetime-local']],
  },
  problems: {
    title: 'Problems',
    description: 'Track recurring incidents, root causes, and resolutions.',
    statuses: ['open', 'investigating', 'known_error', 'resolved', 'closed'],
    fields: [['impact', 'Impact'], ['rootCause', 'Root cause'], ['resolution', 'Resolution']],
  },
  changes: {
    title: 'Changes',
    description: 'Record planned changes and route them through configured approval stages.',
    statuses: ['pending_approval', 'approved', 'rejected', 'scheduled', 'implementing', 'completed', 'cancelled'],
    fields: [['impact', 'Impact'], ['risk', 'Risk'], ['windowStart', 'Window starts', 'datetime-local'], ['windowEnd', 'Window ends', 'datetime-local']],
  },
  releases: {
    title: 'Releases',
    description: 'Plan and record release testing and outcomes.',
    statuses: ['planned', 'testing', 'ready', 'deployed', 'rolled_back', 'cancelled'],
    fields: [['version', 'Version'], ['environment', 'Environment'], ['windowStart', 'Window starts', 'datetime-local'], ['windowEnd', 'Window ends', 'datetime-local']],
  },
  'knowledge-base': {
    title: 'Knowledge Base',
    description: 'Publish institution-scoped help articles.',
    statuses: ['draft', 'published', 'archived'],
    fields: [['category', 'Category'], ['body', 'Article content', 'textarea']],
  },
  'deployment-tracking': {
    title: 'Deployment tracking',
    description: 'Track deployment plans and manually reported results. This page does not install agents, run commands, or deploy software.',
    statuses: ['planned', 'approved', 'scheduled', 'completed', 'failed', 'cancelled'],
    fields: [['version', 'Version'], ['environment', 'Environment'], ['dueAt', 'Planned date', 'datetime-local']],
  },
};

const SINGULAR_LABELS = {
  tasks: 'Task',
  problems: 'Problem',
  changes: 'Change',
  releases: 'Release',
  'knowledge-base': 'Article',
  'deployment-tracking': 'Deployment',
};

const API_PATHS = {
  'knowledge-base': 'knowledge',
  'deployment-tracking': 'deployments',
};

function makeEmptyForm() {
  return { title: '', description: '', priority: 'normal', category: '', assignee: '', dueAt: '', impact: '', risk: '', rootCause: '', resolution: '', windowStart: '', windowEnd: '', version: '', environment: '', body: '' };
}

export default function ServiceWorkflows({ kind }) {
  const definition = WORKFLOWS[kind] || null;
  const apiPath = API_PATHS[kind] || kind;
  const { user } = useAuth();
  const enabledModules = useContext(ModuleAccessContext);
  const [rows, setRows] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [form, setForm] = useState(makeEmptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [callbackCredential, setCallbackCredential] = useState(null);
  const canManage = ['service_technician', 'admin', 'superadmin'].includes(user?.role);
  const canCreate = canManage || (kind === 'changes' && user?.role === 'asset_user');

  const load = useCallback(async () => {
    if (!definition) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/${apiPath}`);
      setRows(data.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not load ${definition.title.toLowerCase()}.`);
    } finally {
      setLoading(false);
    }
  }, [apiPath, definition]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!canManage || !enabledModules?.has('people')) return;
    const institutionId = user?.institution?._id || user?.institution;
    if (user?.role === 'superadmin' && !institutionId) {
      setAssignees([]);
      return;
    }
    const params = user?.role === 'superadmin' && institutionId ? { institutionId } : undefined;
    api.get('/users', { params })
      .then(({ data }) => setAssignees((data.users || []).filter((person) => person.active)))
      .catch((requestError) => setError(requestError.response?.data?.message || 'Could not load eligible task assignees.'));
  }, [canManage, enabledModules, user]);

  if (!definition) return <EmptyState title="Module not found" />;

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    const payload = { ...form };
    if (!payload.assignee) delete payload.assignee;
    for (const field of ['dueAt', 'windowStart', 'windowEnd']) {
      payload[field] = payload[field] ? new Date(payload[field]).toISOString() : undefined;
    }
    for (const field of Object.keys(payload)) {
      if (payload[field] === '') delete payload[field];
    }
    try {
      await api.post(`/${apiPath}`, payload);
      setForm(makeEmptyForm());
      setMessage(kind === 'changes' ? 'Change submitted for approval.' : `${SINGULAR_LABELS[kind]} created.`);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || `Could not create ${definition.title.toLowerCase()}.`);
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (record, status) => {
    try {
      await api.patch(`/${apiPath}/${record._id}`, { status, note: 'Status updated' });
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update status.');
    }
  };

  const issueCallbackCredential = async (record) => {
    try {
      const { data } = await api.post(`/deployments/${record._id}/callback-credential`);
      setCallbackCredential({ ...data, endpoint: '/api/deployment-callbacks/status' });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not issue deployment callback credentials.');
    }
  };

  return (
    <div className="space-y-5">
      <header>
        <div className="dashboard-eyebrow">Service management</div>
        <h1 className="mt-2 text-3xl font-semibold text-ink">{definition.title}</h1>
        <p className="mt-1 text-sm text-muted">{definition.description}</p>
      </header>
      <ErrorBanner message={error} />
      {message && <p className="text-sm text-emerald-700">{message}</p>}

      {canCreate && (
        <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-2">
          <label className="label">Title<input className="input mt-2" required minLength={3} maxLength={180} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
          <label className="label">Priority<select className="input mt-2" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>{['low', 'normal', 'high', 'urgent'].map((priority) => <option key={priority} value={priority}>{priority}</option>)}</select></label>
          {kind === 'tasks' && <label className="label">Assignee<select className="input mt-2" value={form.assignee} onChange={(event) => setForm({ ...form, assignee: event.target.value })}><option value="">Unassigned</option>{assignees.map((person) => <option value={person._id} key={person._id}>{person.name} ({person.email})</option>)}</select></label>}
          {definition.fields.map(([key, label, type]) => (
            <label className={`label ${type === 'textarea' ? 'sm:col-span-2' : ''}`} key={key}>
              {label}
              {type === 'textarea'
                ? <textarea className="input mt-2 min-h-32" value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} required={kind === 'knowledge-base' && key === 'body'} />
                : <input className="input mt-2" type={type || 'text'} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} />}
            </label>
          ))}
          <label className="label sm:col-span-2">Description<textarea className="input mt-2 min-h-20" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required={kind === 'changes'} /></label>
          <div className="flex justify-end sm:col-span-2"><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Saving…' : `Create ${SINGULAR_LABELS[kind] || definition.title.replace(/s$/, '')}`}</button></div>
        </form>
      )}
      {!canManage && kind === 'tasks' && <p className="text-xs text-muted">You can see tasks assigned to you or requested by you. Ask an administrator to create or assign tasks.</p>}
      {canManage && kind === 'tasks' && !enabledModules?.has('people') && <p className="text-xs text-muted">The People module is disabled, so new tasks can be created without an assignee.</p>}

      <section className="dashboard-panel overflow-x-auto">
        {loading ? <Spinner label={`LOADING ${definition.title.toUpperCase()}`} /> : rows.length ? (
          <table className="data-table w-full min-w-[850px] text-left">
            <thead><tr><th>Title</th><th>Status</th><th>Priority</th><th>Owner</th><th>Due</th><th>Details</th>{canManage && <th>Update</th>}</tr></thead>
            <tbody>{rows.map((record) => (
              <DetailTableRow key={record._id} record={record} title={`${SINGULAR_LABELS[kind] || definition.title} details`}>
                <td className="font-semibold">{record.title}<div className="max-w-sm truncate text-xs font-normal text-muted">{record.description}</div></td>
                <td>{record.status.replaceAll('_', ' ')}</td>
                <td>{record.priority}</td>
                <td>{record.assignee?.name || record.requestedBy?.name || '—'}</td>
                <td>{record.dueAt ? new Date(record.dueAt).toLocaleString() : '—'}</td>
                <td className="max-w-xs text-xs text-muted">{record.body || record.rootCause || record.version || record.environment || record.impact || '—'}</td>
                {canManage && <td>{kind === 'changes' && record.status === 'pending_approval' ? <span className="text-xs text-muted">Approval pending</span> : <select className="input text-xs" value={record.status} onChange={(event) => updateStatus(record, event.target.value)}>{definition.statuses.filter((status) => kind !== 'changes' || !['pending_approval', 'approved', 'rejected'].includes(status)).map((status) => <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>)}</select>}{kind === 'deployment-tracking' && <button type="button" className="mt-2 text-xs text-accent" onClick={() => issueCallbackCredential(record)}>Issue callback credential</button>}</td>}
              </DetailTableRow>
            ))}</tbody>
          </table>
        ) : <EmptyState title={`No ${definition.title.toLowerCase()} yet`} subtitle="Create a record to start tracking this workflow." />}
      </section>
      {kind === 'deployment-tracking' && <IntegrationCredentialModal title="Deployment status callback credential" credential={callbackCredential} onClose={() => setCallbackCredential(null)} />}
    </div>
  );
}
