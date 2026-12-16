import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import UserDashboard from './UserDashboard.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('shows only the current employee dashboard data and its empty asset state', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(apiUrl('/assignments/my-dashboard'), () => HttpResponse.json({
      user: {
        _id: 'employee-1',
        name: 'Current Employee',
        email: 'current@example.test',
        role: 'employee',
        createdAt: '2025-01-01T00:00:00.000Z',
      },
      assets: [],
      licenses: [],
      accessories: [],
      consumables: [],
      requestable: [],
      requested: [],
      summary: { assets: 0, licenses: 0, accessories: 0, consumables: 0 },
    })),
    http.get(apiUrl('/eulas'), () => HttpResponse.json({ data: [] })),
  );

  render(
    <UserDashboard />,
    { mockRole: 'employee', user: { name: 'Current Employee', email: 'current@example.test' }, route: '/my-assets' },
  );

  expect(await screen.findByRole('heading', { name: 'Current Employee' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /^Assets/ }));
  expect(await screen.findByText('No assigned assets found')).toBeInTheDocument();
  expect(screen.queryByText('Another Employee Asset')).not.toBeInTheDocument();
});
