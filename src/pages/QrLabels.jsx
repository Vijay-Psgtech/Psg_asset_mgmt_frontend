import { useCallback, useEffect, useState } from 'react';
import api from '../api/client.js';
import DetailTableRow from '../components/DetailTableRow.jsx';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';

export default function QrLabels() {
  const [assets, setAssets] = useState([]);
  const [selected, setSelected] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [template, setTemplate] = useState({ columns: 2, rows: 5, widthMm: 95, heightMm: 42, showCategory: true });

  const load = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const [{ data }, { data: configData }] = await Promise.all([
        api.get('/assets', { params: { page, limit: 100 } }),
        api.get('/assets/configuration'),
      ]);
      setAssets(data.items || []);
      setPagination(data.pagination);
      setTemplate((current) => ({ ...current, ...(configData.configuration?.labelTemplate || {}) }));
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load assets for QR labels.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = (asset) => {
    setSelected((current) => current.some((item) => item._id === asset._id)
      ? current.filter((item) => item._id !== asset._id)
      : [...current, asset]);
  };
  const selectPage = () => {
    setSelected((current) => {
      const ids = new Set(current.map((item) => item._id));
      return [...current, ...assets.filter((asset) => !ids.has(asset._id))];
    });
  };
  const itemsPerPage = template.columns * template.rows;
  const labelPages = [];
  for (let index = 0; index < selected.length; index += itemsPerPage) {
    labelPages.push(selected.slice(index, index + itemsPerPage));
  }

  return (
    <div className="space-y-5">
      <style>{`@media print { body * { visibility: hidden !important; } .qr-print-pages, .qr-print-pages * { visibility: visible !important; } .qr-print-pages { position: absolute; left: 0; top: 0; width: 100%; } .qr-print-area { break-after: page; page-break-after: always; align-content: start; } .qr-print-area:last-child { break-after: auto; page-break-after: auto; } .qr-label { break-inside: avoid; page-break-inside: avoid; } }`}</style>
      <header className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div><div className="dashboard-eyebrow">Assets / labels</div><h1 className="mt-2 text-3xl font-semibold text-ink">Printable QR labels</h1><p className="mt-1 text-sm text-muted">Select assets, then print a label sheet. Only labels are included in the printout.</p></div>
        <div className="flex gap-2"><button type="button" className="btn-outline text-xs" onClick={selectPage} disabled={!assets.length}>Select this page</button><button type="button" className="btn-primary text-xs" onClick={() => window.print()} disabled={!selected.length}>Print {selected.length} label{selected.length === 1 ? '' : 's'}</button></div>
      </header>
      <ErrorBanner message={error} />
      {loading ? <Spinner label="LOADING ASSETS" /> : assets.length ? (
        <>
          <section className="dashboard-panel overflow-x-auto print:hidden">
            <table className="data-table w-full min-w-[600px] text-left"><thead><tr><th>Select</th><th>Asset tag</th><th>Name</th><th>Category</th></tr></thead><tbody>
              {assets.map((asset) => <DetailTableRow key={asset._id} record={asset} title="Asset details"><td><input type="checkbox" checked={selected.some((item) => item._id === asset._id)} onChange={() => toggle(asset)} aria-label={`Select ${asset.assetTag}`} /></td><td className="font-mono">{asset.assetTag}</td><td>{asset.name}</td><td>{asset.category}</td></DetailTableRow>)}
            </tbody></table>
          </section>
          {pagination.pages > 1 && <div className="flex items-center justify-center gap-3 text-sm text-muted print:hidden"><button className="btn-outline text-xs" disabled={pagination.page <= 1} onClick={() => load(pagination.page - 1)}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="btn-outline text-xs" disabled={pagination.page >= pagination.pages} onClick={() => load(pagination.page + 1)}>Next</button></div>}
          <div className="qr-print-pages">
            {labelPages.map((page, pageIndex) => <section className="qr-print-area grid gap-3" style={{ gridTemplateColumns: `repeat(${template.columns}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${template.rows}, ${template.heightMm}mm)` }} key={pageIndex}>
              {page.map((asset) => <article className="qr-label flex items-center gap-3 rounded border border-line bg-white p-3 text-slate-900" style={{ width: `${template.widthMm}mm`, minHeight: `${template.heightMm}mm` }} key={asset._id}>
                {asset.qrCode ? <img src={asset.qrCode} alt={`QR code for ${asset.assetTag}`} className="h-24 w-24 object-contain" /> : <div className="grid h-24 w-24 place-items-center border border-dashed text-xs">No QR</div>}
                <div className="min-w-0"><strong className="block font-mono text-sm">{asset.assetTag}</strong><span className="mt-1 block text-xs">{asset.name}</span>{template.showCategory && <span className="mt-1 block text-[10px] text-slate-500">{asset.category}</span>}</div>
              </article>)}
            </section>)}
          </div>
          {!selected.length && <EmptyState title="No labels selected" subtitle="Select assets from the list to prepare a printable sheet." />}
        </>
      ) : <EmptyState title="No assets found" subtitle="Create or import assets before printing labels." />}
    </div>
  );
}
