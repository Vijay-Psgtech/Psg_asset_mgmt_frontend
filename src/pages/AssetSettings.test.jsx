import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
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

  render(<AssetSettings />, { route: '/asset-settings' });

  expect(await screen.findByLabelText('Category Laptop')).toHaveValue('Laptop');
  expect(screen.getByText('3')).toBeInTheDocument();
  await user.type(screen.getByRole('textbox', { name: 'New category' }), 'Workstation');
  await user.click(screen.getByRole('button', { name: 'Add category' }));
  await user.click(screen.getByRole('button', { name: 'Save categories' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Asset settings saved.');
  expect(savedConfiguration.assetCategories).toEqual(['Laptop', 'Workstation']);
});
