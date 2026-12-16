import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import AssetAudits from './AssetAudits.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('creates an audit for due assets, records scans, and completes the session', async () => {
  const user = userEvent.setup();
  const asset = { _id: 'asset-1', assetTag: 'AST-001', name: 'Laptop One', status: 'available', auditDueAt: '2025-01-01T00:00:00.000Z' };
  const audit = { _id: 'audit-1', title: 'Quarterly audit', status: 'open', assets: [asset], scans: [], createdAt: '2025-01-01T00:00:00.000Z' };
  let auditCreated = false;
  let scanSubmitted;
  server.use(
    http.get(apiUrl('/asset-audits/due'), () => HttpResponse.json({ intervalDays: 90, items: auditCreated ? [] : [asset] })),
    http.get(apiUrl('/asset-audits'), () => HttpResponse.json({ data: auditCreated ? [audit] : [] })),
    http.post(apiUrl('/asset-audits'), async ({ request }) => {
      const body = await request.json();
      expect(body.assetIds).toEqual(['asset-1']);
      auditCreated = true;
      return HttpResponse.json(audit, { status: 201 });
    }),
    http.post(apiUrl('/asset-audits/audit-1/scans'), async ({ request }) => {
      scanSubmitted = await request.json();
      audit.scans.push({ asset, result: scanSubmitted.result, duplicate: false });
      return HttpResponse.json({ audit, scan: audit.scans[0] });
    }),
    http.patch(apiUrl('/asset-audits/audit-1/complete'), () => {
      audit.status = 'completed';
      return HttpResponse.json(audit);
    }),
  );

  render(<AssetAudits />);
  await user.click(await screen.findByRole('button', { name: 'Start audit (1)' }));
  await user.click(await screen.findByRole('button', { name: 'Record scan' }));

  await waitFor(() => expect(scanSubmitted).toMatchObject({ assetId: 'asset-1', result: 'found' }));
  await user.click(screen.getByRole('button', { name: 'Complete audit' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Complete audit' })).not.toBeInTheDocument());
});
