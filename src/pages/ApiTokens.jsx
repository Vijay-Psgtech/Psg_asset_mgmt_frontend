import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const SCOPES = [
  ['assets:read', 'Read assets'],
  ['assignments:read', 'Read my assignments'],
];

export default function ApiTokens() {
  const { user } = useAuth();
  const institutionId = String(user?.institution?._id || user?.institution || '');
  const availableScopes = SCOPES.filter(([scope]) => scope !== 'assets:read'
    || ['asset_manager', 'auditor', 'admin', 'superadmin'].includes(user?.role));
  const [tokens, setTokens] = useState([]);
  const [name, setName] = useState('');
  const [scopes, setScopes] = useState(() => (
    ['asset_manager', 'auditor', 'admin', 'superadmin'].includes(user?.role)
      ? ['assets:read']
      : ['assignments:read']
  ));
  const [expiresInDays, setExpiresInDays] = useState(90);
  const [issuedToken, setIssuedToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (!institutionId) {
      setTokens([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setTokens([]);
    try {
      const { data } = await api.get('/api-tokens');
      setTokens(data.tokens || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load API tokens.');
    } finally {
      setLoading(false);
    }
  }, [institutionId]);

  useEffect(() => { load(); }, [load]);

  const create = async (event) => {
    event.preventDefault();
    if (!institutionId) {
      setError('Select an institution before managing API tokens.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    setIssuedToken('');
    try {
      const { data } = await api.post('/api-tokens', { name, scopes, expiresInDays: Number(expiresInDays) });
      setIssuedToken(data.token.token);
      setName('');
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not create API token.');
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (token) => {
    if (!window.confirm(`Revoke "${token.name}"? Applications using it will stop authenticating immediately.`)) return;
    setError('');
    try {
      await api.delete(`/api-tokens/${token._id}`);
      setMessage('API token revoked.');
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not revoke API token.');
    }
  };

  const toggleScope = (scope) => setScopes((current) => current.includes(scope)
    ? current.filter((value) => value !== scope)
    : [...current, scope]);

  if (loading) return <Spinner label="LOADING API TOKENS" />;

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Profile / integrations</div><h1 className="mt-2 text-3xl font-semibold text-ink">API tokens</h1><p className="mt-1 text-sm text-muted">Create revocable, read-only credentials for integrations. Token values are shown once and stored only as hashes.</p></header>
      <ErrorBanner message={error} />
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
      {issuedToken && <section className="rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><strong>Copy this token now. It cannot be shown again.</strong><code className="mt-2 block break-all rounded bg-white p-3 font-mono text-xs">{issuedToken}</code><button type="button" className="btn-outline mt-3 text-xs" onClick={() => { navigator.clipboard?.writeText(issuedToken); setMessage('Token copied to clipboard.'); }}>Copy token</button></section>}
      <form onSubmit={create} className="card space-y-4 p-5">
        <h2 className="text-lg font-semibold text-ink">Create a token</h2>
        {!institutionId && <p className="text-sm text-amber-800">Select an institution before managing API tokens.</p>}
        <label className="label block max-w-lg">Name<input className="input mt-2" required minLength="2" maxLength="100" value={name} onChange={(event) => setName(event.target.value)} placeholder="Inventory export integration" /></label>
        <fieldset className="space-y-2"><legend className="label">Read-only scopes</legend><div className="flex flex-wrap gap-4">{availableScopes.map(([scope, label]) => <label key={scope} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={scopes.includes(scope)} onChange={() => toggleScope(scope)} />{label}</label>)}</div></fieldset>
        <label className="label block max-w-xs">Expires in<select className="input mt-2" value={expiresInDays} onChange={(event) => setExpiresInDays(event.target.value)}><option value="30">30 days</option><option value="90">90 days</option><option value="365">365 days</option></select></label>
        <button className="btn-primary text-xs" disabled={!institutionId || saving || !name.trim() || !scopes.length}>{saving ? 'Creating…' : 'Create token'}</button>
      </form>
      <section className="card space-y-3 p-5">
        <h2 className="text-lg font-semibold text-ink">Active and revoked tokens</h2>
        {tokens.length ? <div className="overflow-x-auto"><table className="data-table w-full min-w-[700px] text-left"><thead><tr><th>Name</th><th>Token prefix</th><th>Scopes</th><th>Expires</th><th>Status</th><th /></tr></thead><tbody>{tokens.map((token) => <tr key={token._id}><td>{token.name}</td><td className="font-mono text-xs">{token.prefix}</td><td>{token.scopes.join(', ')}</td><td>{new Date(token.expiresAt).toLocaleDateString()}</td><td>{token.revokedAt ? 'Revoked' : new Date(token.expiresAt) <= new Date() ? 'Expired' : 'Active'}</td><td>{!token.revokedAt && new Date(token.expiresAt) > new Date() && <button className="btn-outline text-xs" onClick={() => revoke(token)}>Revoke</button>}</td></tr>)}</tbody></table></div> : <EmptyState title="No API tokens" subtitle="Create a read-only token for a trusted integration." />}
      </section>
    </div>
  );
}
