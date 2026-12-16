import { useEffect, useState } from 'react';
import client from '../api/client.js';
import { EmptyState, Spinner } from '../components/Common.jsx';

const TYPES = ['assets', 'assignments', 'maintenance', 'tickets', 'approvals', 'tasks', 'problems', 'changes', 'releases', 'deployments', 'knowledge-base', 'vendors', 'licenses', 'endpoints', 'vulnerabilities', 'logs'];
const TYPE_MODULES = {
  assets: 'assets',
  assignments: 'assignments',
  maintenance: 'maintenance',
  tickets: 'tickets',
  approvals: 'approvals',
  tasks: 'tasks',
  problems: 'problems',
  changes: 'changes',
  releases: 'releases',
  deployments: 'deployment-tracking',
  'knowledge-base': 'knowledge-base',
  vendors: 'vendors',
  licenses: 'inventory',
  endpoints: 'endpoint-inventory',
  vulnerabilities: 'endpoint-inventory',
  logs: 'audit-log',
};

function readBlobText(blob) {
  if (typeof blob.text === 'function') return blob.text();
  if (typeof FileReader === 'undefined') return Promise.resolve('');
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsText(blob);
  });
}

async function downloadErrorMessage(error) {
  let data = error.response?.data;
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    const body = await readBlobText(data);
    try {
      data = JSON.parse(body);
    } catch {
      return '';
    }
  }
  return typeof data?.message === 'string' ? data.message : '';
}

export default function Reports() {
  const [data, setData] = useState(null);
  const [availableTypes, setAvailableTypes] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    Promise.all([client.get('/reports/overview'), client.get('/modules')])
      .then(([reportResponse, moduleResponse]) => {
        setData(reportResponse.data);
        const enabled = new Set((moduleResponse.data.modules || []).filter((module) => module.enabled).map((module) => module.key));
        setAvailableTypes(TYPES.filter((type) => enabled.has(TYPE_MODULES[type])));
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load reports or module access.'))
      .finally(() => setLoading(false));
  }, []);
  const download = async (type) => {
    try {
      const response = await client.get('/reports/download', { params: { type }, responseType: 'blob' });
      const url = URL.createObjectURL(response.data); const link = document.createElement('a'); link.href = url; link.download = `assetrak-${type}-report.csv`; link.click(); URL.revokeObjectURL(url);
    } catch (requestError) {
      const message = await downloadErrorMessage(requestError);
      setError(message || `Could not download ${type} report.`);
    }
  };
  return <div className="space-y-6">
    <div><h1 className="text-3xl font-bold text-[#172033]">Reports center</h1><p className="mt-1 text-sm text-muted">Export institution-scoped operational and inventory data.</p></div>
    {error && <div className="card p-4 text-sm text-red-500">{error}</div>}
    {loading ? <Spinner label="LOADING REPORTS" /> : availableTypes.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{availableTypes.map((type) => <div className="card p-5" key={type}><div className="text-xs font-semibold uppercase tracking-wider text-muted">{type}</div><div className="mt-3 text-3xl font-bold text-[#172033]">{data?.totals?.[type] ?? '—'}</div><button onClick={() => download(type)} className="btn-outline mt-4 w-full text-xs">Download CSV</button></div>)}</div> : <EmptyState title="No reports available" subtitle="Enable an operational module for this institution to include its report." />}
    <div className="card p-5"><div className="text-xs font-semibold uppercase tracking-wider text-muted">Open SLA breaches</div><div className="mt-2 text-3xl font-bold text-red-600">{data?.totals?.slaBreached ?? '—'}</div></div>
    <div className="card p-6"><h2 className="font-semibold text-[#172033]">Report coverage</h2><div className="mt-4 grid gap-3 text-sm text-muted md:grid-cols-2"><div>✓ Asset inventory and status</div><div>✓ Assignment and return history</div><div>✓ Maintenance workload and costs</div><div>✓ Ticket volumes and business-hour SLA deadlines/breaches</div><div>✓ Approval decisions and sequential change approvals</div><div>✓ Tasks, problems, changes, and releases</div><div>✓ Manual deployment tracking and knowledge articles</div><div>✓ Vendor directory</div><div>✓ License seats and expiry data (license keys excluded)</div><div>✓ Imported endpoint patch/software inventory</div><div>✓ Imported vulnerability findings</div><div>✓ Audit activity trail</div></div><p className="mt-4 text-xs text-muted">Vulnerability data reflects imported snapshots only. Deployment reports contain manually tracked records; remote deployment and live scanning are not implemented.</p></div>
  </div>;
}
