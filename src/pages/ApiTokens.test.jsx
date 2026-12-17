import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ApiTokens from './ApiTokens.jsx';

const { get, post, authState } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  authState: { user: { role: 'asset_user', institution: 'institution-1' } },
}));

vi.mock('../api/client.js', () => ({ default: { get, post } }));
vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => authState,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  authState.user = { role: 'asset_user', institution: 'institution-1' };
});

describe('API token management', () => {
  it('creates a personal token with only the user assignment scope and displays it once', async () => {
    get.mockResolvedValue({ data: { tokens: [] } });
    post.mockResolvedValue({ data: { token: { token: 'am_pat_onetime' } } });
    render(<ApiTokens />);

    expect(await screen.findByText('No API tokens')).toBeInTheDocument();
    expect(screen.queryByLabelText('Read assets')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Read my assignments')).toBeChecked();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Personal export' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create token' }));

    await waitFor(() => expect(post).toHaveBeenCalledWith('/api-tokens', {
      name: 'Personal export',
      scopes: ['assignments:read'],
      expiresInDays: 90,
    }));
    expect(await screen.findByText('Copy this token now. It cannot be shown again.')).toBeInTheDocument();
    expect(screen.getByText('am_pat_onetime')).toBeInTheDocument();
  });

  it('does not request or create tokens until an institution is selected', async () => {
    authState.user = { role: 'superadmin', institution: null };
    render(<ApiTokens />);

    expect(await screen.findByText('Select an institution before managing API tokens.')).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Create token' })).toBeDisabled();
  });
});
