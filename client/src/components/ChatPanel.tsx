'use client';

import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import type { ChatMessage, User } from '@/lib/types';

interface ChatPanelProps {
  matchId: string;
  messages: ChatMessage[];
  user: User | null;
  onOpenAuth: () => void;
}

export function ChatPanel({ matchId, messages, user, onOpenAuth }: ChatPanelProps) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ msg: string; isModeration: boolean } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) { onOpenAuth(); return; }
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    setError(null);
    try {
      await api.sendChat(matchId, trimmed);
      setText('');
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ msg: err.message, isModeration: err.status === 422 || err.code === 'MODERATION_BLOCKED' });
      } else {
        setError({ msg: 'Could not send message.', isModeration: false });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex h-[500px] max-w-2xl flex-col overflow-hidden rounded-xl border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
      <div className="flex items-center justify-between border-b px-5 py-3" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}>
        <span className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>Fan Discussions</span>
        <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>Moderated · 5/10s</span>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--ink-muted)' }}>
            No messages yet. Join the conversation below.
          </div>
        ) : messages.map((m) => {
          const isMe = user?.id === m.userId;
          return (
            <div key={m.id} className={`animate-feed-enter flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
              <div className="mb-1 flex items-center gap-2 text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                <span className="font-semibold" style={{ color: 'var(--ink)' }}>{m.userName}</span>
                <span className="font-mono">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div
                className="max-w-[82%] rounded-xl border px-3.5 py-2 text-[13.5px]"
                style={{
                  backgroundColor: isMe ? 'var(--btn-primary-bg)' : 'var(--card-subtle)',
                  color: isMe ? 'var(--btn-primary-text)' : 'var(--ink)',
                  borderColor: isMe ? 'var(--btn-primary-bg)' : 'var(--card-border)',
                }}
              >
                {m.text}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div role="alert" className="mx-4 mb-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
          {error.isModeration && <strong>Blocked (422): </strong>}
          {error.msg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--card-subtle)' }}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={280}
          placeholder={user ? 'Write a message…' : 'Sign in to join chat…'}
          className="min-w-0 flex-1 rounded-lg border px-3.5 py-2 text-[13px] outline-none"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--ink)' }}
        />
        <button
          type="submit"
          disabled={sending || (Boolean(user) && !text.trim())}
          aria-label="Send message"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition hover:opacity-90 disabled:opacity-40"
          style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)' }}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
