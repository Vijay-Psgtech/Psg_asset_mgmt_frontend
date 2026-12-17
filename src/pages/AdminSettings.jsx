import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { ErrorBanner, Spinner } from '../components/Common.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const DEFAULTS = {
  branding: { organizationName: '', primaryColor: '#0f5bb8', footerText: '' },
  generalSettings: {
    defaultDashboard: 'operations',
    requireAssetAcceptance: false,
    assetAcceptanceTerms: '',
  },
  notificationSettings: {
    alertEmails: [],
    warrantyReminderDays: [90, 60, 30, 7],
    licenseReminderDays: [90, 60, 30, 7],
  },
  assetTag: { prefix: 'AST-', digits: 6, nextNumber: 1 },
  labelTemplate: { columns: 2, rows: 5, widthMm: 95, heightMm: 42, showCategory: true },
};

const mergeDefaults = (configuration) => ({
  ...Object.fromEntries(
    Object.entries(DEFAULTS)
      .filter(([key]) => key !== 'generalSettings')
      .map(([key, defaults]) => [key, { ...defaults, ...(configuration[key] || {}) }]),
  ),
  generalSettings: {
    defaultDashboard: configuration.generalSettings?.defaultDashboard || DEFAULTS.generalSettings.defaultDashboard,
    requireAssetAcceptance: configuration.generalSettings?.requireAssetAcceptance ?? false,
    assetAcceptanceTerms: configuration.generalSettings?.assetAcceptanceTerms || '',
  },
});

export default function AdminSettings() {
  const { user, updateUser } = useAuth();
  const institutionId = String(user?.institution?._id || user?.institution || '');
  const [form, setForm] = useState(DEFAULTS);
  const [alertEmails, setAlertEmails] = useState('');
  const [reminderDays, setReminderDays] = useState('90, 60, 30, 7');
  const [licenseReminderDays, setLicenseReminderDays] = useState('90, 60, 30, 7');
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
    setError('');
    try {
      const { data } = await api.get('/setup');
      const next = mergeDefaults(data.configuration || {});
      setForm(next);
      setAlertEmails(next.notificationSettings.alertEmails.join(', '));
      setReminderDays(next.notificationSettings.warrantyReminderDays.join(', '));
      setLicenseReminderDays(next.notificationSettings.licenseReminderDays.join(', '));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load admin settings.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { load(); }, [load]);

  const updateSection = (section, field, value) => {
    setForm((current) => ({ ...current, [section]: { ...current[section], [field]: value } }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        ...form,
        generalSettings: {
          defaultDashboard: form.generalSettings.defaultDashboard,
          requireAssetAcceptance: form.generalSettings.requireAssetAcceptance,
          assetAcceptanceTerms: form.generalSettings.assetAcceptanceTerms,
        },
        notificationSettings: {
          alertEmails: alertEmails.split(/[,\n]/).map((value) => value.trim()).filter(Boolean),
          warrantyReminderDays: reminderDays.split(/[,\s]+/).map(Number).filter(Number.isInteger),
          licenseReminderDays: licenseReminderDays.split(/[,\s]+/).map(Number).filter(Number.isInteger),
        },
        assetTag: {
          ...form.assetTag,
          digits: Number(form.assetTag.digits),
          nextNumber: Number(form.assetTag.nextNumber),
        },
        labelTemplate: Object.fromEntries(
          Object.entries(form.labelTemplate).map(([key, value]) => [
            key,
            ['columns', 'rows', 'widthMm', 'heightMm'].includes(key) ? Number(value) : value,
          ]),
        ),
      };
      const { data } = await api.patch('/setup', payload);
      setForm(mergeDefaults(data.configuration || payload));
      if (user?.institution && typeof user.institution === 'object') {
        updateUser({
          ...user,
          institution: {
            ...user.institution,
            branding: payload.branding,
            generalSettings: payload.generalSettings,
          },
        });
      }
      setMessage('Settings saved for this institution.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save admin settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Spinner label="LOADING ADMIN SETTINGS" />;
  if (!institutionId) return <div className="space-y-4"><h1 className="text-3xl font-semibold text-ink">Admin settings</h1><p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select an institution to manage its settings.</p></div>;

  return (
    <div className="space-y-5">
      <header>
        <div className="dashboard-eyebrow">Settings / administration</div>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Admin settings</h1>
        <p className="mt-1 text-sm text-muted">Institution-specific appearance, preferences, notification defaults, asset tags, and printable labels.</p>
      </header>
      <ErrorBanner message={error} />
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      <form onSubmit={save} className="space-y-5">
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">Branding</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="label">Organization name<input className="input mt-2" maxLength="100" value={form.branding.organizationName} onChange={(event) => updateSection('branding', 'organizationName', event.target.value)} /></label>
            <label className="label">Primary color<input className="input mt-2 h-10" type="color" value={form.branding.primaryColor} onChange={(event) => updateSection('branding', 'primaryColor', event.target.value)} /></label>
            <label className="label">Footer text<input className="input mt-2" maxLength="200" value={form.branding.footerText} onChange={(event) => updateSection('branding', 'footerText', event.target.value)} /></label>
          </div>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">General preferences</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="label">Default dashboard for non-admin roles<select className="input mt-2" value={form.generalSettings.defaultDashboard} onChange={(event) => updateSection('generalSettings', 'defaultDashboard', event.target.value)}><option value="operations">Operations</option><option value="personal">Personal assets</option></select></label>
            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.generalSettings.requireAssetAcceptance} onChange={(event) => updateSection('generalSettings', 'requireAssetAcceptance', event.target.checked)} />Require assignee acceptance for new checkouts</label>
            {form.generalSettings.requireAssetAcceptance && <label className="label md:col-span-2">Checkout acceptance terms<textarea className="input mt-2 min-h-28" maxLength="10000" value={form.generalSettings.assetAcceptanceTerms} onChange={(event) => updateSection('generalSettings', 'assetAcceptanceTerms', event.target.value)} placeholder="Explain acceptable use, care, return, and security requirements." /></label>}
          </div>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">Notifications</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="label md:col-span-2">Additional alert recipients <span className="font-normal text-muted">(existing institution user emails; comma or newline separated)</span><textarea className="input mt-2 min-h-20" value={alertEmails} onChange={(event) => setAlertEmails(event.target.value)} /></label>
            <label className="label">Warranty reminder days <span className="font-normal text-muted">(comma separated)</span><input className="input mt-2" value={reminderDays} onChange={(event) => setReminderDays(event.target.value)} /></label>
            <label className="label">License reminder days <span className="font-normal text-muted">(comma separated)</span><input className="input mt-2" value={licenseReminderDays} onChange={(event) => setLicenseReminderDays(event.target.value)} /></label>
          </div>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">Asset tag generation</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="label">Prefix<input className="input mt-2" maxLength="20" value={form.assetTag.prefix} onChange={(event) => updateSection('assetTag', 'prefix', event.target.value)} /></label>
            <label className="label">Number of digits<input className="input mt-2" type="number" min="1" max="12" value={form.assetTag.digits} onChange={(event) => updateSection('assetTag', 'digits', event.target.value)} /></label>
            <label className="label">Next minimum number<input className="input mt-2" type="number" min="1" value={form.assetTag.nextNumber} onChange={(event) => updateSection('assetTag', 'nextNumber', event.target.value)} /></label>
          </div>
        </section>

        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">Printable QR label template</h2>
          <div className="grid gap-4 md:grid-cols-5">
            {['columns', 'rows', 'widthMm', 'heightMm'].map((key) => <label key={key} className="label">{({ widthMm: 'Width (mm)', heightMm: 'Height (mm)' })[key] || key}<input className="input mt-2" type="number" value={form.labelTemplate[key]} onChange={(event) => updateSection('labelTemplate', key, event.target.value)} /></label>)}
            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.labelTemplate.showCategory} onChange={(event) => updateSection('labelTemplate', 'showCategory', event.target.checked)} />Show category</label>
          </div>
        </section>

        <div className="flex justify-end"><button className="btn-primary text-xs" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button></div>
      </form>
    </div>
  );
}
