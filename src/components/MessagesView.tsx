import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { ArrowLeft, MessageSquare, Send } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { MAX_LIMITS } from '../lib/constants';
import { formatRelativeTime } from '../lib/dates';
import {
  clearConversationUnread,
  getTimestampMs,
  sendPrivateMessage,
} from '../services/firestoreService';
import type {
  ChatMessage,
  Conversation,
  DirectoryEntry,
  UserProfile,
} from '../types';
import { Avatar } from './Avatar';

interface MessagesViewProps {
  user: UserProfile;
  conversations: Conversation[];
  counselors: DirectoryEntry[];
  activeConversationId: string | null;
  onSelectConversation: (id: string | null) => void;
  onStartChatWithCounselor: (counselor: DirectoryEntry) => void;
  onToast: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function MessagesView({
  user,
  conversations,
  counselors,
  activeConversationId,
  onSelectConversation,
  onStartChatWithCounselor,
  onToast,
}: MessagesViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const activeConv =
    conversations.find((c) => c.id === activeConversationId) || null;
  const isStudent = user.role === 'student';

  useEffect(() => {
    if (!activeConversationId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    const path = `conversations/${activeConversationId}/messages`;
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        }));
        setMessages(list);
        setLoadingMsgs(false);
        setTimeout(() => {
          bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 40);
      },
      (err) => {
        setLoadingMsgs(false);
        handleFirestoreError(err, OperationType.LIST, path);
      },
    );
    return unsub;
  }, [activeConversationId]);

  useEffect(() => {
    if (!activeConv) return;
    const unread = isStudent
      ? activeConv.unreadByStudent
      : activeConv.unreadByCounselor;
    if (unread > 0) {
      clearConversationUnread(activeConv.id, isStudent);
    }
  }, [activeConv?.id, activeConv?.unreadByStudent, activeConv?.unreadByCounselor, isStudent]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft('');
    setSending(true);
    try {
      await sendPrivateMessage({
        conversationId: activeConv.id,
        sender: user,
        studentId: activeConv.studentId,
        counselorId: activeConv.counselorId,
        isTeamDesk: activeConv.isTeamDesk,
        body: text,
      });
    } catch (err) {
      setDraft(text);
      onToast('error', err instanceof Error ? err.message : 'Message could not be sent.');
    } finally {
      setSending(false);
    }
  }

  function findCounselorPhoto(counselorId: string): string | undefined {
    return counselors.find((c) => c.uid === counselorId)?.photoURL;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-3xl font-normal text-[var(--color-ink)] mb-1">
          Private messages
        </h2>
        <p className="text-sm text-[var(--color-ink-muted)]">
          Confidential 1-on-1 conversations between students and counselors. Messages sync in real
          time.
        </p>
      </div>

      <div className="bg-[var(--color-surface)] border border-[var(--color-border-stone)] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px] max-h-[680px]">
        {/* Left thread list */}
        <div
          className={`md:col-span-4 border-r border-[var(--color-border-stone)] flex flex-col overflow-hidden ${
            activeConv ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="px-4 py-3.5 border-b border-[var(--color-border-stone)] flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--color-ink-secondary)]">
              Conversations ({conversations.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[var(--color-border-stone)]">
            {conversations.length === 0 ? (
              <div className="p-6 text-center space-y-4">
                <MessageSquare className="w-5 h-5 text-[var(--color-ink-muted)] mx-auto" />
                <div>
                  <p className="text-sm font-medium text-[var(--color-ink)]">No threads yet</p>
                  <p className="text-xs text-[var(--color-ink-muted)] mt-1">
                    {isStudent
                      ? 'Start a private check-in with any counselor below.'
                      : 'Student messages to the guidance desk will appear here live.'}
                  </p>
                </div>
                {isStudent && (
                  <div className="space-y-2 pt-2 text-left">
                    {counselors
                      .filter((c) => c.role === 'counselor' || c.role === 'admin')
                      .slice(0, 3)
                      .map((c) => (
                        <button
                          key={c.uid}
                          type="button"
                          onClick={() => onStartChatWithCounselor(c)}
                          className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-[var(--color-border-stone)] hover:bg-[var(--color-sanctuary-soft)] transition-colors cursor-pointer"
                        >
                          <Avatar name={c.displayName} src={c.photoURL} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--color-ink)] truncate">
                              {c.displayName}
                            </p>
                            <p className="text-[11px] text-[var(--color-ink-muted)] truncate">
                              {c.gradeOrTitle || 'Counselor / Teacher'}
                            </p>
                          </div>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              conversations.map((conv) => {
                const selected = conv.id === activeConversationId;
                const peerName = isStudent ? conv.counselorName : conv.studentName;
                const unread = isStudent ? conv.unreadByStudent : conv.unreadByCounselor;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className={`w-full px-4 py-3.5 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--color-sanctuary-soft)]'
                        : 'hover:bg-[var(--color-canvas)]'
                    }`}
                  >
                    <Avatar
                      name={peerName}
                      src={isStudent ? findCounselorPhoto(conv.counselorId) : undefined}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-[var(--color-ink)] truncate">
                          {peerName}
                        </p>
                        <span className="font-mono text-[10px] text-[var(--color-ink-muted)] shrink-0 tabular-nums">
                          {formatRelativeTime(getTimestampMs(conv.lastMessageAt || conv.updatedAt))}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-[var(--color-ink-muted)] truncate">
                          {conv.lastMessage || conv.subject}
                        </p>
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--color-sanctuary)] text-white font-mono text-[10px] font-medium flex items-center justify-center shrink-0 tabular-nums">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {isStudent && conversations.length > 0 && (
            <div className="p-3 border-t border-[var(--color-border-stone)] bg-[var(--color-canvas)]/50">
              <p className="text-[11px] font-medium text-[var(--color-ink-muted)] mb-2 px-1">
                Message another counselor
              </p>
              <div className="flex flex-wrap gap-1.5">
                {counselors
                  .filter((c) => c.role === 'counselor' || c.role === 'admin')
                  .map((c) => (
                    <button
                      key={c.uid}
                      type="button"
                      onClick={() => onStartChatWithCounselor(c)}
                      className="px-2.5 py-1 rounded-md border border-[var(--color-border-stone)] bg-[var(--color-surface)] text-[11px] font-medium text-[var(--color-ink-secondary)] hover:border-[var(--color-sanctuary)] hover:text-[var(--color-sanctuary)] cursor-pointer whitespace-nowrap"
                    >
                      {c.displayName.split(' ')[0]}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Right active thread */}
        <div
          className={`md:col-span-8 flex flex-col overflow-hidden ${
            activeConv ? 'flex' : 'hidden md:flex'
          }`}
        >
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <MessageSquare className="w-7 h-7 text-[var(--color-border-strong)] mb-3" />
              <p className="font-display text-xl text-[var(--color-ink)] mb-1">
                Select a conversation
              </p>
              <p className="text-xs text-[var(--color-ink-muted)] max-w-xs">
                Messages are strictly visible only to the participating student and counselor.
              </p>
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-[var(--color-border-stone)] flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectConversation(null)}
                  aria-label="Back to conversations"
                  className="md:hidden p-1.5 -ml-1.5 text-[var(--color-ink-secondary)] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <Avatar
                  name={isStudent ? activeConv.counselorName : activeConv.studentName}
                  src={isStudent ? findCounselorPhoto(activeConv.counselorId) : undefined}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--color-ink)] truncate">
                    {isStudent ? activeConv.counselorName : activeConv.studentName}
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)] truncate">
                    {activeConv.subject}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4 bg-[var(--color-canvas)]/40">
                {loadingMsgs ? (
                  <p className="text-xs text-[var(--color-ink-muted)] text-center py-6">
                    Loading conversation...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="text-center py-10">
                    <p className="text-sm font-medium text-[var(--color-ink)] mb-1">
                      Start the conversation
                    </p>
                    <p className="text-xs text-[var(--color-ink-muted)]">
                      Say hello or share what is on your mind. Only you and your counselor can read
                      this thread.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === user.uid;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                            isMine
                              ? 'bg-[var(--color-sanctuary)] text-white rounded-br-sm'
                              : 'bg-[var(--color-surface)] border border-[var(--color-border-stone)] text-[var(--color-ink)] rounded-bl-sm'
                          }`}
                        >
                          {m.body}
                        </div>
                        <span className="text-[10px] text-[var(--color-ink-muted)] mt-1 px-1 font-mono tabular-nums">
                          {isMine ? 'You' : m.senderName} ·{' '}
                          {formatRelativeTime(getTimestampMs(m.createdAt))}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-[var(--color-border-stone)] bg-[var(--color-surface)] flex items-end gap-2.5"
              >
                <textarea
                  rows={1}
                  maxLength={MAX_LIMITS.chatMessage}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e);
                    }
                  }}
                  placeholder="Write a private message..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[var(--color-border-stone)] bg-[var(--color-canvas)] text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-sanctuary)] resize-none max-h-28"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="p-2.5 rounded-xl bg-[var(--color-sanctuary)] hover:bg-[var(--color-sanctuary-hover)] disabled:opacity-40 text-white transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
