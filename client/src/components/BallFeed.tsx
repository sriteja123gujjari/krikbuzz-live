'use client';

import { useState } from 'react';
import type { Ball } from '@/lib/types';

interface BallFeedProps {
  balls: Ball[];
  loading: boolean;
  onSelectPlayer?: (name: string) => void;
}

type FeedFilter = 'all' | '4' | '6' | 'W';

function ballTone(ball: Ball): string {
  if (ball.isWicket) return 'bg-[#991B1B] text-white border-[#991B1B]';
  if (ball.runs === 6) return 'bg-[#B45309] text-white border-[#B45309]';
  if (ball.runs === 4) return 'bg-[#1D8EA8] text-white border-[#1D8EA8]';
  return 'bg-transparent text-[var(--ink)] border-[var(--card-border)]';
}

export function BallFeed({ balls, loading, onSelectPlayer }: BallFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>('all');

  if (loading) {
    return (
      <div className="space-y-4 pt-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-14 animate-pulse rounded-lg"
            style={{ backgroundColor: 'var(--card-subtle)' }}
          />
        ))}
      </div>
    );
  }

  const orderedAll = [...balls].sort((a, b) => b.seq - a.seq);
  const filtered = orderedAll.filter((b) => {
    if (filter === '4') return b.runs === 4;
    if (filter === '6') return b.runs === 6;
    if (filter === 'W') return b.isWicket;
    return true;
  });

  const counts = {
    all: balls.length,
    '4': balls.filter((b) => b.runs === 4).length,
    '6': balls.filter((b) => b.runs === 6).length,
    W: balls.filter((b) => b.isWicket).length,
  };

  const overTotals = new Map<string, { runs: number; wickets: number }>();
  for (const b of balls) {
    const k = `${b.innings}-${b.over}`;
    const prev = overTotals.get(k) || { runs: 0, wickets: 0 };
    prev.runs += b.totalRuns;
    if (b.isWicket) prev.wickets += 1;
    overTotals.set(k, prev);
  }

  return (
    <div role="feed" aria-label="Ball-by-ball live commentary">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>
          Commentary
        </h3>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${counts.all})` },
              { id: '4', label: `4s (${counts['4']})` },
              { id: '6', label: `6s (${counts['6']})` },
              { id: 'W', label: `Wkts (${counts.W})` },
            ] as const
          ).map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className="rounded-full border px-3 py-1 text-[11px] font-semibold transition"
                style={{
                  backgroundColor: active ? 'var(--btn-primary-bg)' : 'transparent',
                  color: active ? 'var(--btn-primary-text)' : 'var(--ink-secondary)',
                  borderColor: active ? 'var(--btn-primary-bg)' : 'var(--card-border)',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          className="rounded-xl border py-10 text-center text-sm"
          style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}
        >
          {balls.length === 0
            ? 'Commentary streams live once the first ball is bowled.'
            : 'No deliveries match this filter yet.'}
        </div>
      ) : (
        <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
          {filtered.map((ball, idx) => {
            const isOverBreak =
              filter === 'all' &&
              idx > 0 &&
              (filtered[idx - 1].over !== ball.over || filtered[idx - 1].innings !== ball.innings);
            const ovStats = overTotals.get(`${ball.innings}-${ball.over}`);
            const overLabel = `${ball.over - 1}.${ball.ballInOver}`;

            return (
              <div key={`${ball.matchId}-${ball.seq}`} style={{ borderColor: 'var(--line)' }}>
                {isOverBreak && (
                  <div
                    className="my-2 flex items-center justify-between rounded-lg px-4 py-2 text-[12px] font-semibold"
                    style={{ backgroundColor: 'var(--card-subtle)', color: 'var(--ink)' }}
                  >
                    <span>End of Over {ball.over} · Inn {ball.innings}</span>
                    {ovStats && (
                      <span className="font-mono tabular-nums">
                        {ovStats.runs} run{ovStats.runs === 1 ? '' : 's'}
                        {ovStats.wickets > 0 ? ` · ${ovStats.wickets} wkt` : ''}
                      </span>
                    )}
                  </div>
                )}

                <article
                  className={`flex items-start gap-3.5 py-3.5 ${idx === 0 && filter === 'all' ? 'animate-feed-enter' : ''}`}
                >
                  <div className="flex w-11 shrink-0 flex-col items-center pt-0.5">
                    <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                      {overLabel}
                    </span>
                    <span
                      className={`mt-1 inline-flex h-7 min-w-7 items-center justify-center rounded-full border px-1 font-mono text-[11px] font-bold ${ballTone(ball)}`}
                    >
                      {ball.eventLabel}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                        <button
                          type="button"
                          onClick={() => onSelectPlayer?.(ball.bowler)}
                          className="hover:underline"
                        >
                          {ball.bowler}
                        </button>{' '}
                        <span className="font-normal" style={{ color: 'var(--ink-muted)' }}>
                          to
                        </span>{' '}
                        <button
                          type="button"
                          onClick={() => onSelectPlayer?.(ball.batsman)}
                          className="hover:underline"
                        >
                          {ball.batsman}
                        </button>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>
                        #{ball.seq}
                      </span>
                    </div>
                    <p className="mt-1 text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                      {ball.commentary || 'Updating commentary…'}
                    </p>
                  </div>
                </article>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
