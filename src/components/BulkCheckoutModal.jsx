import { useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import { createPortal } from 'react-dom';

export default function BulkCheckoutModal({ onClose, onSaved }) {
  const [assets, setAssets] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', department: '', dueDate: '', conditionOut: 'Good', notes: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  useEffect(() => {
    api.get('/assets', { params: { status: 'available', limit: 100 } })
      .then(({ data }) => setAssets(data.items || []))
      .catch((err) => setError(err.response?.data?.message || 'Could not load available assets.'))
      .finally(() => setLoading(false));
  }, []);

  const toggleAsset = (assetId) => {
    setSelectedIds((ids) => ids.includes(assetId) ? ids.filter((id) => id !== assetId) : [...ids, assetId]);
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!selectedIds.length) {
      setError('Select at least one asset.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/assignments/bulk-checkout', {
        assetIds: selectedIds,
        assignedTo: { name: form.name, email: form.email, department: form.department },
        dueDate: form.dueDate || undefined,
        conditionOut: form.conditionOut,
        notes: form.notes,
      });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.message || 'Bulk checkout failed. No assets were checked out.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation">
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-3xl overflow-y-auto border border-white/10 bg-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="stencil text-sm font-semibold uppercase tracking-widest text-white">Bulk Checkout</h2>
            <p className="mt-1 text-xs text-muted">All selected assets are checked out together or none are.</p>
          </div>
          <button type="button" onClick={onClose} className="text-xs uppercase tracking-widest text-muted hover:text-white">Close</button>
        </div>
        <form onSubmit={submit} className="space-y-4 px-5 py-5">
          <fieldset className="space-y-2" disabled={loading || saving}>
            <legend className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted">Select assets ({selectedIds.length})</legend>
            <div className="max-h-56 space-y-1 overflow-y-auto border border-white/10 p-2">
              {loading ? <p className="p-3 text-xs text-muted">Loading available assets…</p> : assets.length ? assets.map((asset) => (
                <label key={asset._id} className="flex cursor-pointer items-center gap-3 px-2 py-2 text-sm text-white hover:bg-white/5">
                  <input type="checkbox" checked={selected.has(asset._id)} onChange={() => toggleAsset(asset._id)} />
                  <span>{asset.assetTag} — {asset.name}</span>
                </label>
              )) : <p className="p-3 text-xs text-muted">No available assets found.</p>}
            </div>
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Assigned to"><input className="input" required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
            <Field label="Department"><input className="input" value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></Field>
            <Field label="Email"><input className="input" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
            <Field label="Due date"><input className="input" type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} /></Field>
            <Field label="Condition out"><input className="input" value={form.conditionOut} onChange={(event) => setForm({ ...form, conditionOut: event.target.value })} /></Field>
          </div>
          <Field label="Notes"><textarea className="input resize-none" rows={2} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} /></Field>
          {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-outline text-xs" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary text-xs" disabled={saving || loading || !assets.length}>{saving ? 'Checking out…' : `Check out ${selectedIds.length} asset${selectedIds.length === 1 ? '' : 's'}`}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function Field({ label, children }) {
  return <label className="label block">{label}<span className="mt-1 block">{children}</span></label>;
}
