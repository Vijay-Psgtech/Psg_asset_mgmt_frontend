import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, waitFor } from '../test-utils.jsx';
import { server } from '../test/server.js';
import AuditLog from './AuditLog.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('renders activity and requests pagination and action filters', async () => {
  const user = userEvent.setup();
  const requests = [];
  server.use(http.get(apiUrl('/audit-logs'), ({ request }) => {
    const url = new URL(request.url);
    requests.push(url);
    return HttpResponse.json({
      items: [{
        _id: 'audit-1',
        action: 'asset_update',
        entityType: 'Asset',
        entityLabel: 'AST-001 ThinkPad',
        performedBy: { name: 'Admin User' },
        createdAt: '2025-03-01T12:00:00.000Z',
      }],
      pagination: { page: Number(url.searchParams.get('page') || 1), pages: 2 },
    });
  }));

  render(<AuditLog />, { route: '/audit-log' });

  expect(await screen.findByText(/AST-001 ThinkPad/)).toBeInTheDocument();
  expect(screen.getByText('Admin User')).toBeInTheDocument();
  await user.selectOptions(screen.getByRole('combobox'), 'delete');
  await waitFor(() => expect(requests[requests.length - 1].searchParams.get('action')).toBe('delete'));

  await user.click(screen.getByRole('button', { name: /Next/ }));
  await waitFor(() => expect(requests[requests.length - 1].searchParams.get('page')).toBe('2'));
});

it('shows empty and failed audit states', async () => {
  let shouldFail = false;
  server.use(http.get(apiUrl('/audit-logs'), () => {
    if (shouldFail) {
      return HttpResponse.json({ message: 'Audit access denied' }, { status: 403 });
    }
    return HttpResponse.json({ items: [], pagination: { page: 1, pages: 1 } });
  }));

  const { unmount } = render(<AuditLog />, { route: '/audit-log' });
  expect(await screen.findByText('No activity yet')).toBeInTheDocument();

  unmount();
  shouldFail = true;
  render(<AuditLog />, { route: '/audit-log' });
  expect(await screen.findByText('Audit access denied')).toBeInTheDocument();
});
