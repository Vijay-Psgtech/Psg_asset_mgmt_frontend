import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Licenses from './Licenses.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('renders the license portfolio and reloads by selected expiry filter', async () => {
  const user = userEvent.setup();
  const statuses = [];
  server.use(http.get(apiUrl('/licenses'), ({ request }) => {
    statuses.push(new URL(request.url).searchParams.get('status'));
    return HttpResponse.json({
      data: [{
        _id: 'license-1',
        name: 'Design Suite',
        vendor: 'Example Vendor',
        seats: 5,
        seatsUsed: 2,
        expirationDate: null,
        status: 'Active',
      }],
    });
  }));

  render(<Licenses />, { route: '/licenses' });

  expect(await screen.findByText('Design Suite')).toBeInTheDocument();
  expect(screen.getByText('Example Vendor')).toBeInTheDocument();
  expect(screen.getByText('2/5 used')).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Expiring Soon' }));
  await waitFor(() => expect(statuses[statuses.length - 1]).toBe('Expiring Soon'));
});
