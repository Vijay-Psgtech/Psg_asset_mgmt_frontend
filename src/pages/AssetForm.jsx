import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../api/client.js';
import { ErrorBanner, Spinner } from '../components/Common.jsx';
import { DEFAULT_ASSET_CATEGORIES } from '../utils/assetSettings.js';
import { useTranslate } from '../context/LocaleContext.jsx';

const emptyForm = {
  name: '',
  category: 'Laptop',
  brand: '',
  model: '',
  serialNumber: '',
  purchaseDate: '',
  purchaseCost: '',
  vendor: '',
  vendorId: null,
  warrantyExpiry: '',
  nextAuditAt: '',
  location: '',
  locationRecord: '',
  notes: '',
  customFields: {},
};

const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : '');

export default function AssetForm() {
  const t = useTranslate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(isEdit);
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsReady, setSettingsReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({
    assetCategories: DEFAULT_ASSET_CATEGORIES,
    assetModels: [],
    assetStatusLabels: [],
    assetCustomFields: [],
  });
  const [vendors, setVendors] = useState([]);
  const [locations, setLocations] = useState([]);
  const [vendorLoadMessage, setVendorLoadMessage] = useState('');

  useEffect(() => {
    let active = true;
    client.get('/assets/configuration')
      .then(({ data }) => {
        if (!active) return;
        const configuration = data.configuration || {};
        const assetCategories = configuration.assetCategories?.length ? configuration.assetCategories : DEFAULT_ASSET_CATEGORIES;
        setSettings({
          ...configuration,
          assetCategories,
          assetModels: configuration.assetModels || [],
          assetStatusLabels: configuration.assetStatusLabels || [],
          assetCustomFields: configuration.assetCustomFields || [],
        });
        setSettingsReady(true);
        if (!isEdit) setForm((current) => ({ ...current, category: assetCategories[0] || '' }));
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || 'Could not load asset settings.');
      })
      .finally(() => {
        if (active) setSettingsLoading(false);
      });
    client.get('/vendors')
      .then(({ data }) => {
        if (active) setVendors(data.data || []);
      })
      .catch((err) => {
        if (active) setVendorLoadMessage(err.response?.status === 403 ? 'Vendor module is disabled; enter a vendor name instead.' : 'Vendor directory could not be loaded.');
      });
    client.get('/locations')
      .then(({ data }) => { if (active) setLocations(data.locations || []); })
      .catch(() => { if (active) setLocations([]); });
    return () => { active = false; };
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    client
      .get(`/assets/${id}`)
      .then(({ data }) => {
        const a = data.asset;
        setForm({
          name: a.name || '',
          category: a.category || 'Laptop',
          brand: a.brand || '',
          model: a.model || '',
          serialNumber: a.serialNumber || '',
          purchaseDate: toDateInput(a.purchaseDate),
          purchaseCost: a.purchaseCost ?? '',
          vendor: a.vendor || '',
          vendorId: a.vendorId?._id || a.vendorId || null,
          warrantyExpiry: toDateInput(a.warrantyExpiry),
          nextAuditAt: toDateInput(a.nextAuditAt),
          location: a.location || '',
          locationRecord: a.locationRecord?._id || a.locationRecord || '',
          notes: a.notes || '',
        });
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load asset'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);

    const customFields = {};
    settings.assetCustomFields.forEach((field) => {
      const value = form.customFields[field.key];
      if (value === undefined || value === '') return;
      customFields[field.key] = field.type === 'number' ? Number(value) : value;
    });
    const payload = {
      ...form,
      locationRecord: form.locationRecord || null,
      customFields,
      purchaseCost: form.purchaseCost === '' ? undefined : Number(form.purchaseCost),
      purchaseDate: form.purchaseDate ? new Date(form.purchaseDate).toISOString() : undefined,
      warrantyExpiry: form.warrantyExpiry ? new Date(form.warrantyExpiry).toISOString() : undefined,
      nextAuditAt: form.nextAuditAt ? new Date(form.nextAuditAt).toISOString() : null,
    };
    // strip empty optional strings so zod optional() doesn't choke on ''
    Object.keys(payload).forEach((k) => {
      if (payload[k] === '') delete payload[k];
    });

    try {  
      if (isEdit) {
        await client.put(`/assets/${id}`, payload);
        navigate(`/assets/${id}`);
      } else {
        const { data } = await client.post('/assets', payload);
        navigate(`/assets/${data.asset._id}`);
      }
    } catch (err) {
      const details = err.response?.data?.details;
      setError(details ? details.map((d) => `${d.path}: ${d.message}`).join(', ') : err.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading || settingsLoading) return <Spinner label="LOADING ASSET" />;

  return (
    <div className="max-w-2xl">
      <h1 className="stencil text-2xl font-bold text-zinc-50 mb-6">{t(isEdit ? 'Edit Asset' : 'New Asset')}</h1>

      <form onSubmit={handleSubmit} className="card p-6 space-y-5">
        <ErrorBanner message={error} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="col-span-2">
            <label className="label">{t('Name')} *</label>
            <input className="input" value={form.name} onChange={update('name')} placeholder="MacBook Pro 14&quot;" required />
          </div>

          <div>
            <label className="label" htmlFor="asset-category">{t('Category')} *</label>
            <select id="asset-category" className="input" value={form.category} onChange={update('category')} required>
              {settings.assetCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
              {form.category && !settings.assetCategories.includes(form.category) && <option value={form.category}>{form.category}</option>}
            </select>
          </div>

          <div>
            <label className="label">{t('Location')}</label>
            {locations.length > 0 && <select className="input mb-2" aria-label="Managed location" value={form.locationRecord} onChange={update('locationRecord')}><option value="">Use a free-text location</option>{locations.map((location) => <option key={location._id} value={location._id}>{location.name}{location.parent ? ` — ${location.parent.name}` : ''} ({location.type})</option>)}</select>}
            {!form.locationRecord && <input className="input" value={form.location} onChange={update('location')} placeholder="HQ - Floor 3" />}
          </div>

          <div>
            <label className="label">{t('Brand')}</label>
            <input className="input" value={form.brand} onChange={update('brand')} placeholder="Apple" />
          </div>

          <div>
            <label className="label" htmlFor="asset-model">{t('Model')}</label>
            <input id="asset-model" className="input" list="asset-model-options" value={form.model} onChange={update('model')} placeholder="M3 Pro" />
            <datalist id="asset-model-options">{settings.assetModels.map((model) => <option key={model} value={model} />)}</datalist>
          </div>

          <div>
            <label className="label">{t('Serial Number')}</label>
            <input className="input" value={form.serialNumber} onChange={update('serialNumber')} placeholder="C02XXXXXXX" />
          </div>

          <div>
            <label className="label">{t('Vendor')}</label>
            <input className="input" value={form.vendor} onChange={(event) => setForm((current) => ({ ...current, vendor: event.target.value, vendorId: null }))} placeholder="Apple Store" />
            {vendorLoadMessage && <p className="mt-1 text-xs text-muted">{vendorLoadMessage}</p>}
          </div>

          <div>
            <label className="label">Vendor directory record (optional)</label>
            <select
              className="input"
              value={form.vendorId || ''}
              onChange={(event) => {
                const vendor = vendors.find((item) => item._id === event.target.value);
                setForm((current) => ({ ...current, vendorId: event.target.value || null, vendor: vendor?.name || current.vendor }));
              }}
            >
              <option value="">Use vendor name only</option>
              {form.vendorId && !vendors.some((item) => item._id === form.vendorId) && <option value={form.vendorId}>{form.vendor || 'Current vendor'}</option>}
              {vendors.map((vendor) => <option key={vendor._id} value={vendor._id}>{vendor.name}</option>)}
            </select>
          </div>

          <div>
            <label className="label">{t('Purchase Date')}</label>
            <input className="input" type="date" value={form.purchaseDate} onChange={update('purchaseDate')} />
          </div>

          <div>
            <label className="label">{t('Purchase Cost (USD)')}</label>
            <input className="input" type="number" min="0" step="0.01" value={form.purchaseCost} onChange={update('purchaseCost')} placeholder="1999.00" />
          </div>

          <div>
            <label className="label">{t('Warranty Expiry')}</label>
            <input className="input" type="date" value={form.warrantyExpiry} onChange={update('warrantyExpiry')} />
          </div>

          <div>
            <label className="label">Next Audit Date Override</label>
            <input className="input" type="date" value={form.nextAuditAt} onChange={update('nextAuditAt')} />
            <p className="mt-1 text-xs text-muted">Leave blank to use the institution&apos;s quarterly schedule.</p>
          </div>

          <div className="col-span-2">
            <label className="label">{t('Notes')}</label>
            <textarea className="input" rows={3} value={form.notes} onChange={update('notes')} placeholder="Any additional details…" />
          </div>
          {settings.assetCustomFields.map((field) => (
            <label className="label" key={field.key}>
              {field.label}{field.required ? ' *' : ''}
              {field.type === 'select' ? (
                <select className="input mt-2" required={field.required} value={form.customFields[field.key] ?? ''} onChange={(event) => setForm((current) => ({ ...current, customFields: { ...current.customFields, [field.key]: event.target.value } }))}>
                  <option value="">Select {field.label.toLowerCase()}</option>
                  {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              ) : (
                <input
                  className="input mt-2"
                  type={field.type === 'checkbox' ? 'checkbox' : field.type}
                  required={field.required && field.type !== 'checkbox'}
                  checked={field.type === 'checkbox' ? Boolean(form.customFields[field.key]) : undefined}
                  value={field.type === 'checkbox' ? undefined : form.customFields[field.key] ?? ''}
                  onChange={(event) => setForm((current) => ({
                    ...current,
                    customFields: {
                      ...current.customFields,
                      [field.key]: field.type === 'checkbox' ? event.target.checked : event.target.value,
                    },
                  }))}
                />
              )}
            </label>
          ))}
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" className="btn-primary" disabled={saving || !settingsReady}>
            {saving ? 'Saving…' : isEdit ? t('Save Changes') : t('Create Asset')}
          </button>
          <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
