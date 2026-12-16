import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import DetailTableRow from '../components/DetailTableRow.jsx';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';

export default function UnacceptedItems() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/assignments/unaccepted');
      setItems(data.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load unaccepted assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5">
      <header>
        <div className="dashboard-eyebrow">Assignments / acceptance</div>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Unaccepted items</h1>
        <p className="mt-1 text-sm text-muted">Checkouts awaiting confirmation from the assigned user.</p>
      </header>
      <ErrorBanner message={error} />
      {loading ? <Spinner label="LOADING UNACCEPTED ITEMS" /> : items.length ? (
        <section className="dashboard-panel overflow-x-auto">
          <table className="data-table w-full min-w-[700px] text-left">
            <thead><tr><th>Asset</th><th>Assigned to</th><th>Checked out</th><th>Assigned by</th><th>Acceptance</th></tr></thead>
            <tbody>{items.map((assignment) => <DetailTableRow key={assignment._id} record={assignment} title="Unaccepted assignment details">
              <td><strong>{assignment.asset?.name || 'Asset'}</strong><span className="mt-1 block font-mono text-xs text-muted">{assignment.asset?.assetTag || '—'}</span></td>
              <td>{assignment.assignedTo?.name || '—'}<span className="mt-1 block text-xs text-muted">{assignment.assignedTo?.email || 'No email on record'}</span></td>
              <td>{assignment.checkoutDate ? new Date(assignment.checkoutDate).toLocaleDateString() : '—'}</td>
              <td>{assignment.checkedOutBy?.name || assignment.checkedOutBy?.email || '—'}</td>
              <td><span className="rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">Awaiting user</span></td>
            </DetailTableRow>)}</tbody>
          </table>
        </section>
      ) : <EmptyState title="No unaccepted items" subtitle="Assignments requiring user confirmation will appear here." />}
    </div>
  );
}
