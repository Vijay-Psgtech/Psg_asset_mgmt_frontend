import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Assignments from './Assignments.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('renders assignment records and requests the selected tab and search', async () => {
  const user = userEvent.setup();
  const requests = [];
  server.use(http.get(apiUrl('/assignments'), ({ request }) => {
    const url = new URL(request.url);
    requests.push(url);
    return HttpResponse.json({
      data: [{
        _id: 'assignment-1',
        asset: { name: 'ThinkPad', assetTag: 'AST-001' },
        assignedTo: { name: 'Jordan Lee', department: 'Engineering' },
        status: 'assigned',
        checkoutDate: '2025-01-10T00:00:00.000Z',
        dueDate: '2025-02-10T00:00:00.000Z',
      }],
    });
  }));

  render(<Assignments />, { route: '/assignments' });

  expect(await screen.findByText('AST-001')).toBeInTheDocument();
  expect(screen.getByText('Jordan Lee')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Overdue' }));
  await user.type(screen.getByPlaceholderText(/Search by name/), 'Jordan');

  await waitFor(() => {
    const latestRequest = requests[requests.length - 1];
    expect(latestRequest.searchParams.get('status')).toBe('overdue');
    expect(latestRequest.searchParams.get('search')).toBe('Jordan');
  });
});

it('opens assignment details on row click without intercepting the check-in action', async () => {
  const user = userEvent.setup();
  server.use(http.get(apiUrl('/assignments'), () => HttpResponse.json({
    data: [{
      _id: 'assignment-details',
      asset: { name: 'ThinkPad', assetTag: 'AST-001' },
      assignedTo: { name: 'Jordan Lee', department: 'Engineering' },
      status: 'assigned',
      checkoutDate: '2025-01-10T00:00:00.000Z',
      dueDate: '2025-02-10T00:00:00.000Z',
      notes: 'Return with charger',
    }],
  })));

  render(<Assignments />, { route: '/assignments' });
  await user.click(await screen.findByRole('row', { name: 'View details for ThinkPad' }));

  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByText('Asset / Name')).toBeInTheDocument();
  expect(screen.getByText('Return with charger')).toBeInTheDocument();
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Check In' }));
  expect(screen.queryByRole('heading', { name: 'Assignment details' })).not.toBeInTheDocument();
});

it('checks an assignment in directly from the row action', async () => {
  const user = userEvent.setup();
  let checkedInPath = '';
  server.use(
    http.get(apiUrl('/assignments'), () => HttpResponse.json({ data: [{
      _id: 'assignment-one-click',
      asset: { name: 'ThinkPad', assetTag: 'AST-001' },
      assignedTo: { name: 'Jordan Lee' },
      status: 'assigned',
    }] })),
    http.patch(apiUrl('/assignments/:id/checkin'), ({ request, params }) => {
      checkedInPath = new URL(request.url).pathname;
      return HttpResponse.json({ _id: params.id, status: 'returned' });
    }),
  );

  render(<Assignments />, { route: '/assignments' });
  await user.click(await screen.findByRole('button', { name: 'Check In' }));

  await waitFor(() => expect(checkedInPath).toBe('/api/assignments/assignment-one-click/checkin'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('shows empty and failed assignment states', async () => {
  let shouldFail = false;
  server.use(http.get(apiUrl('/assignments'), () => {
    if (shouldFail) {
      return HttpResponse.json({ message: 'Assignment service unavailable' }, { status: 503 });
    }
    return HttpResponse.json({ data: [] });
  }));

  const { unmount } = render(<Assignments />, { route: '/assignments' });
  expect(await screen.findByText(/No assignments here/)).toBeInTheDocument();

  unmount();
  shouldFail = true;
  render(<Assignments />, { route: '/assignments' });
  expect(await screen.findByText('Assignment service unavailable')).toBeInTheDocument();
});

it('selects multiple available assets and submits a bulk checkout', async () => {
  const user = userEvent.setup();
  let submitted;
  server.use(
    http.get(apiUrl('/assignments'), () => HttpResponse.json({ data: [] })),
    http.get(apiUrl('/assets'), () => HttpResponse.json({
      items: [
        { _id: 'asset-1', assetTag: 'AST-001', name: 'Laptop One' },
        { _id: 'asset-2', assetTag: 'AST-002', name: 'Laptop Two' },
      ],
    })),
    http.post(apiUrl('/assignments/bulk-checkout'), async ({ request }) => {
      submitted = await request.json();
      return HttpResponse.json({ assignments: [] }, { status: 201 });
    }),
  );

  render(<Assignments />, { route: '/assignments?mode=bulk' });

  await user.click(await screen.findByRole('checkbox', { name: /AST-001/ }));
  await user.click(screen.getByRole('checkbox', { name: /AST-002/ }));
  await user.type(screen.getByLabelText('Assigned to'), 'Taylor Smith');
  await user.click(screen.getByRole('button', { name: 'Check out 2 assets' }));

  await waitFor(() => {
    expect(submitted.assetIds).toEqual(['asset-1', 'asset-2']);
    expect(submitted.assignedTo.name).toBe('Taylor Smith');
  });
  expect(await screen.findByRole('button', { name: 'Bulk checkout' })).toBeInTheDocument();
});
