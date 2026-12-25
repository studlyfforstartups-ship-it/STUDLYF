import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Paperclip, Send, UserPlus, X } from 'lucide-react';
import { api } from '../../services/api';
import { Avatar, EmptyNote, ErrorNote, LoadingNote, PanelHeader, formatDateTime, usePolling } from './WorkspaceBits';

export default function MessagingPanel({ user }) {
  const [conversations, setConversations] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [draft, setDraft] = useState('');
  const [attachmentId, setAttachmentId] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [candidateRole, setCandidateRole] = useState('');
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [mobileThread, setMobileThread] = useState(false);

  const loadConversations = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.getConversations();
      setConversations(res?.conversations || []);
      setUnreadCount(res?.unreadCount || 0);
      setError('');
    } catch (err) {
      if (!silent) setError(err.message || 'Could not load conversations.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (id, { silent = false, markRead = false } = {}) => {
    if (!id) return;
    if (!silent) setLoadingThread(true);
    try {
      const res = await api.getConversationMessages(id);
      setMessages(res?.messages || []);
      setActiveConversation(res?.conversation || null);
      if (markRead) {
        await api.markConversationRead(id);
        await loadConversations(true);
      }
    } catch (err) {
      setError(err.message || 'Could not load messages.');
    } finally {
      if (!silent) setLoadingThread(false);
    }
  }, [loadConversations]);

  useEffect(() => { loadConversations(); }, [loadConversations]);
  useEffect(() => {
    if (activeId) loadThread(activeId, { markRead: true });
  }, [activeId, loadThread]);

  usePolling(() => {
    loadConversations(true);
    if (activeId) loadThread(activeId, { silent: true });
  }, 7000);

  const loadCandidates = useCallback(async () => {
    setLoadingCandidates(true);
    try {
      const list = [];
      const role = user?.role;
      if (role === 'founder') {
        const opp = await api.getOpportunities();
        for (const inv of opp?.investors || []) {
          if (inv.id) list.push({ id: inv.id, name: inv.organization || inv.name, sub: inv.name, role: 'investor' });
        }
        for (const m of opp?.mentors || []) {
          if (m.user_id) list.push({ id: m.user_id, name: m.name, sub: m.expertise, role: 'mentor' });
        }
        for (const e of opp?.experts || []) {
          if (e.user_id) list.push({ id: e.user_id, name: e.name, sub: e.expertise, role: 'expert' });
        }
      } else {
        const res = await api.getStartups({ limit: 100 });
        for (const s of res?.startups || []) {
          if (s.ownerUserId) list.push({ id: s.ownerUserId, name: s.founders || s.name, sub: s.name, role: 'founder' });
        }
      }
      const seen = new Set();
      setCandidates(list.filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true))));
    } catch (err) {
      setError(err.message || 'Could not load members.');
    } finally {
      setLoadingCandidates(false);
    }
  }, [user?.role]);

  useEffect(() => { if (showNew) loadCandidates(); }, [showNew, loadCandidates]);

  const filteredCandidates = useMemo(() => (
    candidateRole ? candidates.filter((c) => c.role === candidateRole) : candidates
  ), [candidates, candidateRole]);

  const startConversation = async (target) => {
    setSending(true);
    try {
      const res = await api.startConversation({ targetUserId: target.id });
      await loadConversations(true);
      setActiveId(res.conversation.id);
      setShowNew(false);
      setMobileThread(true);
    } catch (err) {
      setError(err.message || 'Could not start conversation.');
    } finally {
      setSending(false);
    }
  };

  const handleAttach = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await api.uploadDocument(file, 'chat_attachment');
      setAttachmentId(res.id);
      setAttachmentName(res.original_name || file.name);
      setError('');
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      e.target.value = '';
    }
  };

  const send = async (e) => {
    e?.preventDefault();
    if (!activeId || (!draft.trim() && !attachmentId) || sending) return;
    setSending(true);
    try {
      await api.sendMessage(activeId, { body: draft.trim(), attachmentDocId: attachmentId });
      setDraft('');
      setAttachmentId('');
      setAttachmentName('');
      await loadThread(activeId, { silent: true });
      await loadConversations(true);
    } catch (err) {
      setError(err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="sw-root min-w-0">
      <PanelHeader
        eyebrow="Direct Communication"
        title="Messages"
        description="Persisted one-to-one conversations with founders, investors, mentors, and experts."
        actions={
          <button type="button" className="sw-btn sw-btn-sm sw-btn-accent" onClick={() => setShowNew(true)}>
            <UserPlus size={14} /> New conversation
          </button>
        }
      />
      <ErrorNote message={error} onRetry={() => { loadConversations(); if (activeId) loadThread(activeId); }} />

      <div className="sw-card grid min-w-0 overflow-hidden" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
        <div className="md:hidden">
          {mobileThread && activeId ? (
            <div className="p-2">
              <button type="button" className="sw-btn sw-btn-sm mb-2" onClick={() => setMobileThread(false)}>← All conversations</button>
              {renderThread()}
            </div>
          ) : renderList()}
        </div>
        <div className="hidden md:grid" style={{ gridTemplateColumns: 'minmax(230px, 310px) minmax(0, 1fr)' }}>
          {renderList()}
          {renderThread()}
        </div>
      </div>

      {showNew && (
        <div className="sw-modal-backdrop" onClick={() => setShowNew(false)}>
          <div className="sw-modal-panel" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5" style={{ borderColor: 'var(--border)' }}>
              <h3 className="font-serif text-xl">Start a conversation</h3>
              <button type="button" className="sw-btn sw-btn-sm" onClick={() => setShowNew(false)} aria-label="Close"><X size={15} /></button>
            </div>
            <div className="sw-modal-body">
              <div className="mb-3 flex flex-wrap gap-2">
                {['', 'investor', 'mentor', 'expert', 'founder'].filter((r) => !r || r !== user?.role).map((r) => (
                  <button key={r || 'all'} type="button" className={`sw-btn sw-btn-sm ${candidateRole === r ? 'sw-btn-accent' : ''}`} onClick={() => setCandidateRole(r)}>
                    {r ? r[0].toUpperCase() + r.slice(1) : 'All'}
                  </button>
                ))}
              </div>
              {loadingCandidates ? <LoadingNote label="Loading members…" /> : filteredCandidates.length === 0 ? (
                <EmptyNote title="No members available" description="Eligible conversation partners will appear here." />
              ) : (
                <div className="space-y-2">
                  {filteredCandidates.map((c) => (
                    <button key={`${c.role}-${c.id}`} type="button" className="sw-card flex w-full items-center gap-3 p-3 text-left hover:border-[var(--accent)]" disabled={sending} onClick={() => startConversation(c)}>
                      <Avatar name={c.name} size={34} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{c.name}</span>
                        <span className="block truncate text-[11.5px]" style={{ color: 'var(--text-muted)' }}>{c.sub} · {c.role}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  function renderList() {
    return (
      <aside className="min-w-0 border-r" style={{ borderColor: 'var(--border)', minHeight: '320px' }}>
        <div className="flex items-center justify-between border-b px-3.5 py-3" style={{ borderColor: 'var(--border)' }}>
          <span className="sw-eyebrow">Conversations ({conversations.length})</span>
          {unreadCount > 0 && <span className="sw-badge sw-badge-accent">{unreadCount} unread</span>}
        </div>
        {loading ? <LoadingNote label="Loading conversations…" /> : conversations.length === 0 ? (
          <div className="p-4"><EmptyNote title="No conversations yet" description="Start a conversation with a founder, investor, mentor, or expert." /></div>
        ) : (
          <div className="max-h-[520px] overflow-y-auto">
            {conversations.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setActiveId(c.id); setMobileThread(true); }}
                className="flex w-full items-start gap-2.5 border-b px-3.5 py-3 text-left transition-colors"
                style={{
                  borderColor: 'var(--border)',
                  background: activeId === c.id ? '#f3f4fc' : 'transparent',
                }}
              >
                <Avatar name={c.otherUser?.fullName} src={c.otherUser?.avatarUrl} size={34} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold">{c.otherUser?.fullName || 'Member'}</span>
                    {c.unreadCount > 0 && <span className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white" style={{ background: 'var(--accent)' }}>{c.unreadCount}</span>}
                  </span>
                  <span className="block truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {c.otherUser?.organization || c.otherUser?.role || ''}
                  </span>
                  <span className="mt-0.5 block truncate text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    {c.lastMessage?.isMine ? 'You: ' : ''}{c.lastMessage?.body || 'No messages yet'}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </aside>
    );
  }

  function renderThread() {
    if (!activeId) {
      return (
        <div className="flex min-h-[320px] items-center justify-center p-5">
          <EmptyNote title="Select a conversation" description="Choose a conversation from the list, or start a new one." />
        </div>
      );
    }
    return (
      <section className="sw-chat-frame min-w-0" style={{ borderLeft: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5 border-b px-3.5 py-3" style={{ borderColor: 'var(--border)' }}>
          <Avatar name={activeConversation?.otherUser?.fullName} src={activeConversation?.otherUser?.avatarUrl} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-semibold">{activeConversation?.otherUser?.fullName || 'Conversation'}</p>
            <p className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {activeConversation?.otherUser?.organization || activeConversation?.otherUser?.role || ''}
            </p>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
          {loadingThread ? <LoadingNote label="Loading messages…" /> : messages.length === 0 ? (
            <EmptyNote title="Say hello" description="Send the first message to begin your conversation." />
          ) : messages.map((m) => (
            <div key={m.id} className={`flex ${m.isMine ? 'justify-end' : 'justify-start'}`}>
              <div
                className="max-w-[88%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed"
                style={{
                  background: m.isMine ? 'var(--bg-dark)' : '#f4f4f0',
                  color: m.isMine ? 'var(--text-on-dark)' : 'var(--text)',
                  border: m.isMine ? 'none' : '1px solid var(--border)',
                }}
              >
                {m.body && <p className="whitespace-pre-wrap sw-wrap">{m.body}</p>}
                {m.attachment_doc_id && (
                  <a
                    href={api.getDocumentUrl(m.attachment_doc_id)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 underline text-[12px]"
                  >
                    <Paperclip size={12} /> Open attachment
                  </a>
                )}
                <p className="mt-1 text-[10px] opacity-70">{formatDateTime(m.created_at)}{m.isMine && m.read_at ? ' · Read' : ''}</p>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={send} className="border-t p-3" style={{ borderColor: 'var(--border)' }}>
          {attachmentName && (
            <div className="mb-2 flex items-center gap-2 text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
              <Paperclip size={12} /> <span className="truncate">{attachmentName}</span>
              <button type="button" className="sw-btn sw-btn-sm ml-auto" onClick={() => { setAttachmentId(''); setAttachmentName(''); }}>Remove</button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <label className="sw-btn sw-btn-sm shrink-0 cursor-pointer" title="Attach a document">
              <Paperclip size={15} />
              <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.csv,.xlsx" onChange={handleAttach} />
            </label>
            <textarea
              className="sw-textarea min-w-0 flex-1"
              rows={2}
              placeholder="Write a message…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            />
            <button type="submit" className="sw-btn sw-btn-accent shrink-0" disabled={sending || (!draft.trim() && !attachmentId)}>
              <Send size={15} /> <span className="sw-hide-mobile">Send</span>
            </button>
          </div>
        </form>
      </section>
    );
  }
}
