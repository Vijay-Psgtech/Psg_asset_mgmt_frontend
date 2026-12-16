import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Maintenance from './Maintenance.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('shows maintenance records and applies the selected status filter', async () => {
  const user = userEvent.setup();
  const statuses = [];
  server.use(http.get(apiUrl('/maintenance'), ({ request }) => {
    statuses.push(new URL(request.url).searchParams.get('status'));
    return HttpResponse.json({
      data: [{
        _id: 'maintenance-1',
        title: 'Replace battery',
        type: 'Repair',
        status: 'Open',
        priority: 'High',
        cost: 120,
        asset: { name: 'Laptop', assetTag: 'AST-200' },
      }],
    });
  }));

  render(<Maintenance />, { route: '/maintenance' });

  expect(await screen.findByText('Replace battery')).toBeInTheDocument();
  expect(screen.getByText('AST-200')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Open' }));
  await waitFor(() => expect(statuses[statuses.length - 1]).toBe('Open'));
});
