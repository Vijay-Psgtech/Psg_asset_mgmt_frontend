import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { fireEvent, render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import AssetSettings from './AssetSettings.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('loads configured categories and saves newly added categories', async () => {
  const user = userEvent.setup();
  let savedConfiguration;
  server.use(
    http.get(apiUrl('/setup'), () => HttpResponse.json({
      configuration: {
        assetCategories: ['Laptop'],
        assetModels: [],
        assetStatusLabels: [],
        assetCustomFields: [],
      },
    })),
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json({ byCategory: { Laptop: 3 } })),
    http.patch(apiUrl('/setup'), async ({ request }) => {
      savedConfiguration = await request.json();
      return HttpResponse.json({ configuration: savedConfiguration });
    }),
  );

  render(<AssetSettings />, { route: '/asset-settings', user: { institution: 'institution-1' } });

  expect(await screen.findByLabelText('Category Laptop')).toHaveValue('Laptop');
  expect(screen.getByText('3')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'New category' }), 'Workstation');
  await user.click(screen.getByRole('button', { name: 'Add category' }));
  await user.click(screen.getByRole('button', { name: 'Save categories' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Asset settings saved.');
  expect(savedConfiguration.assetCategories).toEqual(['Laptop', 'Workstation']);
});

it('saves status label, type, and color configuration', async () => {
  const user = userEvent.setup();
  let savedConfiguration;
  server.use(
    http.get(apiUrl('/setup'), () => HttpResponse.json({ configuration: { assetCategories: ['Laptop'], assetModels: [], assetStatusLabels: [], assetCustomFields: [] } })),
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json({ byCategory: {} })),
    http.patch(apiUrl('/setup'), async ({ request }) => {
      savedConfiguration = await request.json();
      return HttpResponse.json({ configuration: savedConfiguration });
    }),
  );
  render(<AssetSettings />, { route: '/asset-settings', user: { institution: 'institution-1' } });
  await screen.findByLabelText('available label');
  fireEvent.change(screen.getByLabelText('available label'), { target: { value: 'Ready to issue' } });
  await user.selectOptions(screen.getByLabelText('available type'), 'deployable');
  await user.click(screen.getByRole('button', { name: 'Save labels' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Asset settings saved.');
  expect(savedConfiguration.assetStatusLabels).toContainEqual(expect.objectContaining({ status: 'available', label: 'Ready to issue', category: 'deployable', color: '#64748b' }));
});

it('does not call institution setup APIs until an institution is selected', async () => {
  let requestCount = 0;
  server.use(
    http.get(apiUrl('/setup'), () => { requestCount += 1; return HttpResponse.json({ configuration: {} }); }),
    http.get(apiUrl('/dashboard/summary'), () => { requestCount += 1; return HttpResponse.json({ byCategory: {} }); }),
  );

  render(<AssetSettings />, { route: '/asset-settings', user: { institution: null } });

  expect(await screen.findByText('Select an institution to manage asset configuration.')).toBeInTheDocument();
  expect(requestCount).toBe(0);
});
