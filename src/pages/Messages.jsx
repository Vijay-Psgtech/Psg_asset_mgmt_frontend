import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import api from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { EmptyState, ErrorBanner, Spinner } from '../components/Common.jsx';

const errorMessage = (error) => error.response?.data?.message || 'Messaging could not be loaded. Please try again.';
const userId = (user) => String(user?._id || user?.id || '');
const formatTime = (date) => {
  if (!date) return '';
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(date));
};
const formatDay = (date) => {
  if (!date) return '';
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(date));
};

function conversationName(conversation, currentUserId) {
  if (conversation.type === 'space') return conversation.name;
  const other = conversation.members?.find((member) => userId(member.user) !== currentUserId)?.user;
  return other?.name || other?.email || 'Direct message';
}

export default function Messages() {
  const { user } = useAuth();
  const currentUserId = userId(user);
  const institutionId = String(user?.institution?._id || user?.institution || '');
  const [conversations, setConversations] = useState([]);
  const [people, setPeople] = useState([]);
  const [activeId, setActiveId] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [error, setError] = useState('');
  const [composerText, setComposerText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [dialog, setDialog] = useState('');
  const [peopleSearch, setPeopleSearch] = useState('');
  const [spaceName, setSpaceName] = useState('');
  const [spaceDescription, setSpaceDescription] = useState('');
  const [selectedPeople, setSelectedPeople] = useState([]);
  const [creating, setCreating] = useState(false);
  const bottomRef = useRef(null);
  const activeConversation = conversations.find((conversation) => String(conversation._id) === activeId);

  const refreshConversations = useCallback(async () => {
    const { data } = await api.get('/messages/conversations');
    setConversations(data.conversations);
    setActiveId((current) => current || String(data.conversations[0]?._id || ''));
  }, []);

  useEffect(() => {
    if (!institutionId) {
      setConversations([]);
      setPeople([]);
      setActiveId('');
      setLoading(false);
      return undefined;
    }
    setConversations([]);
    setPeople([]);
    setActiveId('');
    setMessages([]);
    let active = true;
    const load = async () => {
      try {
        const [conversationResponse, peopleResponse] = await Promise.all([
          api.get('/messages/conversations'),
          api.get('/messages/users'),
        ]);
        if (!active) return;
        setConversations(conversationResponse.data.conversations);
        setPeople(peopleResponse.data.users);
        setActiveId((current) => current || String(conversationResponse.data.conversations[0]?._id || ''));
        setError('');
      } catch (requestError) {
        if (active) setError(errorMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const timer = window.setInterval(() => {
      api.get('/messages/conversations')
        .then(({ data }) => {
          if (!active) return;
          setConversations(data.conversations);
          setActiveId((current) => current || String(data.conversations[0]?._id || ''));
        })
        .catch((requestError) => {
          if (active) setError(errorMessage(requestError));
        });
    }, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [institutionId]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return undefined;
    }

    let active = true;
    const loadMessages = async (showLoading) => {
      if (showLoading) setMessagesLoading(true);
      try {
        const { data } = await api.get(`/messages/${activeId}/messages?limit=100`);
        if (!active) return;
        setMessages(data.messages);
        setError('');
        refreshConversations().catch((requestError) => {
          if (active) setError(errorMessage(requestError));
        });
      } catch (requestError) {
        if (active) setError(errorMessage(requestError));
      } finally {
        if (active && showLoading) setMessagesLoading(false);
      }
    };

    loadMessages(true);
    const timer = window.setInterval(() => loadMessages(false), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [activeId, refreshConversations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  const visiblePeople = useMemo(() => {
    const needle = peopleSearch.trim().toLowerCase();
    return people.filter((person) => !needle || `${person.name} ${person.email}`.toLowerCase().includes(needle));
  }, [people, peopleSearch]);

  const startDirect = async (person) => {
    setCreating(true);
    setError('');
    try {
      const { data } = await api.post('/messages/direct', { userId: userId(person) });
      await refreshConversations();
      setActiveId(String(data.conversation._id));
      setDialog('');
      setPeopleSearch('');
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setCreating(false);
    }
  };

  const createSpace = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');
    try {
      const { data } = await api.post('/messages/spaces', {
        name: spaceName,
        description: spaceDescription,
        memberIds: selectedPeople,
      });
      await refreshConversations();
      setActiveId(String(data.conversation._id));
      setDialog('');
      setSpaceName('');
      setSpaceDescription('');
      setSelectedPeople([]);
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setCreating(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    if (!activeId || (!composerText.trim() && files.length === 0)) return;
    setSending(true);
    setError('');
    const formData = new FormData();
    formData.append('text', composerText);
    if (replyTo) formData.append('replyTo', replyTo._id);
    files.forEach((file) => formData.append('files', file));
    try {
      await api.post(`/messages/${activeId}/messages`, formData);
      setComposerText('');
      setFiles([]);
      setReplyTo(null);
      const input = document.getElementById('message-attachments');
      if (input) input.value = '';
      const { data } = await api.get(`/messages/${activeId}/messages?limit=100`);
      setMessages(data.messages);
      await refreshConversations();
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setSending(false);
    }
  };

  const downloadAttachment = async (message, attachment) => {
    try {
      const response = await api.get(
        `/messages/${activeId}/messages/${message._id}/attachments/${attachment._id}`,
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(response.data);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.originalName;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (requestError) {
      setError(errorMessage(requestError));
    }
  };

  const togglePerson = (id) => {
    setSelectedPeople((selected) => selected.includes(id)
      ? selected.filter((item) => item !== id)
      : [...selected, id]);
  };

  if (loading) return <div className="flex min-h-80 items-center justify-center"><Spinner /></div>;
  if (!institutionId) return <div className="mx-auto max-w-3xl p-6"><h1 className="text-2xl font-bold text-ink">Messages</h1><p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Select an institution to use messaging.</p></div>;

  return (
    <div className="mx-auto flex h-[calc(100vh-7rem)] min-h-[34rem] max-w-7xl flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Team workspace</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">Messages</h1>
          <p className="mt-1 text-sm text-muted">Spaces and direct conversations for your institution.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-outline" onClick={() => { setDialog('direct'); setPeopleSearch(''); }}>New message</button>
          <button type="button" className="btn-primary" onClick={() => { setDialog('space'); setPeopleSearch(''); }}>＋ New space</button>
        </div>
      </header>

      {error && <ErrorBanner message={error} />}

      <div className="grid min-h-0 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:grid-cols-[18rem_minmax(0,1fr)]">
        <aside className="flex min-h-0 flex-col border-b border-slate-200 md:border-b-0 md:border-r">
          <div className="border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-semibold text-ink">Conversations</h2>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            {conversations.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-muted">Start a space or message a teammate.</p>
            ) : conversations.map((conversation) => {
              const selected = String(conversation._id) === activeId;
              return (
                <button
                  type="button"
                  key={conversation._id}
                  onClick={() => setActiveId(String(conversation._id))}
                  className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left transition ${selected ? 'bg-blue-50 text-ink' : 'text-slate-600 hover:bg-slate-50'}`}
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-accent">
                    {conversation.type === 'space' ? '#' : (conversationName(conversation, currentUserId).slice(0, 1).toUpperCase())}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{conversationName(conversation, currentUserId)}</span>
                    <span className="block text-xs text-muted">{conversation.type === 'space' ? 'Space' : 'Direct message'}{conversation.lastMessageAt ? ` · ${formatDay(conversation.lastMessageAt)}` : ''}</span>
                  </span>
                  {conversation.unreadCount > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-semibold text-white">{conversation.unreadCount}</span>}
                </button>
              );
            })}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-col">
          {activeConversation ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-ink">{conversationName(activeConversation, currentUserId)}</h2>
                  <p className="text-xs text-muted">{activeConversation.type === 'space' ? `${activeConversation.members?.length || 0} members` : activeConversation.members?.map((member) => member.user?.name).filter(Boolean).join(' · ')}</p>
                  {activeConversation.description && <p className="mt-1 truncate text-xs text-muted">{activeConversation.description}</p>}
                </div>
              </div>

              <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/60 px-4 py-5 md:px-6">
                {messagesLoading && messages.length === 0 ? <div className="flex justify-center py-10"><Spinner /></div> : null}
                {!messagesLoading && messages.length === 0 && (
                  <EmptyState title="No messages yet" subtitle="Say hello to start the conversation." />
                )}
                {messages.map((message) => {
                  const ownMessage = userId(message.sender) === currentUserId;
                  return (
                    <article key={message._id} className={`flex ${ownMessage ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm md:max-w-[75%] ${ownMessage ? 'rounded-br-sm bg-accent text-white' : 'rounded-bl-sm border border-slate-200 bg-white text-ink'}`}>
                        {!ownMessage && <p className="mb-1 text-xs font-semibold text-accent">{message.sender?.name || message.sender?.email || 'Teammate'}</p>}
                        {message.replyTo && (
                          <div className={`mb-2 border-l-2 pl-2 text-xs ${ownMessage ? 'border-blue-200 text-blue-100' : 'border-slate-300 text-muted'}`}>
                            Replying to {message.replyTo.sender?.name || 'a message'}: {message.replyTo.text || 'Attachment'}
                          </div>
                        )}
                        {message.text && <p className="whitespace-pre-wrap break-words text-sm">{message.text}</p>}
                        {message.attachments?.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {message.attachments.map((attachment) => (
                              <button
                                type="button"
                                key={attachment._id}
                                onClick={() => downloadAttachment(message, attachment)}
                                className={`block max-w-full truncate text-left text-xs underline ${ownMessage ? 'text-blue-100' : 'text-accent'}`}
                              >
                                ↓ {attachment.originalName} · {(attachment.size / 1024).toFixed(0)} KB
                              </button>
                            ))}
                          </div>
                        )}
                        <div className={`mt-2 flex items-center justify-end gap-3 text-[10px] ${ownMessage ? 'text-blue-100' : 'text-muted'}`}>
                          <button type="button" onClick={() => setReplyTo(message)} className="hover:underline">Reply</button>
                          <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                        </div>
                      </div>
                    </article>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-3 md:p-4">
                {replyTo && (
                  <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-muted">
                    <span className="truncate">Replying to {replyTo.sender?.name || 'message'}: {replyTo.text || 'Attachment'}</span>
                    <button type="button" className="ml-3 font-semibold" onClick={() => setReplyTo(null)}>Cancel</button>
                  </div>
                )}
                {files.length > 0 && <p className="mb-2 truncate text-xs text-muted">{files.map((file) => file.name).join(', ')}</p>}
                <div className="flex items-end gap-2">
                  <label className="btn-outline cursor-pointer px-3 py-2" title="Attach files">
                    ＋
                    <input
                      id="message-attachments"
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,.doc,.docx,.xls,.xlsx"
                      className="sr-only"
                      onChange={(event) => setFiles(Array.from(event.target.files || []).slice(0, 5))}
                    />
                  </label>
                  <textarea
                    value={composerText}
                    onChange={(event) => setComposerText(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                      }
                    }}
                    rows={2}
                    maxLength={4000}
                    placeholder="Write a message…"
                    className="input min-h-11 flex-1 resize-y"
                  />
                  <button type="submit" className="btn-primary" disabled={sending || (!composerText.trim() && files.length === 0)}>
                    {sending ? 'Sending…' : 'Send'}
                  </button>
                </div>
                <p className="mt-1 text-right text-[10px] text-muted">Up to 5 files, 10 MB each · Enter to send, Shift+Enter for a new line</p>
              </form>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center p-8">
              <EmptyState title="Your team messages" subtitle="Choose a conversation or create a new space to get started." />
            </div>
          )}
        </section>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(''); }}>
          <section className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl bg-white shadow-xl" role="dialog" aria-modal="true" aria-labelledby="message-dialog-title">
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 id="message-dialog-title" className="font-semibold text-ink">{dialog === 'space' ? 'Create a space' : 'New direct message'}</h2>
              <button type="button" className="text-xl text-muted" onClick={() => setDialog('')} aria-label="Close">×</button>
            </header>
            {dialog === 'space' && (
              <form onSubmit={createSpace} className="flex min-h-0 flex-col">
                <div className="space-y-3 overflow-y-auto p-5">
                  <label className="label" htmlFor="space-name">Space name</label>
                  <input id="space-name" className="input" value={spaceName} onChange={(event) => setSpaceName(event.target.value)} maxLength={100} required />
                  <label className="label" htmlFor="space-description">Description (optional)</label>
                  <input id="space-description" className="input" value={spaceDescription} onChange={(event) => setSpaceDescription(event.target.value)} maxLength={500} />
                  <label className="label" htmlFor="space-member-search">Add teammates</label>
                  <input id="space-member-search" className="input" value={peopleSearch} onChange={(event) => setPeopleSearch(event.target.value)} placeholder="Search by name or email" />
                  <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                    {visiblePeople.map((person) => {
                      const id = userId(person);
                      return (
                        <label key={id} className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                          <input type="checkbox" checked={selectedPeople.includes(id)} onChange={() => togglePerson(id)} />
                          <span className="min-w-0"><span className="block truncate text-sm text-ink">{person.name}</span><span className="block truncate text-xs text-muted">{person.email}</span></span>
                        </label>
                      );
                    })}
                    {visiblePeople.length === 0 && <p className="p-4 text-center text-sm text-muted">No teammates found.</p>}
                  </div>
                </div>
                <footer className="flex justify-end gap-2 border-t border-slate-200 p-4">
                  <button type="button" className="btn-outline" onClick={() => setDialog('')}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={creating || !spaceName.trim()}>{creating ? 'Creating…' : 'Create space'}</button>
                </footer>
              </form>
            )}
            {dialog === 'direct' && (
              <div className="flex min-h-0 flex-col">
                <div className="p-4"><input className="input" autoFocus value={peopleSearch} onChange={(event) => setPeopleSearch(event.target.value)} placeholder="Find a teammate" /></div>
                <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto px-4 pb-4">
                  {visiblePeople.map((person) => (
                    <button type="button" key={userId(person)} onClick={() => startDirect(person)} disabled={creating} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left hover:bg-slate-50 disabled:opacity-50">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-blue-50 font-semibold text-accent">{person.name?.slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{person.name}</span><span className="block truncate text-xs text-muted">{person.email}</span></span>
                    </button>
                  ))}
                  {visiblePeople.length === 0 && <p className="p-6 text-center text-sm text-muted">No teammates found.</p>}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
