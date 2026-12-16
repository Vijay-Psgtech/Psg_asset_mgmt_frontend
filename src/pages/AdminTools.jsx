import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';

export default function AdminTools() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [purgePreview, setPurgePreview] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: backupData }, { data: previewData }] = await Promise.all([
        api.get('/admin-tools/backups'),
        api.get('/admin-tools/purge-preview'),
      ]);
      setBackups(backupData.backups || []);
      setPurgePreview(previewData);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load admin tools.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const createBackup = async () => {
    setBusy('create');
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/admin-tools/backups');
      setBackups(data.backups || []);
      setMessage('Encrypted backup created successfully.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Backup creation failed. Check the server configuration and logs.');
    } finally {
      setBusy('');
    }
  };

  const verifyBackup = async (filename) => {
    setBusy(filename);
    setError('');
    setMessage('');
    try {
      await api.post('/admin-tools/backups/verify', { filename });
      setMessage(`Restore verification passed for ${filename}. The temporary verification database was removed.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Backup verification failed. Check the restore configuration and server logs.');
    } finally {
      setBusy('');
    }
  };

  const downloadBackup = async (filename) => {
    setBusy(filename);
    setError('');
    try {
      const { data } = await api.get(`/admin-tools/backups/${encodeURIComponent(filename)}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not download this backup.');
    } finally {
      setBusy('');
    }
  };

  if (loading) return <Spinner label="LOADING ADMIN TOOLS" />;

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Settings / system administration</div><h1 className="mt-2 text-3xl font-semibold text-ink">Backup and data tools</h1><p className="mt-1 text-sm text-muted">Create encrypted backups, verify them in an isolated temporary database, and review records eligible for retention cleanup.</p></header>
      <ErrorBanner message={error} />
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      <section className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-ink">Encrypted backups</h2><p className="mt-1 text-xs text-muted">Archives are encrypted before storage. Downloaded files still require the configured backup key.</p></div><button className="btn-primary text-xs" onClick={createBackup} disabled={Boolean(busy)}>{busy === 'create' ? 'Creating…' : 'Create backup'}</button></div>
        {backups.length ? <div className="overflow-x-auto"><table className="data-table w-full min-w-[650px] text-left"><thead><tr><th>Archive</th><th>Created</th><th>Size</th><th>Actions</th></tr></thead>        <tbody>{backups.map((backup) => <tr key={backup.filename}><td className="font-mono text-xs">{backup.filename}</td><td>{new Date(backup.createdAt).toLocaleString()}</td><td>{(backup.sizeBytes / 1024 / 1024).toFixed(2)} MB</td><td className="flex gap-2"><button className="btn-outline text-xs" disabled={Boolean(busy)} onClick={() => verifyBackup(backup.filename)}>{busy === backup.filename ? 'Verifying…' : 'Verify restore'}</button><button type="button" className="btn-outline text-xs" disabled={Boolean(busy)} onClick={() => downloadBackup(backup.filename)}>Download</button></td></tr>)}</tbody></table></div> : <EmptyState title="No local backups found" subtitle="Create an encrypted backup after the server backup tools and keys are configured." />}
      </section>
      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold text-ink">Deleted-record retention preview</h2>
        <p className="text-sm text-muted">This is preview-only. No permanent deletion action is exposed. Records are counted only after the 30-day grace period.</p>
        {purgePreview && <div className="grid gap-3 sm:grid-cols-3"><div className="rounded border border-line p-3"><strong className="block text-xl text-ink">{purgePreview.eligible.assets}</strong><span className="text-xs text-muted">eligible deleted assets</span></div><div className="rounded border border-line p-3"><strong className="block text-xl text-ink">{purgePreview.eligible.users}</strong><span className="text-xs text-muted">eligible deleted users</span></div><div className="rounded border border-line p-3"><strong className="block text-sm text-ink">Preview only</strong><span className="text-xs text-muted">permanent purge is disabled</span></div></div>}
      </section>
    </div>
  );
}
