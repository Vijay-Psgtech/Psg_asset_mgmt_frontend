import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { ErrorBanner, Spinner } from '../components/Common.jsx';

export default function PrivacyCenter() {
  const [notice, setNotice] = useState(null);
  const [consent, setConsent] = useState(null);
  const [requests, setRequests] = useState([]);
  const [type, setType] = useState('access');
  const [details, setDetails] = useState('');
  const [productUpdates, setProductUpdates] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [{ data: privacy }, { data: requestData }] = await Promise.all([
        api.get('/privacy/consent'), api.get('/privacy/requests'),
      ]);
      setNotice(privacy.notice);
      setConsent(privacy.consent);
      setProductUpdates(privacy.consent?.productUpdates || false);
      setRequests(requestData.requests || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load privacy settings.');
    } finally { setBusy(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const saveConsent = async () => {
    setBusy(true); setError(''); setMessage('');
    try {
      const { data } = await api.put('/privacy/consent', { noticeVersion: notice.version, productUpdates });
      setConsent(data.consent);
      setMessage('Privacy notice acknowledgment and preferences saved.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not save privacy preferences.');
    } finally { setBusy(false); }
  };

  const submitRequest = async (event) => {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      await api.post('/privacy/requests', { type, details });
      setDetails('');
      await load();
      setMessage('Your request was submitted for administrator review.');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not submit privacy request.');
    } finally { setBusy(false); }
  };

  const exportRequest = async (id) => {
    setBusy(true); setError('');
    try {
      const { data } = await api.get(`/privacy/requests/${id}/export`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'my-personal-data.json'; anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) { setError(requestError.response?.data?.message || 'Could not export your data.'); }
    finally { setBusy(false); }
  };

  if (!notice && busy) return <Spinner label="LOADING PRIVACY CENTER" />;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header><div className="dashboard-eyebrow">Account / privacy</div><h1 className="mt-2 text-3xl font-semibold text-ink">Privacy Center</h1><p className="mt-1 text-sm text-muted">Review what the service stores, save your preferences, and submit a personal-data request.</p></header>
      <ErrorBanner message={error} />
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      {notice && <>
        <section className="card space-y-4 p-5">
          <div><h2 className="text-lg font-semibold text-ink">Privacy notice</h2><p className="text-xs text-muted">Version {notice.version}{notice.contactEmail ? ` · Contact ${notice.contactEmail}` : ''}</p></div>
          {notice.sections.map((section) => <div key={section.title}><h3 className="text-sm font-semibold text-ink">{section.title}</h3><p className="mt-1 text-sm leading-6 text-muted">{section.body}</p></div>)}
          {notice.legalReviewRequired && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">This notice is a product template. Your organization must review and adapt it for its jurisdiction, purposes, providers, and contact process.</p>}
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">Acknowledgment and choices</h2>
          <p className="text-sm text-muted">Acknowledging confirms you have seen this notice; it does not replace your organization’s legal basis for processing. Optional product-update consent defaults to off.</p>
          <label className="flex items-start gap-3 text-sm text-ink"><input type="checkbox" checked={productUpdates} onChange={(event) => setProductUpdates(event.target.checked)} /><span>Allow optional product-update emails if this service enables them. This setting can be withdrawn here.</span></label>
          <button className="btn-primary" disabled={busy} onClick={saveConsent}>Acknowledge notice and save choices</button>
          <p className="text-xs text-muted">Saved notice version: {consent?.noticeVersion || 'Not yet acknowledged'}{consent?.acknowledgedAt ? ` · ${new Date(consent.acknowledgedAt).toLocaleString()}` : ''}</p>
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="text-lg font-semibold text-ink">Request access, correction, deletion, or restriction</h2>
          <p className="text-sm text-muted">Requests are reviewed by an administrator, who may verify identity and explain any records that must be retained.</p>
          <form className="grid gap-3 sm:grid-cols-[220px_1fr]" onSubmit={submitRequest}>
            <label className="label">Request type<select className="input mt-2" value={type} onChange={(event) => setType(event.target.value)}><option value="access">Get a copy of my data</option><option value="correction">Correct my information</option><option value="deletion">Request account/data deletion</option><option value="restriction">Restrict processing</option></select></label>
            <label className="label">Details (optional)<textarea className="input mt-2 min-h-20" maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="Describe the information or correction you are requesting." /></label>
            <button className="btn-primary sm:col-span-2 sm:justify-self-end" disabled={busy}>Submit request</button>
          </form>
          <div className="space-y-2">{requests.map((item) => <article key={item._id} className="rounded border border-line p-3"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm text-ink">{item.type} request</strong><span className="text-xs text-muted">{item.status.replaceAll('_', ' ')} · {new Date(item.createdAt).toLocaleDateString()}</span></div>{item.response && <p className="mt-2 text-sm text-muted">{item.response}</p>}{item.type === 'access' && <button type="button" disabled={busy} className="btn-outline mt-3 text-xs" onClick={() => exportRequest(item._id)}>Download my data</button>}</article>)}</div>
        </section>
      </>}
    </div>
  );
}
