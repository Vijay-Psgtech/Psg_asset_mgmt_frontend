import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import api from '../api/client.js';
import { ModuleAccessContext } from '../layouts/AppLayout.jsx';
import ServiceWorkflows from './ServiceWorkflows.jsx';

vi.mock('../api/client.js', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  },
}));

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { role: 'admin', institution: 'institution-id' } }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('Service workflow API paths', () => {
  it.each([
    ['deployment-tracking', '/deployments', 'Deployment'],
    ['knowledge-base', '/knowledge', 'Article'],
  ])('uses the server route for %s on load and create', async (kind, apiPath, label) => {
    api.get.mockResolvedValue({ data: { data: [] } });
    api.post.mockResolvedValue({});

    render(
      <ModuleAccessContext.Provider value={new Set([kind])}>
        <ServiceWorkflows kind={kind} />
      </ModuleAccessContext.Provider>
    );

    await waitFor(() => expect(api.get).toHaveBeenCalledWith(apiPath));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: `Test ${label}` } });
    if (kind === 'knowledge-base') {
      fireEvent.change(screen.getByLabelText('Article content'), { target: { value: 'Test article body' } });
    }
    fireEvent.click(screen.getByRole('button', { name: `Create ${label}` }));

    await waitFor(() => expect(api.post).toHaveBeenCalledWith(apiPath, expect.objectContaining({ title: `Test ${label}` })));
  });
});
