import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';
import DetailTableRow from '../components/DetailTableRow.jsx';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';

const formatDate = (value) => value ? new Date(value).toLocaleDateString() : '—';

export default function AssetAudits() {
  const [due, setDue] = useState([]);
  const [intervalDays, setIntervalDays] = useState(90);
  const [audits, setAudits] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedAuditId, setSelectedAuditId] = useState('');
  const [title, setTitle] = useState(`Quarterly asset audit — ${new Date().toISOString().slice(0, 10)}`);
  const [scanChoices, setScanChoices] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const selectedAudit = useMemo(() => audits.find((audit) => audit._id === selectedAuditId), [audits, selectedAuditId]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dueResponse, auditResponse] = await Promise.all([
        api.get('/asset-audits/due'),
        api.get('/asset-audits'),
      ]);
      const dueItems = dueResponse.data.items || [];
      const nextAudits = auditResponse.data.data || [];
      setDue(dueItems);
      setIntervalDays(dueResponse.data.intervalDays || 90);
      setAudits(nextAudits);
      setSelectedIds((ids) => ids.length ? ids : dueItems.map((asset) => asset._id));
      setSelectedAuditId((id) => id || nextAudits.find((audit) => audit.status === 'open')?._id || '');
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load asset audit information.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleAsset = (id) => {
    setSelectedIds((ids) => ids.includes(id) ? ids.filter((assetId) => assetId !== id) : [...ids, id]);
  };

  const createAudit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/asset-audits', { title, assetIds: selectedIds });
      setSelectedAuditId(data._id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create the asset audit.');
    } finally {
      setSaving(false);
    }
  };

  const recordScan = async (assetId) => {
    if (!selectedAudit) return;
    setSaving(true);
    setError('');
    try {
      await api.post(`/asset-audits/${selectedAudit._id}/scans`, {
        assetId,
        result: scanChoices[assetId] || 'found',
      });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not record this audit result.');
    } finally {
      setSaving(false);
    }
  };

  const completeAudit = async () => {
    if (!selectedAudit) return;
    setSaving(true);
    setError('');
    try {
      await api.patch(`/asset-audits/${selectedAudit._id}/complete`);
      setSelectedAuditId('');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not complete the audit.');
    } finally {
      setSaving(false);
    }
  };

  const scannedByAsset = useMemo(() => {
    const scans = new Map();
    for (const scan of selectedAudit?.scans || []) {
      if (!scan.duplicate) scans.set(scan.asset?._id || scan.asset, scan);
    }
    return scans;
  }, [selectedAudit]);

  if (loading && !audits.length && !due.length) return <Spinner label="LOADING ASSET AUDITS" />;

  return (
    <div className="space-y-5">
      <header>
        <div className="dashboard-eyebrow">Assets / audit schedule</div>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Asset audits</h1>
        <p className="mt-1 text-sm text-muted">Institution-wide audits are due every {intervalDays} days. Individual assets can override their next due date.</p>
      </header>
      <ErrorBanner message={error} />

      <section className="dashboard-panel space-y-4 p-5">
        <div>
          <h2 className="font-semibold text-ink">Due for audit ({due.length})</h2>
          <p className="mt-1 text-xs text-muted">Select the assets to include in a new audit. Audits must record a result for each selected asset before completion.</p>
        </div>
        {due.length ? (
          <>
            <div className="overflow-x-auto">
              <table className="data-table w-full min-w-[640px] text-left">
                <thead><tr><th>Select</th><th>Asset</th><th>Status</th><th>Location</th><th>Due</th></tr></thead>
                <tbody>
                  {due.map((asset) => (
                    <DetailTableRow key={asset._id} record={asset} title="Asset audit details">
                      <td><input aria-label={`Select ${asset.assetTag}`} type="checkbox" checked={selectedIds.includes(asset._id)} onChange={() => toggleAsset(asset._id)} /></td>
                      <td><strong>{asset.assetTag}</strong><div className="text-xs text-muted">{asset.name}</div></td>
                      <td>{asset.status}</td><td>{asset.location || '—'}</td><td>{formatDate(asset.auditDueAt)}</td>
                    </DetailTableRow>
                  ))}
                </tbody>
              </table>
            </div>
            <form onSubmit={createAudit} className="flex flex-wrap items-end gap-3">
              <label className="label min-w-64 flex-1">Audit title<input className="input mt-1" required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
              <button type="submit" className="btn-primary text-xs" disabled={saving || !selectedIds.length}>{saving ? 'Creating…' : `Start audit (${selectedIds.length})`}</button>
            </form>
          </>
        ) : <EmptyState title="No assets are due" subtitle="Assets become due after the configured audit interval or on their override date." />}
      </section>

      <section className="dashboard-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="font-semibold text-ink">Audit sessions</h2><p className="mt-1 text-xs text-muted">Recording a missing or damaged item updates its asset status.</p></div>
          {selectedAudit?.status === 'open' && <button className="btn-primary text-xs" disabled={saving} onClick={completeAudit}>Complete audit</button>}
        </div>
        {audits.length ? (
          <div className="flex flex-wrap gap-2">
            {audits.map((audit) => <button key={audit._id} type="button" onClick={() => setSelectedAuditId(audit._id)} className={`rounded border px-3 py-2 text-left text-xs ${selectedAuditId === audit._id ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted'}`}><span className="block font-semibold">{audit.title}</span><span>{audit.status} · {formatDate(audit.createdAt)}</span></button>)}
          </div>
        ) : <EmptyState title="No audit sessions" subtitle="Start an audit when assets are due." />}

        {selectedAudit && (
          <div className="overflow-x-auto">
            <table className="data-table w-full min-w-[700px] text-left">
              <thead><tr><th>Asset</th><th>Current result</th><th>Record result</th><th>Action</th></tr></thead>
              <tbody>
                {(selectedAudit.assets || []).map((asset) => {
                  const scan = scannedByAsset.get(asset._id);
                  return (
                    <tr key={asset._id}>
                      <td><strong>{asset.assetTag}</strong><div className="text-xs text-muted">{asset.name}</div></td>
                      <td>{scan?.result || 'Not scanned'}</td>
                      <td><select className="input" value={scanChoices[asset._id] || 'found'} onChange={(event) => setScanChoices((choices) => ({ ...choices, [asset._id]: event.target.value }))} disabled={selectedAudit.status !== 'open'}><option value="found">Found</option><option value="missing">Missing</option><option value="damaged">Damaged</option></select></td>
                      <td><button className="btn-outline text-xs" disabled={saving || selectedAudit.status !== 'open'} onClick={() => recordScan(asset._id)}>Record scan</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
