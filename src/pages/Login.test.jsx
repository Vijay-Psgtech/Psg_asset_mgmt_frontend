import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';
import Login from './Login.jsx';

const { login, getApi } = vi.hoisted(() => ({ login: vi.fn(), getApi: vi.fn() }));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ login }),
}));

vi.mock('../api/client.js', () => ({
  default: { get: getApi, post: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderLogin(path = '/login', ldapEnabled = false) {
  getApi.mockResolvedValue({ data: { enabled: ldapEnabled } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Login />
      <LocationPath />
    </MemoryRouter>
  );
}

function LocationPath() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

describe('Login page', () => {
  it.each(['admin', 'superadmin'])('sends %s users to the operations dashboard', async (role) => {
    login.mockResolvedValue({ role });
    renderLogin();

    fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'admin@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe('/'));
  });

  it.each([
    ['service_technician', '/service-dashboard'],
    ['asset_user', '/my-assets'],
  ])('sends %s users to their role dashboard', async (role, expectedPath) => {
    login.mockResolvedValue({ role });
    renderLogin();

    fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'user@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(screen.getByTestId('location').textContent).toBe(expectedPath));
  });

  it('submits credentials and renders an API authentication error', async () => {
    login.mockRejectedValue({
      response: { data: { message: 'Invalid email or password' } },
    });
    renderLogin();

    fireEvent.change(screen.getByLabelText('Work email'), { target: { value: 'bad@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith('bad@example.test', 'wrong-password');
      expect(screen.getByText('Invalid email or password')).toBeTruthy();
    });
  });

  it('offers LDAP sign-in only when the server reports it enabled', async () => {
    renderLogin('/login', true);
    expect(await screen.findByLabelText('Sign-in method')).toBeInTheDocument();
  });

  it('blocks a password reset when confirmation does not match', async () => {
    renderLogin('/login?resetToken=abcdef');
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Password123' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Different123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset Password' }));

    expect(await screen.findByText('The passwords do not match.')).toBeTruthy();
    expect(login).not.toHaveBeenCalled();
  });
});
