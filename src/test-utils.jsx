import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as testingLibraryRender } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from './context/AuthContext.jsx';
import { RecordDetailsProvider } from './context/RecordDetailsContext.jsx';

const defaultUser = {
  id: 'test-user',
  name: 'Test User',
  email: 'test@example.test',
  role: 'admin',
  active: true,
  institution: null,
  institutions: [],
  menuAccess: [],
};

export function render(
  ui,
  {
    mockRole = 'admin',
    user: userOverride,
    route = '/',
    queryClient,
    ...renderOptions
  } = {}
) {
  const client =
    queryClient ||
    new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
  const user = userOverride === null
    ? null
    : { ...defaultUser, role: mockRole, ...userOverride };
  const authValue = {
    user,
    institutions: user?.institutions || [],
    loading: false,
    bootstrapError: '',
    clearBootstrapError: () => {},
    login: async () => user,
    logout: async () => {},
    switchInstitution: async () => user,
    updateUser: () => {},
  };

  return testingLibraryRender(
    <MemoryRouter initialEntries={[route]}>
      <QueryClientProvider client={client}>
        <AuthContext.Provider value={authValue}>
          <RecordDetailsProvider>{ui}</RecordDetailsProvider>
        </AuthContext.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
    renderOptions
  );
}

export * from '@testing-library/react';
