import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import { ErrorBanner, Spinner, EmptyState } from '../components/Common.jsx';

export default function LoginAttempts() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (nextPage = 1) => {
    setLoading(true);
    try {
      const { data } = await api.get('/audit-logs', { params: { entityType: 'Auth', page: nextPage, limit: 30 } });
      setItems((data.items || []).filter((item) => ['login', 'login_failed'].includes(item.action)));
      setPage(data.pagination.page);
      setPages(data.pagination.pages);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load login attempts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <header><div className="dashboard-eyebrow">Settings / security</div><h1 className="mt-2 text-3xl font-semibold text-ink">Login attempts</h1><p className="mt-1 text-sm text-muted">Successful and failed sign-in events recorded in the audit trail.</p></header>
      <ErrorBanner message={error} />
      {loading ? <Spinner label="LOADING LOGIN ATTEMPTS" /> : items.length ? (
        <section className="dashboard-panel overflow-x-auto">
          <table className="data-table w-full min-w-[700px] text-left">
            <thead><tr><th>Time</th><th>Result</th><th>Account</th><th>IP address</th><th>User agent</th></tr></thead>
            <tbody>{items.map((entry) => <tr key={entry._id}>
              <td>{new Date(entry.createdAt).toLocaleString()}</td>
              <td className={entry.action === 'login_failed' ? 'font-semibold text-red-600' : 'font-semibold text-emerald-700'}>{entry.action === 'login_failed' ? 'Failed' : 'Successful'}</td>
              <td>{entry.entityLabel || entry.performedBy?.email || '—'}</td>
              <td>{entry.ipAddress || '—'}</td>
              <td className="max-w-sm truncate" title={entry.userAgent || ''}>{entry.userAgent || '—'}</td>
            </tr>)}</tbody>
          </table>
          {pages > 1 && <div className="flex items-center justify-center gap-3 p-4 text-sm text-muted"><button className="btn-outline text-xs" disabled={page <= 1} onClick={() => load(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button className="btn-outline text-xs" disabled={page >= pages} onClick={() => load(page + 1)}>Next</button></div>}
        </section>
      ) : <EmptyState title="No login attempts" subtitle="Authentication events will appear here." />}
    </div>
  );
}
