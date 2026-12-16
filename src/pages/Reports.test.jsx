import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Reports from './Reports.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('shows only enabled report modules and their exact totals', async () => {
  server.use(
    http.get(apiUrl('/reports/overview'), () => HttpResponse.json({
      totals: { assets: 3, licenses: 2, slaBreached: 1 },
    })),
    http.get(apiUrl('/modules'), () => HttpResponse.json({
      modules: [
        { key: 'assets', enabled: true },
        { key: 'inventory', enabled: true },
        { key: 'tickets', enabled: false },
      ],
    })),
  );

  render(<Reports />, { route: '/reports' });

  expect(await screen.findByText('3')).toBeInTheDocument();
  expect(screen.getByText('2')).toBeInTheDocument();
  expect(screen.getByText('1')).toBeInTheDocument();
  expect(screen.queryByText('tickets')).not.toBeInTheDocument();
});

it('surfaces report download errors to the user', async () => {
  const user = userEvent.setup();
  server.use(
    http.get(apiUrl('/reports/overview'), () => HttpResponse.json({ totals: { assets: 1 } })),
    http.get(apiUrl('/modules'), () => HttpResponse.json({
      modules: [{ key: 'assets', enabled: true }],
    })),
    http.get(apiUrl('/reports/download'), () => HttpResponse.json(
      { message: 'Report export unavailable' },
      { status: 503 },
    )),
  );

  render(<Reports />, { route: '/reports' });
  await user.click((await screen.findAllByRole('button', { name: 'Download CSV' }))[0]);

  expect(await screen.findByText('Report export unavailable')).toBeInTheDocument();
});
