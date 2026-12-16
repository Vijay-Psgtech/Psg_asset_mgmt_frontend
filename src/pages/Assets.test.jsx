import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Assets from './Assets.jsx';
import userEvent from '@testing-library/user-event';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('renders inventory returned by the API and requests selected filters', async () => {
  const user = userEvent.setup();
  const requestedUrls = [];
  server.use(
    http.get(apiUrl('/assets/configuration'), () => HttpResponse.json({
      configuration: { assetCategories: ['Laptop'], assetStatusLabels: [{ status: 'available', label: 'Ready to deploy' }] },
    })),
    http.get(apiUrl('/assets'), ({ request }) => {
      const url = new URL(request.url);
      requestedUrls.push(url);
      return HttpResponse.json({
        items: [{
          _id: 'asset-1',
          assetTag: 'AST-001',
          name: 'ThinkPad',
          category: 'Laptop',
          status: 'available',
          location: 'HQ',
        }],
        pagination: { page: 1, pages: 1, total: 1 },
      });
    }),
  );

  render(<Assets />, { route: '/assets' });

  expect(await screen.findByText('AST-001')).toBeInTheDocument();
  expect(screen.getByText('ThinkPad')).toBeInTheDocument();
  expect(screen.getByText('Ready to deploy', { selector: 'span.status-chip' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Ready to deploy' })).toBeInTheDocument();

  await user.selectOptions(screen.getAllByRole('combobox')[0], 'Laptop');
  await user.selectOptions(screen.getAllByRole('combobox')[1], 'available');
  await user.type(screen.getByPlaceholderText(/Search tag, name, serial/), 'ThinkPad');

  await waitFor(() => {
    const latestUrl = requestedUrls[requestedUrls.length - 1];
    expect(latestUrl.searchParams.get('category')).toBe('Laptop');
    expect(latestUrl.searchParams.get('status')).toBe('available');
    expect(latestUrl.searchParams.get('search')).toBe('ThinkPad');
  });
});

it('shows empty and failed inventory states clearly', async () => {
  let shouldFail = false;
  server.use(http.get(apiUrl('/assets'), () => {
    if (shouldFail) {
      return HttpResponse.json({ message: 'Inventory service unavailable' }, { status: 503 });
    }
    return HttpResponse.json({ items: [], pagination: { page: 1, pages: 1, total: 0 } });
  }));

  const { unmount } = render(<Assets />, { route: '/assets' });
  expect(await screen.findByText('No assets found')).toBeInTheDocument();

  unmount();
  shouldFail = true;
  render(<Assets />, { route: '/assets' });
  expect(await screen.findByText('Inventory service unavailable')).toBeInTheDocument();
});
