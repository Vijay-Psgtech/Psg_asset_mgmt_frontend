import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import AdminSettings from './AdminSettings.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('loads and saves institutional branding and asset tag settings', async () => {
  const user = userEvent.setup();
  let saved;
  server.use(
    http.get(apiUrl('/setup'), () => HttpResponse.json({ configuration: { assetTag: { prefix: 'IT-', digits: 5, nextNumber: 10 } } })),
    http.patch(apiUrl('/setup'), async ({ request }) => {
      saved = await request.json();
      return HttpResponse.json({ configuration: saved });
    }),
  );

  render(<AdminSettings />, { route: '/admin-settings' });
  await user.clear(await screen.findByLabelText('Organization name'));
  await user.type(screen.getByLabelText('Organization name'), 'Example Campus');
  await user.clear(screen.getByLabelText('Prefix'));
  await user.type(screen.getByLabelText('Prefix'), 'EX-');
  await user.selectOptions(screen.getByLabelText('Default dashboard for non-admin roles'), 'personal');
  await user.click(screen.getByRole('button', { name: 'Save settings' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Settings saved for this institution.');
  expect(saved.branding.organizationName).toBe('Example Campus');
  expect(saved.assetTag).toEqual({ prefix: 'EX-', digits: 5, nextNumber: 10 });
  expect(saved.generalSettings.defaultDashboard).toBe('personal');
});
