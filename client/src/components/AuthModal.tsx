'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { api, ApiError, saveAuth } from '@/lib/api';
import type { User } from '@/lib/types';

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

export function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = mode === 'signup' ? await api.signup(email, password, name) : await api.login(email, password);
      saveAuth(res.token, res.user);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
      <div className="animate-callout w-full max-w-sm rounded-xl border p-6 shadow-2xl" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
        <div className="flex items-center justify-between">
          <h2 id="auth-modal-title" className="text-lg font-bold" style={{ color: 'var(--ink)' }}>
            {mode === 'login' ? 'Sign in' : 'Create account'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:bg-black/10"
            style={{ color: 'var(--ink-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex gap-5 border-b text-[13px] font-semibold" style={{ borderColor: 'var(--line)' }}>
          {(['login', 'signup'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => { setMode(m); setError(null); }}
              className="border-b-2 pb-2 transition"
              style={{
                borderColor: mode === m ? 'var(--ink)' : 'transparent',
                color: mode === m ? 'var(--ink)' : 'var(--ink-muted)',
              }}
            >
              {m === 'login' ? 'Log in' : 'Sign up'}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="mb-1 block text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Name</label>
              <input id="auth-name" type="text" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm outline-none" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink)' }} />
            </div>
          )}
          <div>
            <label htmlFor="auth-email" className="mb-1 block text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Email</label>
            <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="fan@krikbuzz.live" className="w-full rounded-lg border px-3 py-2 text-sm outline-none" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink)' }} />
          </div>
          <div>
            <label htmlFor="auth-password" className="mb-1 block text-xs font-medium" style={{ color: 'var(--ink-secondary)' }}>Password</label>
            <input id="auth-password" type="password" required minLength={mode === 'signup' ? 6 : 1} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full rounded-lg border px-3 py-2 text-sm outline-none" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink)' }} />
          </div>

          {error && <div role="alert" className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">{error}</div>}

          <button type="submit" disabled={loading} className="w-full rounded-lg py-2.5 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50" style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)' }}>
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between rounded-lg px-3 py-2 text-xs" style={{ backgroundColor: 'var(--card-subtle)', color: 'var(--ink-secondary)' }}>
          <span>Demo: fan@krikbuzz.live</span>
          <button type="button" onClick={() => { setMode('login'); setEmail('fan@krikbuzz.live'); setPassword('FanPass123!'); }} className="font-semibold underline" style={{ color: 'var(--ink)' }}>
            Fill
          </button>
        </div>
      </div>
    </div>
  );
}
