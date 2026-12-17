import { useState } from 'react';
import api from '../api/client.js';
import { ErrorBanner } from '../components/Common.jsx';
import { parseAssetCsv } from '../utils/assetCsv.js';

const example = JSON.stringify([{ name: 'ThinkPad X1 Carbon', category: 'Laptop', brand: 'Lenovo', model: 'X1 Carbon', status: 'available', serialNumber: 'SERIAL-001' }], null, 2);

export default function Import() {
  const [value, setValue] = useState(example);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const importAssets = async (event) => {
    event.preventDefault(); setLoading(true); setMessage(''); setError('');
    try { const records = JSON.parse(value); const { data } = await api.post('/import/assets', { assets: records }); setMessage(`${data.imported} asset${data.imported === 1 ? '' : 's'} imported successfully.`); }
    catch (err) {
      const status = err.response?.status;
      if (err instanceof SyntaxError) setError('Enter valid JSON.');
      else if (status === 401) setError('Your session has expired. Sign in again, then retry the import.');
      else if (status === 403) setError(err.response?.data?.message || 'Your account is not permitted to import assets.');
      else {
        const requestId = err.response?.headers?.['x-request-id'];
        const message = err.response?.data?.message || 'Could not import assets.';
        setError(`${message}${requestId ? ` Reference: ${requestId}` : ''}`);
      }
    }
    finally { setLoading(false); }
  };
  const uploadCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    try {
      const records = parseAssetCsv(await file.text());
      setValue(JSON.stringify(records, null, 2));
      setMessage(`${records.length} asset record${records.length === 1 ? '' : 's'} loaded from CSV. Review and import when ready.`);
    } catch (parseError) {
      setError(parseError.message || 'Could not read the CSV file.');
    } finally {
      event.target.value = '';
    }
  };
  const downloadTemplate = () => {
    const csv = 'assetTag,name,category,brand,model,serialNumber,status,purchaseDate,purchaseCost,vendor,warrantyExpiry,location,notes\n,ThinkPad X1 Carbon,Laptop,Lenovo,ThinkPad X1 Carbon,SERIAL-001,available,2026-01-15,1299.99,Example Vendor,2028-01-15,Main office,Example asset\n';
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'asset-import-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };
  return <div className="max-w-3xl space-y-6"><div><div className="dashboard-eyebrow">Data / import</div><h1 className="mt-2 text-3xl font-semibold text-ink">Import Assets</h1><p className="mt-1 text-sm text-muted">Import up to 500 assets into MongoDB using JSON or CSV.</p></div><form onSubmit={importAssets} className="card space-y-4 p-5 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">Import source</strong><div className="flex gap-2"><button type="button" className="btn-outline text-xs" onClick={downloadTemplate}>CSV template</button><label className="btn-outline cursor-pointer text-xs">Choose CSV<input type="file" accept=".csv,text/csv" className="sr-only" onChange={uploadCsv} /></label></div></div><label className="label">Asset JSON<textarea className="input mt-2 min-h-72 font-mono text-xs" value={value} onChange={(event) => setValue(event.target.value)} required /></label><p className="text-xs text-muted">Required fields: name and category. CSV rows are reviewed before import. New category names in an import are added to this institution’s shared asset and accessory categories.</p><ErrorBanner message={error} />{message && <p className="text-sm text-emerald-700">{message}</p>}<div className="flex justify-end"><button className="btn-primary text-xs" disabled={loading}>{loading ? 'Importing...' : 'Import to database'}</button></div></form></div>;
}
