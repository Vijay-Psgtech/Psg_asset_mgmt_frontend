import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import OperationalModules from './OperationalModules.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('loads and saves the institution setup configuration', async () => {
  const user = userEvent.setup();
  let savedConfiguration;
  const initialConfiguration = {
    ticketCategories: ['Hardware'],
    supportGroups: ['IT'],
    slaRules: [],
    businessHours: { timezone: 'Asia/Kolkata', workingDays: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '17:00', holidays: [] },
    templates: [],
    automationRules: [],
    approvalPolicies: [],
  };

  server.use(
    http.get(apiUrl('/setup'), () => HttpResponse.json({ configuration: initialConfiguration })),
    http.patch(apiUrl('/setup'), async ({ request }) => {
      savedConfiguration = await request.json();
      return HttpResponse.json({ configuration: savedConfiguration });
    }),
  );

  render(<OperationalModules kind="setup" />, { route: '/setup' });

  const categories = await screen.findByLabelText(/Ticket categories/);
  await user.clear(categories);
  await user.type(categories, 'Hardware{Enter}Software');
  await user.click(screen.getByRole('button', { name: 'Save setup' }));

  expect(await screen.findByText('Configuration saved.')).toBeInTheDocument();
  expect(savedConfiguration.ticketCategories).toEqual(['Hardware', 'Software']);
  expect(savedConfiguration.businessHours.timezone).toBe('Asia/Kolkata');
});

it('reports malformed setup JSON without sending an invalid update', async () => {
  const user = userEvent.setup();
  let patchCalled = false;
  server.use(
    http.get(apiUrl('/setup'), () => HttpResponse.json({ configuration: {} })),
    http.patch(apiUrl('/setup'), () => {
      patchCalled = true;
      return HttpResponse.json({});
    }),
  );

  render(<OperationalModules kind="setup" />, { route: '/setup' });
  const slaRules = await screen.findByRole('textbox', { name: /SLA rules/ });
  await user.clear(slaRules);
  await user.type(slaRules, 'not-json');
  await user.click(screen.getByRole('button', { name: 'Save setup' }));

  expect(await screen.findByText('Rules, templates, automations, and policies must be valid JSON.')).toBeInTheDocument();
  expect(patchCalled).toBe(false);
});

it('creates a vendor and displays the persisted directory entry', async () => {
  const user = userEvent.setup();
  const vendors = [];
  server.use(
    http.get(apiUrl('/vendors'), () => HttpResponse.json({ data: vendors })),
    http.post(apiUrl('/vendors'), async ({ request }) => {
      const payload = await request.json();
      const vendor = { _id: 'vendor-1', ...payload };
      vendors.push(vendor);
      return HttpResponse.json(vendor, { status: 201 });
    }),
  );

  render(<OperationalModules kind="vendors" />, { route: '/vendors' });

  await user.type(await screen.findByLabelText('Vendor name'), 'Northwind Supply');
  await user.click(screen.getByRole('button', { name: 'Add vendor' }));

  expect(await screen.findByText('Northwind Supply')).toBeInTheDocument();
});
