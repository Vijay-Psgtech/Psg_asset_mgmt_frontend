import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { useAuth } from './context/AuthContext.jsx';
import { render } from './test-utils.jsx';

function AuthDetails() {
  const { user } = useAuth();
  return <p>{user ? `${user.role}: ${user.name}` : 'Signed out'}</p>;
}

describe('shared test render', () => {
  it('provides a router, query client, and configurable authenticated user', () => {
    render(<AuthDetails />, { mockRole: 'asset_user', route: '/assets' });

    expect(screen.getByText('asset_user: Test User')).toBeInTheDocument();
  });

  it('supports rendering without an authenticated user', () => {
    render(<AuthDetails />, { user: null });

    expect(screen.getByText('Signed out')).toBeInTheDocument();
  });
});
