import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import AssetForm from './AssetForm.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('uses configured categories, model suggestions, and custom asset fields on create', async () => {
  const user = userEvent.setup();
  let submittedAsset;
  server.use(
    http.get(apiUrl('/assets/configuration'), () => HttpResponse.json({
      configuration: {
        assetCategories: ['Workstation'],
        assetModels: ['Model X'],
        assetStatusLabels: [],
        assetCustomFields: [{ key: 'purchaseOrder', label: 'Purchase order', type: 'text', required: true, options: [] }],
      },
    })),
    http.get(apiUrl('/vendors'), () => HttpResponse.json({ data: [] })),
    http.post(apiUrl('/assets'), async ({ request }) => {
      submittedAsset = await request.json();
      return HttpResponse.json({ asset: { _id: 'asset-1' } }, { status: 201 });
    }),
  );

  render(<AssetForm />, { route: '/assets/new' });

  const category = await screen.findByLabelText('Category *');
  expect(category).toHaveValue('Workstation');
  expect(category).toHaveValue('Workstation');
  await user.type(screen.getByPlaceholderText('MacBook Pro 14"'), 'Graphics workstation');
  await user.type(screen.getByLabelText('Model'), 'Model X');
  await user.type(screen.getByLabelText(/Purchase order/), 'PO-481');
  await user.click(screen.getByRole('button', { name: 'Create Asset' }));

  await waitFor(() => expect(submittedAsset).toMatchObject({
      category: 'Workstation',
      model: 'Model X',
      customFields: { purchaseOrder: 'PO-481' },
    }));
});
