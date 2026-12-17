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
  const [retentionPolicy, setRetentionPolicy] = useState(null);
  const [securityReadiness, setSecurityReadiness] = useState(null);
  const [privacyRequests, setPrivacyRequests] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ data: backupData }, { data: previewData }, { data: policyData }, { data: securityData }, { data: requestData }] = await Promise.all([
        api.get('/admin-tools/backups'),
        api.get('/admin-tools/purge-preview'),
        api.get('/admin-tools/retention-policy'),
        api.get('/admin-tools/security-readiness'),
        api.get('/admin-tools/privacy-requests'),
      ]);
      setBackups(backupData.backups || []);
      setPurgePreview(previewData);
      setRetentionPolicy(policyData.policy);
      setSecurityReadiness(securityData);
      setPrivacyRequests(requestData.requests || []);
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

  const saveRetentionPolicy = async (event) => {
    event.preventDefault(); setBusy('retention'); setError(''); setMessage('');
    try {
      const { data } = await api.put('/admin-tools/retention-policy', {
        deletedAssetDays: retentionPolicy.deletedAssetDays,
        deletedUserDays: retentionPolicy.deletedUserDays,
        auditLogDays: retentionPolicy.auditLogDays,
        privacyRequestDays: retentionPolicy.privacyRequestDays,
        automaticPurgeEnabled: retentionPolicy.automaticPurgeEnabled,
      });
      setRetentionPolicy(data.policy);
      await load();
      setMessage('Retention policy saved. Automatic deletion is only active when explicitly enabled.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not save retention settings.'); }
    finally { setBusy(''); }
  };

  const runPurge = async () => {
    const confirmation = window.prompt('This permanently deletes all records currently eligible under the policy. Type PURGE EXPIRED DATA to continue.');
    if (confirmation !== 'PURGE EXPIRED DATA') return;
    setBusy('purge'); setError(''); setMessage('');
    try {
      const { data } = await api.post('/admin-tools/purge', { confirmation });
      setPurgePreview(data.preview);
      setMessage(`Permanent cleanup finished: ${data.result.purgedAssets} assets, ${data.result.purgedUsers} users, ${data.result.purgedAuditLogs} audit events, and ${data.result.purgedPrivacyRequests} old privacy requests removed.`);
    } catch (requestError) { setError(requestError.response?.data?.message || 'Permanent cleanup failed.'); }
    finally { setBusy(''); }
  };

  const reviewPrivacyRequest = async (id, status) => {
    const response = window.prompt('Optional response for the requester:', 'Your request was reviewed by an administrator.');
    if (response === null) return;
    setBusy(id); setError('');
    try {
      await api.patch(`/admin-tools/privacy-requests/${id}`, { status, response });
      await load();
      setMessage('Privacy request updated.');
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not update the privacy request.'); }
    finally { setBusy(''); }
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
        <p className="text-sm text-muted">Eligible records are permanently erased. The preview does not delete data. Configure retention below; automatic deletion is off by default.</p>
        {purgePreview && <div className="grid gap-3 sm:grid-cols-4">{Object.entries(purgePreview.eligible).map(([key, value]) => <div key={key} className="rounded border border-line p-3"><strong className="block text-xl text-ink">{value}</strong><span className="text-xs text-muted">eligible {key}</span></div>)}</div>}
        <button type="button" className="btn-outline border-red-300 text-red-700" disabled={Boolean(busy) || !purgePreview || !Object.values(purgePreview.eligible).some(Boolean)} onClick={runPurge}>Permanently purge eligible data</button>
      </section>
      {retentionPolicy && <form className="card space-y-4 p-5" onSubmit={saveRetentionPolicy}>
        <div><h2 className="text-lg font-semibold text-ink">Retention policy</h2><p className="text-sm text-muted">Minimum recovery periods are enforced by the API. Audit and privacy-request retention can be longer.</p></div>
        <div className="grid gap-4 sm:grid-cols-2">{[
          ['deletedAssetDays', 'Deleted asset recovery days'], ['deletedUserDays', 'Deleted account recovery days'],
          ['auditLogDays', 'Audit log retention days'], ['privacyRequestDays', 'Privacy request retention days'],
        ].map(([key, label]) => <label key={key} className="label">{label}<input className="input mt-2" type="number" min={key === 'auditLogDays' ? 90 : key === 'privacyRequestDays' ? 365 : 30} max="3650" value={retentionPolicy[key]} onChange={(event) => setRetentionPolicy((current) => ({ ...current, [key]: Number(event.target.value) }))} /></label>)}</div>
        <label className="flex items-start gap-3 text-sm text-ink"><input type="checkbox" checked={retentionPolicy.automaticPurgeEnabled} onChange={(event) => setRetentionPolicy((current) => ({ ...current, automaticPurgeEnabled: event.target.checked }))} /><span>Enable the daily automatic purge job. This permanently removes eligible records.</span></label>
        <button className="btn-primary" disabled={Boolean(busy)}>Save retention policy</button>
      </form>}
      <section className="card space-y-4 p-5">
        <div><h2 className="text-lg font-semibold text-ink">Privacy requests</h2><p className="text-sm text-muted">Review access, correction, deletion, and restriction requests. Completing deletion disables the account and schedules erasure under the configured policy.</p></div>
        {privacyRequests.length === 0 ? <p className="text-sm text-muted">No privacy requests are waiting.</p> : privacyRequests.map((item) => <article key={item._id} className="rounded border border-line p-3"><div className="flex flex-wrap justify-between gap-2"><strong className="text-sm text-ink">{item.type} · {item.requester?.name || 'Former user'} ({item.requester?.email || 'identity erased'})</strong><span className="text-xs text-muted">{item.status.replaceAll('_', ' ')}</span></div>{item.details && <p className="mt-2 text-sm text-muted">{item.details}</p>}<div className="mt-3 flex flex-wrap gap-2">{item.status === 'pending' && <button className="btn-outline text-xs" disabled={Boolean(busy)} onClick={() => reviewPrivacyRequest(item._id, 'in_review')}>Start review</button>}{!['completed', 'rejected'].includes(item.status) && <><button className="btn-outline text-xs" disabled={Boolean(busy)} onClick={() => reviewPrivacyRequest(item._id, 'completed')}>Complete</button><button className="btn-outline text-xs" disabled={Boolean(busy)} onClick={() => reviewPrivacyRequest(item._id, 'rejected')}>Reject</button></>}</div>{item.response && <p className="mt-2 text-xs text-muted">Response: {item.response}</p>}</article>)}
      </section>
      {securityReadiness && <section className="card space-y-4 p-5">
        <div><h2 className="text-lg font-semibold text-ink">Security and integration readiness</h2><p className="text-sm text-muted">This validates configuration shape; external connection checks require deployment credentials and are explicitly marked below.</p></div>
        <div className="grid gap-2 sm:grid-cols-2">{Object.entries(securityReadiness.controls).map(([key, value]) => <div key={key} className="rounded border border-line p-3 text-sm"><strong>{key}</strong><p className="text-xs text-muted">Configured: {String(value.configured)} · Verified: {String(value.verified)}</p></div>)}{Object.entries(securityReadiness.integrations).map(([key, value]) => <div key={key} className="rounded border border-line p-3 text-sm"><strong>{key}</strong><p className="text-xs text-muted">Configured: {String(value.configured)} · Live check: {value.liveCheck}</p></div>)}</div>
        <p className="text-xs text-muted">{securityReadiness.note}</p>
      </section>}
    </div>
  );
}
