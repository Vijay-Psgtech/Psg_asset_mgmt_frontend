import { useEffect, useState } from 'react';
import api from '../api/client.js';
import { createPortal } from 'react-dom';

export default function LicenseModal({ license, onClose, onSaved }) {
  const isEdit = Boolean(license);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [vendors, setVendors] = useState([]);
  const [vendorLoadMessage, setVendorLoadMessage] = useState('');

  const [form, setForm] = useState({
    name: license?.name || '',
    licenseKey: license?.licenseKey || '',
    vendor: license?.vendor || '',
    vendorId: license?.vendorId || '',
    category: license?.category || '',
    seats: license?.seats ?? 1,
    purchaseDate: license?.purchaseDate ? license.purchaseDate.slice(0, 10) : '',
    expirationDate: license?.expirationDate ? license.expirationDate.slice(0, 10) : '',
    cost: license?.cost ?? '',
    notes: license?.notes || '',
    productEdition: license?.productEdition || '',
    licenseType: license?.licenseType || 'subscription',
    purchaseOrder: license?.purchaseOrder || '',
    renewalTerm: license?.renewalTerm || '',
    supportContact: license?.supportContact || '',
    currency: license?.currency || 'INR',
  });

  useEffect(() => {
    let active = true;
    api.get('/vendors')
      .then(({ data }) => {
        if (active) {
          setVendors(data.data || []);
          setVendorLoadMessage('');
        }
      })
      .catch((err) => {
        if (active) setVendorLoadMessage(err.response?.status === 403 ? 'Vendor module is disabled; you can still enter a vendor name.' : 'Vendor directory could not be loaded.');
      });
    return () => { active = false; };
  }, []);

  const handleChange = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.name || !form.seats) {
      setError('Name and seat count are required.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: form.name,
        licenseKey: form.licenseKey,
        vendor: form.vendor,
        vendorId: form.vendorId || null,
        category: form.category,
        seats: Number(form.seats),
        purchaseDate: form.purchaseDate || undefined,
        expirationDate: form.expirationDate || undefined,
        cost: form.cost === '' ? undefined : Number(form.cost),
        notes: form.notes,
        productEdition: form.productEdition,
        licenseType: form.licenseType,
        purchaseOrder: form.purchaseOrder,
        renewalTerm: form.renewalTerm,
        supportContact: form.supportContact,
        currency: form.currency,
      };

      if (isEdit) {
        await api.patch(`/licenses/${license._id}`, payload);
      } else {
        await api.post('/licenses', payload);
      }
      onSaved();
    } catch (err) {
      setError(err?.response?.data?.message || 'Something went wrong. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto border border-white/10 bg-ink shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <h2 className="stencil text-sm font-semibold uppercase tracking-widest text-white">
            {isEdit ? 'Edit License' : 'New License'}
          </h2>
          <button onClick={onClose} className="text-muted hover:text-white text-xs uppercase tracking-widest">
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-5">
          <Field label="Name">
            <input value={form.name} onChange={handleChange('name')} className="input" required />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Vendor">
              <input value={form.vendor} onChange={(event) => setForm((current) => ({ ...current, vendor: event.target.value, vendorId: '' }))} className="input" />
            </Field>
            <Field label="Category">
              <input value={form.category} onChange={handleChange('category')} className="input" />
            </Field>
          </div>
          <Field label="Vendor directory record (optional)">
            <select
              value={form.vendorId || ''}
              onChange={(event) => {
                const vendor = vendors.find((item) => item._id === event.target.value);
                setForm((current) => ({ ...current, vendorId: event.target.value || null, vendor: vendor?.name || current.vendor }));
              }}
              className="input"
            >
              <option value="">Use vendor name only</option>
              {form.vendorId && !vendors.some((item) => item._id === form.vendorId) && <option value={form.vendorId}>{license?.vendor || 'Current vendor'}</option>}
              {vendors.map((vendor) => <option key={vendor._id} value={vendor._id}>{vendor.name}</option>)}
            </select>
            {vendorLoadMessage && <span className="mt-1 block text-xs text-muted">{vendorLoadMessage}</span>}
          </Field>

          <Field label="License key">
            <input value={form.licenseKey} onChange={handleChange('licenseKey')} className="input" />
          </Field>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Product edition">
              <input value={form.productEdition} onChange={handleChange('productEdition')} className="input" />
            </Field>
            <Field label="License type">
              <select value={form.licenseType} onChange={handleChange('licenseType')} className="input">
                {['subscription', 'perpetual', 'volume', 'open_source', 'other'].map((type) => <option key={type} value={type}>{type.replace('_', ' ')}</option>)}
              </select>
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Purchase order">
              <input value={form.purchaseOrder} onChange={handleChange('purchaseOrder')} className="input" />
            </Field>
            <Field label="Renewal term">
              <input value={form.renewalTerm} onChange={handleChange('renewalTerm')} placeholder="Annual, monthly..." className="input" />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Support contact">
              <input value={form.supportContact} onChange={handleChange('supportContact')} className="input" />
            </Field>
            <Field label="Currency">
              <input value={form.currency} onChange={handleChange('currency')} maxLength={3} className="input uppercase" />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Total seats">
              <input
                type="number"
                min="1"
                value={form.seats}
                onChange={handleChange('seats')}
                className="input"
                required
              />
            </Field>
            <Field label="Cost">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.cost}
                onChange={handleChange('cost')}    
                className="input"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Purchase date">
              <input type="date" value={form.purchaseDate} onChange={handleChange('purchaseDate')} className="input" />
            </Field>
            <Field label="Expiration date">
              <input
                type="date"
                value={form.expirationDate}
                onChange={handleChange('expirationDate')}
                className="input"
              />
            </Field>
          </div>

          <Field label="Notes">
            <textarea value={form.notes} onChange={handleChange('notes')} rows={2} className="input resize-none" />
          </Field>

          {error && <p className="text-xs text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-white/10 px-4 py-2 text-xs uppercase tracking-widest text-muted hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="border border-amber-500/50 bg-amber-500/10 px-4 py-2 text-xs uppercase tracking-widest text-amber-400 hover:bg-amber-500/20 disabled:opacity-50"
            >
              {loading ? 'Saving…' : isEdit ? 'Save Changes' : 'Create License'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-widest text-muted stencil">
        {label}
      </span>
      {children}
    </label>
  );
}