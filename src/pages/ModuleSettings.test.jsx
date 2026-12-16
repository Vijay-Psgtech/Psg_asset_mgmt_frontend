import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../api/client.js';
import ModuleSettings from './ModuleSettings.jsx';

vi.mock('../api/client.js', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Module settings', () => {
  it('loads the installed module catalog and persists institution enablement changes', async () => {
    api.get.mockResolvedValue({
      data: { modules: [{ key: 'reports', label: 'Reports', route: '/reports', enabled: true }] },
    });
    api.patch.mockResolvedValue({});
    render(<ModuleSettings />);

    const reportsToggle = await screen.findByRole('checkbox', { name: 'Enable Reports' });
    expect(reportsToggle.checked).toBe(true);

    fireEvent.click(reportsToggle);

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith('/modules', { key: 'reports', enabled: false });
    });
    expect(reportsToggle.checked).toBe(false);
  });
});
