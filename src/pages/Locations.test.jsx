import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Locations from './Locations.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('creates a parent location and refreshes the managed location list', async () => {
  const user = userEvent.setup();
  let locations = [];
  server.use(
    http.get(apiUrl('/locations'), () => HttpResponse.json({ locations })),
    http.post(apiUrl('/locations'), async ({ request }) => {
      const location = { ...await request.json(), _id: 'location-1', parent: null };
      locations = [location];
      return HttpResponse.json({ location }, { status: 201 });
    }),
  );
  render(<Locations />, { route: '/locations' });
  await user.type(await screen.findByLabelText('Name'), 'Main Campus');
  await user.selectOptions(screen.getByLabelText('Type'), 'campus');
  await user.click(screen.getByRole('button', { name: 'Add location' }));
  expect(await screen.findByText('Main Campus')).toBeInTheDocument();
  expect(await screen.findByRole('status')).toHaveTextContent('Location created.');
});
