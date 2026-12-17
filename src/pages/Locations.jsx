import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { ErrorBanner, Spinner, EmptyState } from '../components/Common.jsx';

const emptyForm = { name: '', type: 'other', parent: '', country: '', state: '', city: '', color: '', notes: '' };

export default function Locations() {
  const [locations, setLocations] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try { const { data } = await api.get('/locations', { params: { search: search || undefined } }); setLocations(data.locations || []); setError(''); }
    catch (err) { setError(err.response?.data?.message || 'Could not load locations.'); }
    finally { setLoading(false); }
  }, [search]);
  useEffect(() => { load(); }, [load]);
  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const payload = { ...form, parent: form.parent || null };
      if (editing) await api.patch(`/locations/${editing}`, payload); else await api.post('/locations', payload);
      setForm(emptyForm); setEditing(''); setNotice(editing ? 'Location updated.' : 'Location created.'); await load();
    } catch (err) { setError(err.response?.data?.message || 'Could not save location.'); }
    finally { setSaving(false); }
  };
  const edit = (location) => { setEditing(location._id); setForm({ ...emptyForm, ...location, parent: location.parent?._id || location.parent || '' }); };
  const remove = async (location) => {
    if (!window.confirm(`Delete ${location.name}?`)) return;
    try { await api.delete(`/locations/${location._id}`); setNotice('Location deleted.'); await load(); }
    catch (err) { setError(err.response?.data?.message || 'Could not delete location.'); }
  };
  if (loading && !locations.length) return <Spinner label="LOADING LOCATIONS" />;
  return <div className="space-y-6">
    <header><div className="dashboard-eyebrow">Settings / locations</div><h1 className="mt-2 text-3xl font-semibold text-ink">Location hierarchy</h1><p className="mt-1 text-sm text-muted">Build country, campus, building, floor, and room trees. Locations with assets or child locations must be reassigned before deletion.</p></header>
    <ErrorBanner message={error} />{notice && <p role="status" className="text-sm text-emerald-700">{notice}</p>}
    <form onSubmit={submit} className="card grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
      <label className="label">Name<input className="input mt-1" required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
      <label className="label">Type<select className="input mt-1" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{['country', 'state', 'city', 'campus', 'building', 'floor', 'room', 'other'].map((type) => <option key={type}>{type}</option>)}</select></label>
      <label className="label">Parent location<select className="input mt-1" value={form.parent} onChange={(e) => setForm({ ...form, parent: e.target.value })}><option value="">No parent</option>{locations.filter((item) => item._id !== editing).map((item) => <option key={item._id} value={item._id}>{item.name} ({item.type})</option>)}</select></label>
      <label className="label">Color<input className="mt-2 h-8 w-14" type="color" value={form.color || '#64748b'} onChange={(e) => setForm({ ...form, color: e.target.value })} /></label>
      <label className="label">Country<input className="input mt-1" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></label>
      <label className="label">State<input className="input mt-1" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></label>
      <label className="label">City<input className="input mt-1" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></label>
      <label className="label">Notes<input className="input mt-1" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-4"><button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save location' : 'Add location'}</button>{editing && <button className="btn-outline" type="button" onClick={() => { setForm(emptyForm); setEditing(''); }}>Cancel</button>}</div>
    </form>
    <section className="card overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4"><h2 className="font-semibold">Locations ({locations.length})</h2><input className="input max-w-xs" placeholder="Search locations" value={search} onChange={(e) => setSearch(e.target.value)} /></div>{locations.length ? <div className="overflow-x-auto"><table className="data-table w-full min-w-[700px] text-left"><thead><tr><th>Name</th><th>Type</th><th>Parent</th><th>Region</th><th className="text-right">Actions</th></tr></thead><tbody>{locations.map((item) => <tr key={item._id}><td><span className="mr-2 inline-block h-3 w-3 rounded-full" style={{ backgroundColor: item.color || '#64748b' }} />{item.name}</td><td>{item.type}</td><td>{item.parent?.name || '—'}</td><td>{[item.city, item.state, item.country].filter(Boolean).join(', ') || '—'}</td><td className="text-right"><button className="mr-3 text-xs text-accent" onClick={() => edit(item)}>Edit</button><button className="text-xs text-red-600" onClick={() => remove(item)}>Delete</button></td></tr>)}</tbody></table></div> : <EmptyState title="No locations" subtitle="Add the first location above." />}</section>
  </div>;
}
