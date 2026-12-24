'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { computePlayerLiveProfile, getTeamFlagUrl } from '@/lib/players';
import type { Ball, MatchScorecard } from '@/lib/types';
import { PlayerJersey } from './PlayerJersey';

interface PlayerModalProps {
  playerName: string;
  scorecard: MatchScorecard | null;
  balls: Ball[];
  onClose: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PlayerModal({ playerName, scorecard, balls, onClose }: PlayerModalProps) {
  const profile = computePlayerLiveProfile(playerName, scorecard, balls);
  const { bio, batting, bowling } = profile;
  const flag = getTeamFlagUrl(bio.teamShort);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="player-card-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-callout w-full max-w-sm overflow-hidden rounded-2xl border shadow-2xl"
        style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
      >
        {/* Clean compact header */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 text-white"
          style={{ backgroundColor: 'var(--band-bg)' }}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <PlayerJersey playerName={bio.name} teamShort={bio.teamShort} jerseyNumber={bio.jersey} size="md" isActive />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[#CBD5E1]">
                {flag && (
                  <img
                    src={flag}
                    alt={`${bio.team} flag`}
                    className="h-3 w-[18px] rounded-[2px] object-cover ring-1 ring-white/20"
                  />
                )}
                <span>{bio.team}</span>
                <span>·</span>
                <span className="truncate">{bio.role}</span>
              </div>
              <h2
                id="player-card-title"
                className="truncate font-display text-2xl font-bold leading-tight text-white"
              >
                {bio.name}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close player card"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/20 text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Minimal match figures only */}
        <div className="space-y-3 p-5">
          {batting && (
            <div
              className="rounded-xl border p-3.5"
              style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)' }}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink-muted)' }}>
                  Batting
                </span>
                <span className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                  {batting.runs} <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>({batting.balls})</span>
                </span>
              </div>
              <div
                className="mt-2 flex items-center justify-between border-t pt-2 font-mono text-xs tabular-nums"
                style={{ borderColor: 'var(--line)', color: 'var(--ink-secondary)' }}
              >
                <span>4s: <strong style={{ color: 'var(--ink)' }}>{batting.fours}</strong></span>
                <span>6s: <strong style={{ color: 'var(--ink)' }}>{batting.sixes}</strong></span>
                <span>SR: <strong style={{ color: 'var(--ink)' }}>{batting.strikeRate.toFixed(1)}</strong></span>
              </div>
            </div>
          )}

          {bowling && (
            <div
              className="rounded-xl border p-3.5"
              style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)' }}
            >
              <div className="flex items-baseline justify-between">
                <span className="text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink-muted)' }}>
                  Bowling
                </span>
                <span className="font-mono text-lg font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                  {bowling.wickets}-{bowling.runsConceded}{' '}
                  <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>({bowling.overs})</span>
                </span>
              </div>
              <div
                className="mt-2 flex items-center justify-between border-t pt-2 font-mono text-xs tabular-nums"
                style={{ borderColor: 'var(--line)', color: 'var(--ink-secondary)' }}
              >
                <span>Maidens: <strong style={{ color: 'var(--ink)' }}>{bowling.maidens}</strong></span>
                <span>Econ: <strong style={{ color: 'var(--ink)' }}>{bowling.economy.toFixed(2)}</strong></span>
              </div>
            </div>
          )}

          {!batting && !bowling && (
            <p className="py-4 text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
              {bio.battingStyle}
              {bio.bowlingStyle !== '—' ? ` · ${bio.bowlingStyle}` : ''}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
