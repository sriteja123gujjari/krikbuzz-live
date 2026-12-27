'use client';

import type { Ball, Match, MatchScorecard } from '@/lib/types';

export type PageTab = 'info' | 'live' | 'scorecard' | 'graphs' | 'predict' | 'chat' | 'ask';

interface CrexHeroBandProps {
  match: Match;
  scorecard: MatchScorecard;
  lastBallFlash: Ball | null;
  activeTab: PageTab;
  onSelectTab: (tab: PageTab) => void;
  viewers?: number;
}

function getTeamFlag(shortName?: string): string | null {
  switch ((shortName || '').toUpperCase()) {
    case 'IND':
      return '/images/flag-ind.jpg';
    case 'AUS':
      return '/images/flag-aus.svg';
    case 'ENG':
      return '/images/flag-eng.jpg';
    default:
      return null;
  }
}

function eventTag(ball: Ball | null, resultText: string | null): { text: string; tone: string } {
  if (resultText) return { text: resultText, tone: '#F3E5AB' };
  if (!ball) return { text: 'Awaiting Play', tone: 'var(--band-muted)' };
  if (ball.isWicket) return { text: `Wicket · ${ball.wicketType || 'Out'}`, tone: '#FF6B6B' };
  if (ball.runs === 6) return { text: 'Six!', tone: '#FBBF24' };
  if (ball.runs === 4) return { text: 'Four!', tone: '#5EEAD4' };
  if (ball.extraType === 'wide') return { text: 'Wide Ball', tone: '#93C5FD' };
  if (ball.extraType === 'noball') return { text: 'No Ball', tone: '#93C5FD' };
  if (ball.extraType === 'bye') return { text: ball.extras === 1 ? 'Bye Single' : `${ball.extras} Byes`, tone: '#E2E8F0' };
  if (ball.extraType === 'legbye') return { text: ball.extras === 1 ? 'Leg Bye' : `${ball.extras} Leg Byes`, tone: '#E2E8F0' };
  if (ball.totalRuns === 0) return { text: 'Dot Ball', tone: 'var(--band-muted)' };
  if (ball.totalRuns === 1) return { text: '1 Run', tone: '#F3E5AB' };
  return { text: `${ball.totalRuns} Runs`, tone: '#F3E5AB' };
}

const TABS: Array<{ id: PageTab; label: string }> = [
  { id: 'live', label: 'Overview' },
  { id: 'info', label: 'Matches' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'graphs', label: 'Analytics' },
  { id: 'predict', label: 'Predict' },
  { id: 'chat', label: 'Fan Chat' },
  { id: 'ask', label: 'Ask Match' },
];

export function CrexHeroBand({
  match,
  scorecard,
  lastBallFlash,
  activeTab,
  onSelectTab,
  viewers,
}: CrexHeroBandProps) {
  const activeInn =
    scorecard.innings.find((i) => i.innings === scorecard.currentInnings) || scorecard.innings[0];
  const firstInn = scorecard.innings[0];
  const batShort = activeInn?.battingShortName || match.teamA.shortName;
  const bowlShort = activeInn?.bowlingShortName || match.teamB.shortName;
  const latestBall = scorecard.lastBall || lastBallFlash;
  const isFreeHit = scorecard.status === 'live' && latestBall?.extraType === 'noball';
  const tag = eventTag(latestBall, scorecard.resultText);

  const equation = (() => {
    if (scorecard.status === 'completed' && scorecard.resultText) return scorecard.resultText;
    if (scorecard.status === 'innings_break' && scorecard.target !== null) {
      return `Target ${scorecard.target} · Innings Break`;
    }
    if (scorecard.target !== null && scorecard.requiredRuns !== null && scorecard.ballsRemaining !== null) {
      return `${batShort} need ${scorecard.requiredRuns} off ${scorecard.ballsRemaining}`;
    }
    return `${match.tossWinner} chose to ${match.tossDecision}`;
  })();

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-6">
      <section
        aria-label="Live scoreboard"
        className="relative overflow-hidden rounded-2xl border shadow-sm"
        style={{
          backgroundColor: 'var(--band-bg)',
          borderColor: 'var(--band-border)',
          color: 'var(--band-text)',
        }}
      >
        <img
          src="/images/stadium-hero.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-22"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(14,18,24,0.95) 0%, rgba(14,18,24,0.72) 50%, rgba(14,18,24,0.95) 100%)',
          }}
        />

        <div className="relative p-5 sm:p-6">
          {/* Top meta row */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium" style={{ color: 'var(--band-muted)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                {match.format}
              </span>
              {isFreeHit && (
                <span className="animate-pulse rounded border border-amber-400/50 bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                  FREE HIT
                </span>
              )}
              <span>{match.title}</span>
              <span className="hidden sm:inline">· {match.venue}</span>
            </div>
            <div className="flex items-center gap-3">
              {typeof viewers === 'number' && viewers > 0 && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-white/80">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {viewers} watching
                </span>
              )}
              <span className="font-mono text-[11px] opacity-65">#{scorecard.latestSeq}</span>
            </div>
          </div>

          {/* 3-Column Balanced Grid: Left Team Score | MIDDLE Large Callout | Right Rates & Status */}
          <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12">
            {/* LEFT (5 cols): Batting team + vs Bowling team */}
            <div className="flex flex-wrap items-center gap-4 md:col-span-5">
              <div className="flex items-center gap-3">
                {getTeamFlag(batShort) && (
                  <img
                    src={getTeamFlag(batShort)!}
                    alt={`${batShort} flag`}
                    className="h-9 w-12 shrink-0 rounded-[4px] object-cover ring-1 ring-white/25"
                  />
                )}
                <div>
                  <div className="text-xs font-semibold tracking-wider" style={{ color: 'var(--band-muted)' }}>
                    {batShort}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      key={`${activeInn?.runs ?? 0}-${activeInn?.wickets ?? 0}`}
                      aria-live="polite"
                      className="animate-digit-flip font-display text-[42px] font-bold leading-none tabular-nums sm:text-[48px]"
                      style={{ color: 'var(--score-accent)' }}
                    >
                      {activeInn?.runs ?? 0}-{activeInn?.wickets ?? 0}
                    </span>
                    <span className="font-mono text-sm tabular-nums" style={{ color: 'var(--band-muted)' }}>
                      ({activeInn?.overs ?? '0.0'})
                    </span>
                  </div>
                </div>
              </div>

              <div className="hidden items-center gap-2 border-l border-white/15 pl-4 opacity-80 xl:flex">
                {getTeamFlag(bowlShort) && (
                  <img
                    src={getTeamFlag(bowlShort)!}
                    alt={`${bowlShort} flag`}
                    className="h-5 w-8 shrink-0 rounded-[2px] object-cover ring-1 ring-white/20"
                  />
                )}
                <div>
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--band-muted)' }}>
                    {bowlShort}
                  </div>
                  <div className="font-mono text-xs text-white tabular-nums">
                    {scorecard.currentInnings === 2 && firstInn
                      ? `${firstInn.runs}-${firstInn.wickets} (${firstInn.overs})`
                      : 'Yet to bat'}
                  </div>
                </div>
              </div>
            </div>

            {/* MIDDLE (4 cols): Classic Large Animated Callout (1 Run, 2 Runs, Four!, Six!, Wicket!) */}
            <div className="flex items-center justify-start md:col-span-4 md:justify-center">
              <div
                key={`mid-${latestBall?.seq ?? 0}-${scorecard.resultText ?? ''}`}
                role="status"
                aria-live="assertive"
                className="animate-hero-callout font-display text-[36px] font-bold leading-none tracking-[0.02em] sm:text-[44px]"
                style={{ color: tag.tone }}
              >
                {tag.text}
              </div>
            </div>

            {/* RIGHT (3 cols): Clean CRR / RRR / Toss */}
            <div className="flex flex-wrap items-center gap-4 border-t border-white/10 pt-3 md:col-span-3 md:flex-col md:items-end md:gap-1 md:border-t-0 md:pt-0">
              <div className="font-mono text-[13px] tabular-nums" style={{ color: 'var(--band-muted)' }}>
                CRR : <strong className="text-white">{(activeInn?.runRate ?? 0).toFixed(2)}</strong>
              </div>
              {scorecard.requiredRunRate !== null && scorecard.status === 'live' && (
                <div className="font-mono text-[12px] tabular-nums" style={{ color: 'var(--band-muted)' }}>
                  RRR : <strong className="text-white">{scorecard.requiredRunRate.toFixed(2)}</strong>
                </div>
              )}
              <div className="text-xs font-semibold" style={{ color: '#EAB308' }}>
                {equation}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Detached Pill Navigation Bar */}
      <nav
        role="tablist"
        aria-label="Match sections"
        className="mt-4 flex gap-1.5 overflow-x-auto pb-1"
      >
        {TABS.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => onSelectTab(t.id)}
              className="shrink-0 whitespace-nowrap rounded-full border px-4 py-1.5 text-[12.5px] font-semibold transition active:scale-[0.98]"
              style={{
                backgroundColor: active ? 'var(--btn-primary-bg)' : 'var(--card-bg)',
                color: active ? 'var(--btn-primary-text)' : 'var(--ink-secondary)',
                borderColor: active ? 'var(--btn-primary-bg)' : 'var(--card-border)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
