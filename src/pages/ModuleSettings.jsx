import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { ErrorBanner, Spinner } from '../components/Common.jsx';

export default function ModuleSettings() {
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/modules');
      setModules(data.modules || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load module settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setEnabled = async (module, enabled) => {
    setSavingKey(module.key);
    setError('');
    try {
      await api.patch('/modules', { key: module.key, enabled });
      setModules((current) => current.map((item) => item.key === module.key ? { ...item, enabled } : item));
    } catch (err) {
      setError(err.response?.data?.message || `Could not update ${module.label}.`);
    } finally {
      setSavingKey('');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="dashboard-eyebrow">Settings / module access</div>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Module access</h1>
        <p className="mt-1 text-sm text-muted">Enable or disable installed modules for the active institution. User role permissions still apply.</p>
      </div>
      <ErrorBanner message={error} />
      {loading ? <Spinner label="LOADING MODULE SETTINGS" /> : (
        <section className="dashboard-panel divide-y divide-line">
          {modules.map((module) => (
            <label key={module.key} className="flex items-center justify-between gap-4 p-4">
              <span>
                <span className="block text-sm font-semibold text-ink">{module.label}</span>
                <span className="mt-1 block text-xs text-muted">{module.route}{module.requires?.length ? ` · Requires ${module.requires.map((key) => modules.find((candidate) => candidate.key === key)?.label || key).join(', ')}` : ''}</span>
              </span>
              <input
                type="checkbox"
                aria-label={`Enable ${module.label}`}
                checked={module.enabled}
                disabled={savingKey === module.key || module.configurable === false}
                onChange={(event) => setEnabled(module, event.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          ))}
        </section>
      )}
    </div>
  );
}
