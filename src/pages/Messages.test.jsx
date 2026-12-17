import { http, HttpResponse } from 'msw';
import { expect, it } from 'vitest';
import userEvent from '@testing-library/user-event';
import { render, screen } from '../test-utils.jsx';
import { server } from '../test/server.js';
import Messages from './Messages.jsx';

const apiUrl = (path) => `${window.location.origin}/api${path}`;

it('loads a space, displays messages, and posts a new message', async () => {
  const sentMessages = [];
  const conversation = {
    _id: 'space-1',
    type: 'space',
    name: 'Asset support',
    description: 'Talk through asset issues',
    members: [
      { user: { _id: 'user-1', name: 'Current User' } },
      { user: { _id: 'user-2', name: 'Teammate' } },
    ],
    unreadCount: 0,
  };
  server.use(
    http.get(apiUrl('/messages/conversations'), () => HttpResponse.json({ conversations: [conversation] })),
    http.get(apiUrl('/messages/users'), () => HttpResponse.json({ users: [] })),
    http.get(apiUrl('/messages/space-1/messages'), () => HttpResponse.json({
      messages: [
        {
          _id: 'message-1',
          text: 'Welcome to the space',
          sender: { _id: 'user-2', name: 'Teammate' },
          createdAt: '2026-01-01T10:00:00.000Z',
          attachments: [],
        },
        ...sentMessages,
      ],
    })),
    http.post(apiUrl('/messages/space-1/messages'), async ({ request }) => {
      const formData = await request.formData();
      sentMessages.push({
        _id: 'message-2',
        text: formData.get('text'),
        sender: { _id: 'user-1', name: 'Current User' },
        createdAt: '2026-01-01T10:01:00.000Z',
        attachments: [],
      });
      return HttpResponse.json({ message: sentMessages[0] }, { status: 201 });
    }),
  );

  const user = userEvent.setup();
  render(<Messages />, { route: '/messages', user: { id: 'user-1', name: 'Current User', institution: 'institution-1' } });

  expect(await screen.findByRole('heading', { name: 'Asset support' })).toBeInTheDocument();
  expect(await screen.findByText('Welcome to the space')).toBeInTheDocument();
  await user.type(screen.getByPlaceholderText('Write a message…'), 'Hello team');
  await user.click(screen.getByRole('button', { name: 'Send' }));

  expect(await screen.findByText('Hello team')).toBeInTheDocument();
});

it('waits for an institution selection before requesting conversations or people', async () => {
  let requestCount = 0;
  server.use(
    http.get(apiUrl('/messages/conversations'), () => { requestCount += 1; return HttpResponse.json({ conversations: [] }); }),
    http.get(apiUrl('/messages/users'), () => { requestCount += 1; return HttpResponse.json({ users: [] }); }),
  );

  render(<Messages />, { route: '/messages', user: { id: 'superadmin-1', name: 'Superadmin', role: 'superadmin', institution: null } });

  expect(await screen.findByText('Select an institution to use messaging.')).toBeInTheDocument();
  expect(requestCount).toBe(0);
});
