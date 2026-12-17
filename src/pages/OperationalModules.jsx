import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../api/client.js';
import DetailTableRow from '../components/DetailTableRow.jsx';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';
import IntegrationCredentialModal from '../components/IntegrationCredentialModal.jsx';

const ENDPOINT_SAMPLE = JSON.stringify([{
  hostname: 'WS-001',
  serialNumber: 'SERIAL-001',
  manufacturer: 'Example',
  model: 'Workstation',
  operatingSystem: 'Windows',
  osVersion: '11',
  lastSeenAt: new Date().toISOString(),
  patchLevel: '2026-01',
  patchStatus: 'up_to_date',
  software: [{ name: 'Example App', version: '1.0', publisher: 'Example Inc.' }],
  vulnerabilities: [{ reference: 'CVE-2026-0001', severity: 'low', title: 'Example advisory', status: 'open' }],
}], null, 2);

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === '"' && text[index + 1] === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && character === ',') {
      row.push(field);
      field = '';
    } else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && text[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  row.push(field);
  if (row.some((cell) => cell.trim())) rows.push(row);
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  if (rows.length < 2) throw new Error('CSV must include a header and at least one endpoint.');
  const headers = rows[0].map((header) => header.trim());
  return rows.slice(1).map((cells) => Object.fromEntries(headers.map((header, index) => [header, cells[index]?.trim() || ''])));
}

function Vendors() {
  const [vendors, setVendors] = useState([]);
  const [form, setForm] = useState({ name: '', contactName: '', email: '', phone: '', website: '', address: '', notes: '', status: 'active' });
  const [editing, setEditing] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/vendors');
      setVendors(data.data || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load vendors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const reset = () => {
    setEditing('');
    setForm({ name: '', contactName: '', email: '', phone: '', website: '', address: '', notes: '', status: 'active' });
  };
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) await api.patch(`/vendors/${editing}`, form);
      else await api.post('/vendors', form);
      reset();
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save vendor.');
    } finally {
      setSaving(false);
    }
  };
  const edit = (vendor) => {
    setEditing(vendor._id);
    setForm(Object.fromEntries(Object.keys(form).map((key) => [key, vendor[key] || ''])));
  };
  const remove = async (vendor) => {
    if (!window.confirm(`Delete ${vendor.name}? Linked vendors must be marked inactive instead.`)) return;
    try {
      await api.delete(`/vendors/${vendor._id}`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete vendor.');
    }
  };

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Purchasing / vendors</div><h1 className="mt-2 text-3xl font-semibold text-ink">Vendors</h1><p className="mt-1 text-sm text-muted">Institution-scoped supplier directory.</p></header>
      <ErrorBanner message={error} />
      <form onSubmit={save} className="card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ['name', 'Vendor name', true], ['contactName', 'Contact name'], ['email', 'Email'],
          ['phone', 'Phone'], ['website', 'Website'], ['address', 'Address'],
        ].map(([key, label, required]) => (
          <label className="label" key={key}>{label}<input className="input mt-2" value={form[key]} onChange={(event) => change(key, event.target.value)} required={required} /></label>
        ))}
        <label className="label">Status<select className="input mt-2" value={form.status} onChange={(event) => change('status', event.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <label className="label sm:col-span-2">Notes<textarea className="input mt-2" value={form.notes} onChange={(event) => change('notes', event.target.value)} /></label>
        <div className="flex items-end justify-end gap-2"><button type="button" className="btn-outline text-xs" onClick={reset}>Clear</button><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Saving…' : editing ? 'Update vendor' : 'Add vendor'}</button></div>
      </form>
      <section className="dashboard-panel overflow-x-auto">
        {loading ? <Spinner label="LOADING VENDORS" /> : vendors.length ? (
          <table className="data-table w-full min-w-[700px] text-left"><thead><tr><th>Name</th><th>Contact</th><th>Email</th><th>Phone</th><th>Status</th><th className="text-right">Actions</th></tr></thead><tbody>
            {vendors.map((vendor) => <DetailTableRow key={vendor._id} record={vendor} title="Vendor details"><td className="font-semibold">{vendor.name}</td><td>{vendor.contactName || '—'}</td><td>{vendor.email || '—'}</td><td>{vendor.phone || '—'}</td><td>{vendor.status}</td><td className="text-right"><button className="mr-3 text-xs text-accent" onClick={() => edit(vendor)}>Edit</button><button className="text-xs text-red-600" onClick={() => remove(vendor)}>Delete</button></td></DetailTableRow>)}
          </tbody></table>
        ) : <EmptyState title="No vendors yet" subtitle="Add a vendor to build the institution's supplier directory." />}
      </section>
    </div>
  );
}

function Approvals() {
  const { user } = useAuth();
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ requestType: 'hardware', title: '', category: '', amount: '', description: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canReview = ['admin', 'superadmin'].includes(user?.role);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/approvals');
      setRows(data.data || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load approval requests.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/approvals', { ...form, amount: form.amount === '' ? undefined : Number(form.amount) });
      setForm({ requestType: 'hardware', title: '', category: '', amount: '', description: '' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not submit approval request.');
    } finally {
      setSaving(false);
    }
  };
  const review = async (row, decision) => {
    const enteredNotes = window.prompt(`Optional notes for ${decision}:`);
    if (enteredNotes === null) return;
    const notes = enteredNotes;
    try {
      await api.patch(`/approvals/${row._id}/review`, { decision, notes });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not review request.');
    }
  };

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Service desk / approvals</div><h1 className="mt-2 text-3xl font-semibold text-ink">Approval queue</h1><p className="mt-1 text-sm text-muted">Submit and review institution-scoped hardware, software, access, and change requests.</p></header>
      <ErrorBanner message={error} />
      <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-2">
        <label className="label">Request type<select className="input mt-2" value={form.requestType} onChange={(event) => setForm({ ...form, requestType: event.target.value })}>{['hardware', 'software', 'access', 'change'].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="label">Title<input className="input mt-2" required minLength={3} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label className="label">Category<input className="input mt-2" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /></label>
        <label className="label">Amount (optional)<input className="input mt-2" type="number" min="0" step="0.01" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label>
        <label className="label sm:col-span-2">Details<textarea className="input mt-2" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <div className="flex justify-end sm:col-span-2"><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Submitting…' : 'Submit request'}</button></div>
      </form>
      <section className="dashboard-panel overflow-x-auto">
        {loading ? <Spinner label="LOADING APPROVALS" /> : rows.length ? (
          <table className="data-table w-full min-w-[800px] text-left"><thead><tr><th>Request</th><th>Requester</th><th>Type</th><th>Amount</th><th>Status</th><th>Review</th></tr></thead><tbody>
            {rows.map((row) => {
              const stage = row.approvalStages?.[row.currentStageIndex];
              return <DetailTableRow key={row._id} record={row} title="Approval request details"><td><strong>{row.title}</strong><div className="text-xs text-muted">{row.description || row.reviewNotes || ''}</div></td><td>{row.requestedBy?.name || 'You'}</td><td>{row.requestType}</td><td>{row.amount ?? '—'}</td><td>{row.status}{row.status === 'pending' && row.approvalStages?.length ? <div className="text-xs text-muted">Stage {row.currentStageIndex + 1} of {row.approvalStages.length}{stage?.role ? ` · ${stage.role}` : ''}</div> : null}</td><td>{canReview && row.status === 'pending' ? <div className="flex gap-2"><button className="text-xs text-emerald-700" onClick={() => review(row, 'approved')}>Approve</button><button className="text-xs text-red-600" onClick={() => review(row, 'rejected')}>Reject</button></div> : row.reviewedBy?.name || '—'}</td></DetailTableRow>;
            })}
          </tbody></table>
        ) : <EmptyState title="No approval requests" subtitle="New requests will appear here for the requester and institution reviewers." />}
      </section>
    </div>
  );
}

function Tickets() {
  const { user } = useAuth();
  const institutionId = String(user?.institution?._id || user?.institution || '');
  const [rows, setRows] = useState([]);
  const [configuration, setConfiguration] = useState({});
  const [form, setForm] = useState({ title: '', description: '', category: '', supportGroup: '', priority: 'normal' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const canManage = ['service_technician', 'admin', 'superadmin'].includes(user?.role);
  const load = useCallback(async () => {
    if (!institutionId) {
      setRows([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setRows([]);
    try {
      const { data } = await api.get('/tickets');
      setRows(data.data || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load tickets.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!institutionId) {
      setConfiguration({});
      return undefined;
    }
    api.get('/tickets/configuration')
      .then(({ data }) => setConfiguration(data.configuration || {}))
      .catch((err) => setError(err.response?.data?.message || 'Could not load ticket configuration.'));
    return undefined;
  }, [institutionId]);
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/tickets', form);
      setForm({ title: '', description: '', category: '', supportGroup: '', priority: 'normal' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create ticket.');
    } finally {
      setSaving(false);
    }
  };
  const updateStatus = async (ticket, status) => {
    try {
      await api.patch(`/tickets/${ticket._id}`, { status });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update ticket.');
    }
  };
  const addComment = async (ticket) => {
    const comment = window.prompt(`Add a response to ${ticket.number}:`);
    if (comment === null || !comment.trim()) return;
    try {
      await api.patch(`/tickets/${ticket._id}`, { comment });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add ticket response.');
    }
  };
  const slaState = (dueAt, completedAt) => {
    if (!dueAt) return 'Not configured';
    if (completedAt) return new Date(completedAt) <= new Date(dueAt) ? 'Met' : 'Breached';
    return new Date() <= new Date(dueAt) ? 'On time' : 'Breached';
  };

  if (!institutionId) return <div className="space-y-4"><header><div className="dashboard-eyebrow">Service desk / tickets</div><h1 className="mt-2 text-3xl font-semibold text-ink">Support tickets</h1></header><p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select an institution to view and create support tickets.</p></div>;

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Service desk / tickets</div><h1 className="mt-2 text-3xl font-semibold text-ink">Support tickets</h1><p className="mt-1 text-sm text-muted">Create requests, track status, and apply institution-configured SLA deadlines.</p></header>
      <ErrorBanner message={error} />
      <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-2">
        {configuration.templates?.length > 0 && <label className="label sm:col-span-2">Template<select className="input mt-2" value="" onChange={(event) => {
          const template = configuration.templates.find((item) => item.name === event.target.value);
          if (template) setForm((current) => ({ ...current, title: template.subject || current.title, description: template.body || current.description }));
        }}><option value="">Start from blank</option>{configuration.templates.map((template) => <option key={template.name} value={template.name}>{template.name}</option>)}</select></label>}
        <label className="label">Title<input className="input mt-2" required minLength={3} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label className="label">Category{configuration.ticketCategories?.length ? <select className="input mt-2" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option value="">Select category</option>{configuration.ticketCategories.map((category) => <option key={category} value={category}>{category}</option>)}</select> : <input className="input mt-2" required value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Use a configured category" />}</label>
        <label className="label">Support group{configuration.supportGroups?.length ? <select className="input mt-2" value={form.supportGroup} onChange={(event) => setForm({ ...form, supportGroup: event.target.value })}><option value="">Unassigned</option>{configuration.supportGroups.map((group) => <option key={group} value={group}>{group}</option>)}</select> : <input className="input mt-2" value={form.supportGroup} onChange={(event) => setForm({ ...form, supportGroup: event.target.value })} placeholder="Optional configured group" />}</label>
        <label className="label">Priority<select className="input mt-2" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>{['low', 'normal', 'high', 'urgent'].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="label sm:col-span-2">Description<textarea className="input mt-2" required value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
        <div className="flex justify-end sm:col-span-2"><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Submitting…' : 'Create ticket'}</button></div>
      </form>
      <section className="dashboard-panel overflow-x-auto">
        {loading ? <Spinner label="LOADING TICKETS" /> : rows.length ? (
          <table className="data-table w-full min-w-[1000px] text-left"><thead><tr><th>Ticket</th><th>Requester</th><th>Priority</th><th>Status</th><th>Group</th><th>Response SLA</th><th>Resolution SLA</th><th>Actions</th></tr></thead><tbody>
            {rows.map((ticket) => <DetailTableRow key={ticket._id} record={ticket} title="Ticket details"><td><strong>{ticket.number} · {ticket.title}</strong><div className="text-xs text-muted">{ticket.category}</div></td><td>{ticket.requester?.name || 'You'}</td><td>{ticket.priority}</td><td>{ticket.status.replace('_', ' ')}</td><td>{ticket.supportGroup || '—'}</td><td>{slaState(ticket.responseDueAt, ticket.firstResponseAt)}</td><td>{slaState(ticket.resolutionDueAt, ticket.resolvedAt)}</td><td>{canManage ? <div className="flex flex-col gap-1"><select className="input text-xs" value={ticket.status} onChange={(event) => updateStatus(ticket, event.target.value)}>{['open', 'in_progress', 'waiting', 'resolved', 'closed'].map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}</select><button className="text-left text-xs text-accent" onClick={() => addComment(ticket)}>Add response</button></div> : ticket.comments?.length ? `${ticket.comments.length} response(s)` : '—'}</td></DetailTableRow>)}
          </tbody></table>
        ) : <EmptyState title="No tickets yet" subtitle="Create a support ticket to begin tracking work and SLA performance." />}
      </section>
    </div>
  );
}

function Endpoints() {
  const [rows, setRows] = useState([]);
  const [value, setValue] = useState(ENDPOINT_SAMPLE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [credential, setCredential] = useState(null);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/endpoints');
      setRows(data.data || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load endpoint inventory.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const importRecords = async (records) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/endpoints/import', { records });
      setMessage(`${data.imported} endpoint record${data.imported === 1 ? '' : 's'} imported.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not import endpoint records.');
    } finally {
      setSaving(false);
    }
  };
  const submitJson = async (event) => {
    event.preventDefault();
    try {
      const records = JSON.parse(value);
      if (!Array.isArray(records)) throw new Error('JSON must be an array of endpoint records.');
      await importRecords(records);
    } catch (err) {
      setError(err instanceof SyntaxError ? 'Enter valid JSON.' : err.message);
    }
  };
  const uploadCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const records = parseCsv(await file.text());
      const normalized = records.map((record) => ({
        ...record,
        ...(record.patchStatus === '' ? { patchStatus: undefined } : {}),
        ...(record.lastSeenAt ? { lastSeenAt: new Date(record.lastSeenAt).toISOString() } : {}),
        ...(record.software ? { software: JSON.parse(record.software) } : {}),
        ...(record.vulnerabilities ? { vulnerabilities: JSON.parse(record.vulnerabilities) } : {}),
      }));
      await importRecords(normalized);
    } catch (err) {
      setError(err.message || 'Could not read the CSV file.');
    } finally {
      event.target.value = '';
    }
  };
  const downloadTemplate = () => {
    const blob = new Blob(['hostname,serialNumber,manufacturer,model,operatingSystem,osVersion,lastSeenAt,patchLevel,patchStatus,software,vulnerabilities\nWS-001,SERIAL-001,Example,Workstation,Windows,11,2026-01-01T10:00:00.000Z,2026-01,up_to_date,"[{""name"":""Example App"",""version"":""1.0""}]","[{""reference"":""CVE-2026-0001"",""severity"":""low"",""title"":""Example advisory"",""status"":""open""}]"\n'], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'endpoint-inventory-template.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };
  const issueCollectorCredential = async (endpoint) => {
    try {
      const { data } = await api.post(`/endpoints/${endpoint._id}/collector-credential`);
      setCredential({ ...data, endpoint: '/api/endpoint-collector/snapshot' });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not issue collector credentials.');
    }
  };
  const revokeCollectorCredential = async (endpoint) => {
    if (!window.confirm(`Revoke the collector credential for ${endpoint.hostname}?`)) return;
    try {
      await api.delete(`/endpoints/${endpoint._id}/collector-credential`);
      setMessage(`Collector credential revoked for ${endpoint.hostname}.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not revoke collector credentials.');
    }
  };

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Inventory / endpoints</div><h1 className="mt-2 text-3xl font-semibold text-ink">Endpoint inventory</h1><p className="mt-1 text-sm text-muted">Manual snapshots or signed, inventory-only collector snapshots. No remote commands or software installation are supported.</p></header>
      <ErrorBanner message={error} />{message && <p className="text-sm text-emerald-700">{message}</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={submitJson} className="card space-y-3 p-5"><div className="flex items-center justify-between"><strong>Import JSON</strong><button type="button" className="text-xs text-accent" onClick={downloadTemplate}>CSV template</button></div><textarea className="input min-h-56 font-mono text-xs" value={value} onChange={(event) => setValue(event.target.value)} /><p className="text-xs text-muted">Import up to 500 records. Each record requires a hostname and serial number; software may be a JSON array.</p><div className="flex flex-wrap items-center justify-between gap-2"><label className="btn-outline cursor-pointer text-xs">Choose CSV<input type="file" accept=".csv,text/csv" className="sr-only" onChange={uploadCsv} /></label><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Importing…' : 'Import JSON records'}</button></div></form>
        <section className="card p-5"><h2 className="font-semibold text-ink">Collector rules</h2><ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted"><li>Collector credentials are generated per endpoint and shown once.</li><li>Snapshots are HMAC-signed and can update inventory fields only.</li><li>Serial numbers must match the enrolled endpoint.</li><li>No remote commands, software installation, or vulnerability scans are supported.</li></ul></section>
      </div>
      <section className="dashboard-panel overflow-x-auto">
        {loading ? <Spinner label="LOADING ENDPOINTS" /> : rows.length ? (
          <table className="data-table w-full min-w-[1100px] text-left"><thead><tr><th>Hostname</th><th>Serial</th><th>Operating system</th><th>Patch level</th><th>Compliance</th><th>Installed software</th><th>Open findings</th><th>Source / last seen</th><th>Collector</th></tr></thead><tbody>
            {rows.map((row) => <DetailTableRow key={row._id} record={row} title="Endpoint details"><td className="font-semibold">{row.hostname}</td><td>{row.serialNumber}</td><td>{[row.operatingSystem, row.osVersion].filter(Boolean).join(' ') || '—'}</td><td>{row.patchLevel || '—'}</td><td>{row.patchStatus.replace('_', ' ')}</td><td>{row.software?.length || 0}</td><td>{row.vulnerabilities?.filter((item) => item.status !== 'remediated').length || 0}</td><td>{row.source === 'collector' ? 'Signed collector' : 'Manual import'}<div className="text-xs text-muted">{row.lastSeenAt ? new Date(row.lastSeenAt).toLocaleDateString() : '—'}</div></td><td><div className="flex flex-col items-start gap-1"><button className="text-xs text-accent" onClick={() => issueCollectorCredential(row)}>{row.collectorEnabled ? 'Rotate credential' : 'Issue credential'}</button>{row.collectorEnabled && <button className="text-xs text-red-600" onClick={() => revokeCollectorCredential(row)}>Revoke</button>}</div></td></DetailTableRow>)}
          </tbody></table>
        ) : <EmptyState title="No endpoint records" subtitle="Import a CSV or JSON snapshot to populate endpoint inventory." />}
      </section>
      <IntegrationCredentialModal title="Signed endpoint collector credential" credential={credential} onClose={() => setCredential(null)} />
    </div>
  );
}

function Setup() {
  const { user } = useAuth();
  const institutionId = String(user?.institution?._id || user?.institution || '');
  const [config, setConfig] = useState({});
  const [form, setForm] = useState({ auditIntervalDays: 90, ticketCategories: '', supportGroups: '', slaRules: '[]', businessHours: '{"timezone":"Asia/Kolkata","workingDays":[1,2,3,4,5],"startTime":"09:00","endTime":"17:00","holidays":[]}', templates: '[]', automationRules: '[]', approvalPolicies: '[]' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    if (!institutionId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.get('/setup');
      const current = data.configuration || {};
      setConfig(current);
      setForm({
        auditIntervalDays: current.auditIntervalDays || 90,
        ticketCategories: (current.ticketCategories || []).join('\n'),
        supportGroups: (current.supportGroups || []).join('\n'),
        slaRules: JSON.stringify(current.slaRules || [], null, 2),
        businessHours: JSON.stringify(current.businessHours || { timezone: 'Asia/Kolkata', workingDays: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '17:00', holidays: [] }, null, 2),
        templates: JSON.stringify(current.templates || [], null, 2),
        automationRules: JSON.stringify(current.automationRules || [], null, 2),
        approvalPolicies: JSON.stringify(current.approvalPolicies || [], null, 2),
      });
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load setup configuration.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);
  useEffect(() => { load(); }, [load]);
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        auditIntervalDays: Number(form.auditIntervalDays),
        ticketCategories: form.ticketCategories.split('\n').map((item) => item.trim()).filter(Boolean),
        supportGroups: form.supportGroups.split('\n').map((item) => item.trim()).filter(Boolean),
        slaRules: JSON.parse(form.slaRules),
        businessHours: JSON.parse(form.businessHours),
        templates: JSON.parse(form.templates),
        automationRules: JSON.parse(form.automationRules),
        approvalPolicies: JSON.parse(form.approvalPolicies),
      };
      const { data } = await api.patch('/setup', payload);
      setConfig(data.configuration || payload);
      setMessage('Configuration saved.');
    } catch (err) {
      setError(err instanceof SyntaxError ? 'Rules, templates, automations, and policies must be valid JSON.' : err.response?.data?.message || 'Could not save configuration.');
    } finally {
      setSaving(false);
    }
  };
  const jsonFields = [
    ['slaRules', 'SLA rules', '[{"name":"Urgent","priority":"urgent","responseHours":1,"resolutionHours":8}]'],
    ['templates', 'Request templates', '[{"name":"Hardware request","subject":"New hardware","body":"Describe the business need"}]'],
    ['businessHours', 'Business hours and holidays', '{"timezone":"Asia/Kolkata","workingDays":[1,2,3,4,5],"startTime":"09:00","endTime":"17:00","holidays":[{"date":"2026-01-26","name":"Holiday"}]}'],
    ['approvalPolicies', 'Approval policies', '[{"requestType":"change","approverRoles":["admin","superadmin"]}]'],
    ['automationRules', 'Automation rules', '[{"name":"Notify requester","trigger":"approval_approved","action":"notify_requester","enabled":true}]'],
  ];
  if (!institutionId) return <div className="space-y-4"><header><div className="dashboard-eyebrow">Settings / service setup</div><h1 className="mt-2 text-3xl font-semibold text-ink">Service setup</h1></header><p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select an institution to manage service configuration.</p></div>;
  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Settings / service setup</div><h1 className="mt-2 text-3xl font-semibold text-ink">Service setup</h1><p className="mt-1 text-sm text-muted">Configure institution-specific categories, support groups, SLAs, templates, approval routing, and safe automation rules.</p></header>
      <ErrorBanner message={error} />{message && <p className="text-sm text-emerald-700">{message}</p>}
      {loading ? <Spinner label="LOADING CONFIGURATION" /> : <form onSubmit={save} className="card space-y-5 p-5">
        <label className="label block max-w-xs">Asset audit interval (days)<input className="input mt-2" type="number" min="1" max="3650" required value={form.auditIntervalDays} onChange={(event) => setForm({ ...form, auditIntervalDays: event.target.value })} /><span className="mt-1 block text-xs font-normal text-muted">Default is 90 days (quarterly); individual assets can override their next due date.</span></label>
        <label className="label">Ticket categories <span className="font-normal text-muted">(one per line)</span><textarea className="input mt-2 min-h-24" value={form.ticketCategories} onChange={(event) => setForm({ ...form, ticketCategories: event.target.value })} /></label>
        <label className="label">Support groups <span className="font-normal text-muted">(one per line)</span><textarea className="input mt-2 min-h-24" value={form.supportGroups} onChange={(event) => setForm({ ...form, supportGroups: event.target.value })} /></label>
        <div className="grid gap-5 lg:grid-cols-2">{jsonFields.map(([key, label, placeholder]) => <label key={key} className="label">{label}<textarea className="input mt-2 min-h-40 font-mono text-xs" value={form[key]} placeholder={placeholder} onChange={(event) => setForm({ ...form, [key]: event.target.value })} /><span className="mt-1 block text-xs font-normal text-muted">JSON {key === 'businessHours' ? 'object' : 'array'}. Available fields and enum values are validated by the API.</span></label>)}</div>
        <div className="flex justify-end"><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Saving…' : 'Save setup'}</button></div>
      </form>}
      <section className="card p-5 text-sm text-muted"><strong className="text-ink">Current configuration</strong><pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap text-xs">{JSON.stringify(config, null, 2)}</pre></section>
    </div>
  );
}

export default function OperationalModules({ kind }) {
  if (kind === 'vendors') return <Vendors />;
  if (kind === 'approvals') return <Approvals />;
  if (kind === 'tickets') return <Tickets />;
  if (kind === 'endpoints') return <Endpoints />;
  if (kind === 'setup') return <Setup />;
  return <EmptyState title="Module not found" />;
}
