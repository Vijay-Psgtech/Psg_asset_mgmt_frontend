import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen, within } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Users from './Users.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('renders user roles and limits account actions by the current role', async () => {
  server.use(http.get(apiUrl('/users'), () => HttpResponse.json({
    users: [
      { _id: 'user-1', name: 'Riley Employee', email: 'riley@example.test', role: 'asset_user', active: false },
      { _id: 'user-2', name: 'Sam Technician', email: 'sam@example.test', role: 'service_technician', active: true },
    ],
  })));

  render(<Users />, { route: '/users', mockRole: 'admin' });

  expect(await screen.findByText('Riley Employee')).toBeInTheDocument();
  expect(screen.getByText('Sam Technician')).toBeInTheDocument();
  expect(screen.getByText('Asset User')).toBeInTheDocument();
  expect(screen.getByText('Service Technician')).toBeInTheDocument();
  expect(screen.getByTitle('Enable account')).toBeInTheDocument();
  expect(screen.getAllByTitle('Delete user')).toHaveLength(1);
});

it('shows password mismatch feedback before creating an account', async () => {
  const user = userEvent.setup();
  let createCalls = 0;
  server.use(
    http.get(apiUrl('/users'), () => HttpResponse.json({ users: [] })),
    http.post(apiUrl('/users'), () => {
      createCalls += 1;
      return HttpResponse.json({ user: {} }, { status: 201 });
    }),
  );

  render(<Users />, { route: '/users', mockRole: 'admin' });

  await user.click(screen.getByRole('button', { name: 'Create user' }));
  await user.type(screen.getByLabelText('Full name'), 'Alex Example');
  await user.type(screen.getByLabelText('Email / username'), 'alex@example.test');
  await user.type(screen.getByLabelText('Initial password'), 'Password!123');
  await user.type(screen.getByLabelText('Confirm password'), 'Different!123');
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create user' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('The passwords do not match.');
  expect(createCalls).toBe(0);
});

it('shows a clear error when the user directory is unavailable', async () => {
  server.use(http.get(apiUrl('/users'), () => HttpResponse.json(
    { message: 'User directory unavailable' },
    { status: 503 },
  )));

  render(<Users />, { route: '/users', mockRole: 'admin' });

  expect(await screen.findByText('User directory unavailable')).toBeInTheDocument();
});
