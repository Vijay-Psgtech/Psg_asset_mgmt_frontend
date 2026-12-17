import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Dashboard from './Dashboard.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('shows dashboard metrics, activity, and warranty reminders from the API', async () => {
  server.use(
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json({
      totalAssets: 12,
      activeAssignments: 4,
      overdueAssignments: 1,
      maintenanceDue: 2,
      ticketDashboardEnabled: true,
      openTickets: 6,
      ticketsByStatus: { open: 2, in_progress: 3, waiting: 1, resolved: 4, closed: 0 },
      totals: { people: 7, licenses: 3, accessories: 2, consumables: 4, components: 5 },
      byStatus: { available: 8, assigned: 4 },
      byCategory: { Laptop: 8, Monitor: 4 },
    })),
    http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({
      data: [{
        _id: 'activity-1',
        action: 'asset_created',
        performedBy: { name: 'Admin User' },
        entityLabel: 'AST-012',
        createdAt: '2025-04-01T00:00:00.000Z',
      }],
    })),
    http.get(apiUrl('/requirements/summary'), () => HttpResponse.json({
      totalGroups: 10,
      coreCount: 6,
      advancedCount: 4,
    })),
    http.get(apiUrl('/assets/warranty-reminders'), () => HttpResponse.json({
      data: [{ _id: 'asset-1', name: 'Warranty Laptop', assetTag: 'AST-001', category: 'Laptop', warrantyExpiry: '2025-05-01T00:00:00.000Z' }],
    })),
    http.get(apiUrl('/assets/configuration'), () => HttpResponse.json({
      configuration: { assetStatusLabels: [{ status: 'available', label: 'Ready to deploy' }] },
    })),
  );

  render(<Dashboard />, { route: '/', user: { name: 'Admin User' } });

  expect(await screen.findByText('12')).toBeInTheDocument();
  expect(screen.getByText('Open tickets').closest('a')).toHaveAttribute('href', '/tickets');
  expect(screen.getByRole('heading', { name: 'Ticket Kanban' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Open tickets: 2' })).toBeInTheDocument();
  expect(screen.getByText('Admin User')).toBeInTheDocument();
  expect(screen.getByText('AST-012')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Accessories/ })).toHaveAttribute('href', '/accessories');
  expect(screen.getByRole('link', { name: /Consumables/ })).toHaveAttribute('href', '/consumables');
  expect(screen.getByRole('link', { name: /Components/ })).toHaveAttribute('href', '/components');
  expect(screen.getByText('Warranty Laptop')).toBeInTheDocument();
  expect(await screen.findByText('Ready to deploy')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Active assignments/ })).toHaveAttribute('href', '/assignments');
});

it('hides ticket dashboard widgets when the institution disables tickets', async () => {
  server.use(
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json({
      totalAssets: 5,
      ticketDashboardEnabled: false,
      openTickets: 0,
      ticketsByStatus: {},
    })),
    http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({ data: [] })),
    http.get(apiUrl('/requirements/summary'), () => HttpResponse.json({ totalGroups: 0, coreCount: 0, advancedCount: 0 })),
    http.get(apiUrl('/assets/warranty-reminders'), () => HttpResponse.json({ data: [] })),
    http.get(apiUrl('/assets/configuration'), () => HttpResponse.json({ configuration: {} })),
  );

  render(<Dashboard />, { route: '/' });

  expect(await screen.findByText('5')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Ticket Kanban' })).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Open tickets/ })).not.toBeInTheDocument();
});

it('does not request admin-only warranty reminders for employees', async () => {
  let warrantyRequests = 0;
  server.use(
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json({ totalAssets: 1, byStatus: {}, byCategory: {} })),
    http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({ data: [] })),
    http.get(apiUrl('/requirements/summary'), () => HttpResponse.json({ totalGroups: 0, coreCount: 0, advancedCount: 0 })),
    http.get(apiUrl('/assets/warranty-reminders'), () => { warrantyRequests += 1; return HttpResponse.json({ data: [] }); }),
    http.get(apiUrl('/assets/configuration'), () => HttpResponse.json({ configuration: {} })),
  );

  render(<Dashboard />, { route: '/', user: { role: 'employee', institution: 'institution-1' } });

  expect(await screen.findByText('1')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Warranty reminders' })).not.toBeInTheDocument();
  expect(warrantyRequests).toBe(0);
});

it('reports partial dashboard failures without hiding available metrics', async () => {
  server.use(
    http.get(apiUrl('/dashboard/summary'), () => HttpResponse.json({ totalAssets: 0, byStatus: {}, byCategory: {} })),
    http.get(apiUrl('/dashboard/activity'), () => HttpResponse.json({ data: [] })),
    http.get(apiUrl('/requirements/summary'), () => HttpResponse.json({ totalGroups: 0, coreCount: 0, advancedCount: 0 })),
    http.get(apiUrl('/assets/warranty-reminders'), () => HttpResponse.json({ message: 'Warranty service unavailable' }, { status: 503 })),
  );

  render(<Dashboard />, { route: '/' });

  expect(await screen.findByText(/Warranty reminders \(503\): Warranty service unavailable/)).toBeInTheDocument();
  expect(screen.getByText('No recent activity recorded.')).toBeInTheDocument();
});
