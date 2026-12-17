import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client.js';
import { ErrorBanner, Spinner } from '../components/Common.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ASSET_STATUSES, DEFAULT_ASSET_CATEGORIES, getAssetStatusLabel } from '../utils/assetSettings.js';

const EMPTY_FIELD = { key: '', label: '', type: 'text', required: false, options: '' };
const DEFAULT_MAINTENANCE_TYPES = ['Repair', 'Scheduled Service', 'Inspection', 'Upgrade', 'Other'];

export default function AssetSettings() {
  const { user } = useAuth();
  const institutionId = String(user?.institution?._id || user?.institution || '');
  const [categories, setCategories] = useState(DEFAULT_ASSET_CATEGORIES);
  const [models, setModels] = useState([]);
  const [maintenanceTypes, setMaintenanceTypes] = useState(DEFAULT_MAINTENANCE_TYPES);
  const [maintenanceTypeInput, setMaintenanceTypeInput] = useState('');
  const [statusLabels, setStatusLabels] = useState([]);
  const [customFields, setCustomFields] = useState([]);
  const [categoryCounts, setCategoryCounts] = useState({});
  const [categoryInput, setCategoryInput] = useState('');
  const [modelInput, setModelInput] = useState('');
  const [fieldForm, setFieldForm] = useState(EMPTY_FIELD);
  const [loading, setLoading] = useState(true);
  const [configurationLoaded, setConfigurationLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [summaryError, setSummaryError] = useState('');
  const [countsAvailable, setCountsAvailable] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!institutionId) {
      setLoading(false);
      return undefined;
    }
    let active = true;
    Promise.allSettled([api.get('/setup'), api.get('/dashboard/summary')])
      .then(([configurationResult, summaryResult]) => {
        if (!active) return;
        if (configurationResult.status === 'rejected') {
          setError(configurationResult.reason.response?.data?.message || 'Could not load asset settings.');
          return;
        }
        const configuration = configurationResult.value.data.configuration || {};
        setConfigurationLoaded(true);
        setCategories(configuration.assetCategories?.length ? configuration.assetCategories : DEFAULT_ASSET_CATEGORIES);
        setModels(configuration.assetModels || []);
        setMaintenanceTypes(configuration.maintenanceTypes?.length ? configuration.maintenanceTypes : DEFAULT_MAINTENANCE_TYPES);
        setStatusLabels(configuration.assetStatusLabels || []);
        setCustomFields(configuration.assetCustomFields || []);
        if (summaryResult.status === 'fulfilled') {
          setCategoryCounts(summaryResult.value.data.byCategory || {});
          setCountsAvailable(true);
        } else {
          setSummaryError(summaryResult.reason.response?.data?.message || 'Category counts are unavailable.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [institutionId]);

  const save = async (updates) => {
    if (!institutionId) {
      setError('Select an institution before managing asset settings.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const { data } = await api.patch('/setup', updates);
      const configuration = data.configuration || {};
      if (updates.assetCategories) setCategories(configuration.assetCategories || updates.assetCategories);
      if (updates.assetModels) setModels(configuration.assetModels || updates.assetModels);
      if (updates.maintenanceTypes) setMaintenanceTypes(configuration.maintenanceTypes || updates.maintenanceTypes);
      if (updates.assetStatusLabels) setStatusLabels(configuration.assetStatusLabels || updates.assetStatusLabels);
      if (updates.assetCustomFields) setCustomFields(configuration.assetCustomFields || updates.assetCustomFields);
      setMessage('Asset settings saved.');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save asset settings.');
    } finally {
      setSaving(false);
    }
  };

  if (!loading && !institutionId) return <div className="space-y-4"><h1 className="text-3xl font-semibold text-ink">Asset settings</h1><p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select an institution to manage asset configuration.</p></div>;

  const addCategory = () => {
    const value = categoryInput.trim();
    if (!value || categories.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    setCategories((current) => [...current, value]);
    setCategoryInput('');
  };

  const addModel = () => {
    const value = modelInput.trim();
    if (!value || models.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    setModels((current) => [...current, value]);
    setModelInput('');
  };

  const addMaintenanceType = () => {
    const value = maintenanceTypeInput.trim();
    if (!value || maintenanceTypes.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    setMaintenanceTypes((current) => [...current, value]);
    setMaintenanceTypeInput('');
  };

  const updateStatusLabel = (status, label) => {
    setStatusLabels((current) => {
      const existing = current.find((item) => item.status === status) || { status, category: status === 'available' ? 'deployable' : status === 'pending_deployment' ? 'pending' : ['archived', 'deleted', 'disposed'].includes(status) ? 'archived' : 'undeployable', color: '#64748b' };
      return [...current.filter((item) => item.status !== status), { ...existing, label: label.trim() || status.replace(/_/g, ' ') }];
    });
  };

  const updateStatusProperty = (status, property, value) => {
    setStatusLabels((current) => {
      const existing = current.find((item) => item.status === status) || { status, label: getAssetStatusLabel(status), category: status === 'available' ? 'deployable' : status === 'pending_deployment' ? 'pending' : ['archived', 'deleted', 'disposed'].includes(status) ? 'archived' : 'undeployable', color: '#64748b' };
      return [...current.filter((item) => item.status !== status), { ...existing, [property]: value }];
    });
  };

  const addCustomField = (event) => {
    event.preventDefault();
    const key = fieldForm.key.trim();
    if (customFields.some((field) => field.key === key)) {
      setError('Custom field keys must be unique.');
      return;
    }
    setCustomFields((current) => [...current, {
      key,
      label: fieldForm.label.trim(),
      type: fieldForm.type,
      required: fieldForm.required,
      options: fieldForm.type === 'select' ? fieldForm.options.split(',').map((item) => item.trim()).filter(Boolean) : [],
    }]);
    setFieldForm(EMPTY_FIELD);
    setError('');
  };

  if (loading) return <Spinner label="LOADING ASSET SETTINGS" />;
  if (!configurationLoaded) {
    return <div className="space-y-4"><h1 className="text-2xl font-semibold text-ink">Asset settings</h1><ErrorBanner message={error || 'Could not load asset settings.'} /></div>;
  }

  return (
    <div className="space-y-6">
      <header>
        <div className="dashboard-eyebrow">Settings / asset configuration</div>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Asset settings</h1>
        <p className="mt-1 text-sm text-muted">Configure institution-specific inventory categories shared by assets and accessories, plus model suggestions, lifecycle labels, and custom asset fields.</p>
        <Link to="/locations" className="btn-outline mt-3 inline-flex text-xs">Manage locations</Link>
      </header>
      <ErrorBanner message={error} />
      {message && <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{message}</div>}
      {summaryError && <p className="text-xs text-amber-700">{summaryError}</p>}

      <section className="dashboard-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div><h2 className="text-base font-semibold text-ink">Inventory categories</h2><p className="mt-1 text-xs text-muted">Shared by assets and accessories. Categories in use by either item type cannot be removed.</p></div>
          <div className="flex gap-2">
            <input aria-label="New category" className="input max-w-56" value={categoryInput} onChange={(event) => setCategoryInput(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), addCategory())} placeholder="New category" />
            <button type="button" aria-label="Add category" className="btn-outline text-xs" onClick={addCategory}>Add</button>
            <button type="button" aria-label="Save categories" className="btn-primary text-xs" disabled={saving} onClick={() => save({ assetCategories: categories })}>Save</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[560px] text-left">
            <thead><tr><th>Name</th><th>Used by</th><th className="text-right">Assets</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{categories.map((category, index) => <tr key={index}>
              <td><input aria-label={`Category ${category}`} className="input max-w-xs" value={category} onChange={(event) => setCategories((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /></td><td className="text-muted">Assets &amp; accessories</td><td className="text-right text-muted">{countsAvailable ? categoryCounts[category] || 0 : '—'}</td>
              <td className="text-right"><button type="button" className="text-xs text-red-600 disabled:cursor-not-allowed disabled:opacity-40" aria-label={`Remove ${category}`} disabled={categories.length === 1} onClick={() => setCategories((current) => current.filter((item) => item !== category))}>Remove</button></td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="dashboard-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div><h2 className="text-base font-semibold text-ink">Maintenance types</h2><p className="mt-1 text-xs text-muted">Types used by maintenance forms. A type in existing records cannot be removed until those records are changed.</p></div>
          <button type="button" className="btn-primary text-xs" disabled={saving} onClick={() => save({ maintenanceTypes })}>Save types</button>
        </div>
        <div className="flex flex-wrap gap-2 border-b border-line p-5"><input aria-label="New maintenance type" className="input max-w-64" value={maintenanceTypeInput} onChange={(event) => setMaintenanceTypeInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addMaintenanceType(); } }} /><button type="button" className="btn-outline text-xs" onClick={addMaintenanceType}>Add type</button></div>
        <div className="flex flex-wrap gap-2 p-5">{maintenanceTypes.map((type) => <span key={type} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink">{type}<button type="button" aria-label={`Remove maintenance type ${type}`} className="text-red-600" disabled={maintenanceTypes.length <= 1} onClick={() => setMaintenanceTypes((current) => current.filter((item) => item !== type))}>×</button></span>)}</div>
      </section>

      <section className="dashboard-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div><h2 className="text-base font-semibold text-ink">Asset models</h2><p className="mt-1 text-xs text-muted">Saved models appear as suggestions when creating or editing assets.</p></div>
          <div className="flex gap-2">
            <input aria-label="New asset model" className="input max-w-56" value={modelInput} onChange={(event) => setModelInput(event.target.value)} placeholder="Model name" />
            <button type="button" aria-label="Add model" className="btn-outline text-xs" onClick={addModel}>Add</button>
            <button type="button" aria-label="Save models" className="btn-primary text-xs" disabled={saving} onClick={() => save({ assetModels: models })}>Save</button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 p-5">
          {models.map((model, index) => <span key={index} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs text-ink"><input aria-label={`Model ${model}`} className="w-36 bg-transparent outline-none" value={model} onChange={(event) => setModels((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} /><button type="button" aria-label={`Remove ${model}`} className="text-red-600" onClick={() => setModels((current) => current.filter((item) => item !== model))}>×</button></span>)}
          {!models.length && <p className="text-sm text-muted">No models configured yet.</p>}
        </div>
      </section>

      <section className="dashboard-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div><h2 className="text-base font-semibold text-ink">Status labels</h2><p className="mt-1 text-xs text-muted">Change display names without changing the built-in lifecycle behavior.</p></div>
          <button type="button" className="btn-primary text-xs" disabled={saving} onClick={() => save({ assetStatusLabels: statusLabels })}>Save labels</button>
        </div>
        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {ASSET_STATUSES.map((status) => {
            const configured = statusLabels.find((item) => item.status === status) || {};
            return <div className="space-y-2 rounded-lg border border-line p-3" key={status}>
              <label className="label">{status.replace(/_/g, ' ')} label<input className="input mt-2" aria-label={`${status} label`} value={configured.label || ''} placeholder={status.replace(/_/g, ' ')} onChange={(event) => updateStatusLabel(status, event.target.value)} /></label>
              <label className="label block">Status type<select className="input mt-1" aria-label={`${status} type`} value={configured.category || (status === 'available' ? 'deployable' : status === 'pending_deployment' ? 'pending' : ['archived', 'deleted', 'disposed'].includes(status) ? 'archived' : 'undeployable')} onChange={(event) => updateStatusProperty(status, 'category', event.target.value)}>{['deployable', 'undeployable', 'archived', 'pending'].map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
              <label className="label flex items-center gap-2">Color<input className="h-8 w-12" type="color" aria-label={`${status} color`} value={configured.color || '#64748b'} onChange={(event) => updateStatusProperty(status, 'color', event.target.value)} /></label>
            </div>;
          })}
        </div>
      </section>

      <section className="dashboard-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div><h2 className="text-base font-semibold text-ink">Custom fields</h2><p className="mt-1 text-xs text-muted">Additional values are stored on each asset and shown in its detail view. Fields with saved values cannot be removed.</p></div>
          <button type="button" className="btn-primary text-xs" disabled={saving} onClick={() => save({ assetCustomFields: customFields })}>Save fields</button>
        </div>
        <form onSubmit={addCustomField} className="grid gap-3 border-b border-line p-5 sm:grid-cols-2 lg:grid-cols-5">
          <label className="label">Field key<input className="input mt-2" value={fieldForm.key} onChange={(event) => setFieldForm({ ...fieldForm, key: event.target.value })} pattern="[a-z][a-zA-Z0-9_]{0,39}" required /></label>
          <label className="label">Label<input className="input mt-2" value={fieldForm.label} onChange={(event) => setFieldForm({ ...fieldForm, label: event.target.value })} required /></label>
          <label className="label">Type<select className="input mt-2" value={fieldForm.type} onChange={(event) => setFieldForm({ ...fieldForm, type: event.target.value })}>{['text', 'number', 'date', 'select', 'checkbox'].map((type) => <option key={type} value={type}>{type}</option>)}</select></label>
          {fieldForm.type === 'select' && <label className="label">Options<input className="input mt-2" value={fieldForm.options} onChange={(event) => setFieldForm({ ...fieldForm, options: event.target.value })} placeholder="One, Two, Three" required /></label>}
          <label className="flex items-center gap-2 text-xs text-ink"><input type="checkbox" checked={fieldForm.required} onChange={(event) => setFieldForm({ ...fieldForm, required: event.target.checked })} />Required</label>
          <div className="flex items-end"><button className="btn-outline text-xs">Add field</button></div>
        </form>
        <div className="overflow-x-auto">
          <table className="data-table w-full min-w-[600px] text-left">
            <thead><tr><th>Field</th><th>Key</th><th>Type</th><th>Required</th><th className="text-right">Actions</th></tr></thead>
            <tbody>{customFields.map((field) => <tr key={field.key}><td><input aria-label={`Field label ${field.label}`} className="input max-w-xs" value={field.label} onChange={(event) => setCustomFields((current) => current.map((item) => item.key === field.key ? { ...item, label: event.target.value } : item))} /></td><td className="font-mono text-xs text-muted">{field.key}</td><td className="text-muted">{field.type}</td><td className="text-muted">{field.required ? 'Yes' : 'No'}</td><td className="text-right"><button type="button" className="text-xs text-red-600" aria-label={`Remove ${field.label}`} onClick={() => setCustomFields((current) => current.filter((item) => item.key !== field.key))}>Remove</button></td></tr>)}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
