'use client';

import { Bell, BellRing, LogIn, LogOut } from 'lucide-react';
import type { User } from '@/lib/types';

export type ThemeMode = 'white' | 'black';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  user: User | null;
  onOpenAuth: () => void;
  onLogout: () => void;
  pushEnabled: boolean;
  onEnablePush: () => void;
  onShowMatches: () => void;
}

export function Header({
  theme,
  onToggleTheme,
  user,
  onOpenAuth,
  onLogout,
  pushEnabled,
  onEnablePush,
  onShowMatches,
}: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b"
      style={{
        backgroundColor: 'var(--band-nav)',
        borderColor: 'var(--band-border)',
        color: 'var(--band-text)',
      }}
    >
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Clean brand mark + wordmark */}
        <button
          type="button"
          onClick={onShowMatches}
          className="flex shrink-0 items-center gap-2 text-left select-none"
        >
          <img
            src="/favicon.svg"
            alt=""
            width={24}
            height={24}
            className="h-6 w-6 rounded-md"
          />
          <span className="font-display text-[23px] font-bold tracking-[0.04em] text-white leading-none">
            KRIKBUZZ
          </span>
        </button>

        {/* Quiet navigation links & controls (zero icons, zero LIVE pill) */}
        <div className="flex items-center gap-3 sm:gap-5">
          <button
            type="button"
            onClick={onShowMatches}
            className="hidden text-[13px] font-medium text-[#CBD5E1] transition hover:text-white md:inline"
          >
            Matches
          </button>

          <button
            type="button"
            onClick={onEnablePush}
            aria-label={pushEnabled ? 'Alerts on' : 'Enable wicket alerts'}
            title={pushEnabled ? 'Alerts on' : 'Enable wicket alerts'}
            className={`hidden items-center gap-1.5 text-[13px] font-medium transition md:inline-flex ${
              pushEnabled ? 'text-[#5EEAD4]' : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            {pushEnabled ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
            {pushEnabled ? 'Alerts On' : 'Alerts'}
          </button>

          {/* Black / White Theme Switcher */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'white' ? 'black' : 'white'} theme`}
            className="inline-flex overflow-hidden rounded-full border border-white/25 text-[11px] font-semibold"
          >
            <span
              className={`px-2.5 py-1 transition ${
                theme === 'white' ? 'bg-white text-[#102030]' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              White
            </span>
            <span
              className={`px-2.5 py-1 transition ${
                theme === 'black' ? 'bg-white text-black' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Black
            </span>
          </button>

          {user ? (
            <div className="flex items-center gap-2.5">
              <span className="hidden max-w-[100px] truncate text-[13px] font-medium text-[#E2E8F0] sm:inline">
                {user.name}
                {user.role === 'admin' && (
                  <span className="ml-1.5 rounded bg-white/15 px-1.5 py-0.5 font-mono text-[9px] uppercase text-white">
                    Admin
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-2.5 py-1 text-[12px] font-medium text-[#CBD5E1] transition hover:border-white/40 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/30 px-3.5 py-1 text-[12px] font-medium text-white transition hover:bg-white hover:text-[#0C1824]"
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign in
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
