'use client';

import { useEffect, useState } from 'react';
import { computeLiveAnalytics } from '@/lib/analytics';
import { getPlayerBio } from '@/lib/players';
import type { Ball, InningsSummary, Match, MatchScorecard } from '@/lib/types';
import { BallFeed } from './BallFeed';
import { PlayerJersey } from './PlayerJersey';

interface CrexLiveViewProps {
  match: Match;
  scorecard: MatchScorecard;
  balls: Ball[];
  loading: boolean;
  latestSummary: InningsSummary | null;
  onDismissSummary: () => void;
  onGoToPredict: () => void;
  onSelectPlayer: (name: string) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function ballCircleCls(ev: string): string {
  if (ev === 'W') return 'bg-[#B91C1C] text-white border-[#B91C1C]';
  if (ev === '6') return 'bg-[#D97706] text-white border-[#D97706]';
  if (ev === '4') return 'bg-[#0F766E] text-white border-[#0F766E]';
  return 'bg-transparent text-[var(--ink)] border-[var(--card-border)]';
}

export function CrexLiveView({
  match,
  scorecard,
  balls,
  loading,
  latestSummary,
  onDismissSummary,
  onGoToPredict,
  onSelectPlayer,
}: CrexLiveViewProps) {
  const cycleBalls = balls.filter((b) => b.cycle === scorecard.cycle);
  const analytics = computeLiveAnalytics(match, scorecard, cycleBalls);
  const activeInn =
    scorecard.innings.find((i) => i.innings === scorecard.currentInnings) || scorecard.innings[0];

  const striker = activeInn?.batters.find((b) => b.name === activeInn.currentStriker);
  const nonStriker = activeInn?.batters.find((b) => b.name === activeInn.currentNonStriker);
  const bowler = activeInn?.bowlers.find((b) => b.name === activeInn.currentBowler);

  const [probView, setProbView] = useState<'pct' | 'num'>('pct');

  const pollKey = `krikbuzz_poll_${match.id}`;
  const [userVote, setUserVote] = useState<string | null>(null);
  const [votes, setVotes] = useState<{ a: number; b: number }>({ a: 142, b: 108 });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(pollKey);
      if (saved) {
        const parsed = JSON.parse(saved) as { pick?: string; a?: number; b?: number };
        setUserVote(parsed.pick || null);
        if (typeof parsed.a === 'number' && typeof parsed.b === 'number') {
          setVotes({ a: parsed.a, b: parsed.b });
          return;
        }
      }
    } catch {
      // ignore
    }
    setUserVote(null);
    setVotes({
      a: 100 + analytics.battingWinPct * 2,
      b: 100 + analytics.bowlingWinPct * 2,
    });
  }, [pollKey]); // eslint-disable-line react-hooks/exhaustive-deps

  function castVote(side: 'a' | 'b', teamShort: string) {
    if (userVote) return;
    const next = {
      a: side === 'a' ? votes.a + 1 : votes.a,
      b: side === 'b' ? votes.b + 1 : votes.b,
    };
    setVotes(next);
    setUserVote(teamShort);
    try {
      localStorage.setItem(pollKey, JSON.stringify({ pick: teamShort, ...next }));
    } catch {
      // ignore
    }
  }

  const totalVotes = Math.max(1, votes.a + votes.b);
  const voteAPct = Math.round((votes.a / totalVotes) * 100);
  const voteBPct = 100 - voteAPct;
  const oddA = (100 / Math.max(5, analytics.battingWinPct)).toFixed(2);
  const oddB = (100 / Math.max(5, analytics.bowlingWinPct)).toFixed(2);
  const recentOvers = (activeInn?.oversList || []).slice(-4).reverse();

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* LEFT RAIL (4 cols): Win Odds, Vertical Over Log, Projections, Fan Poll */}
      <aside className="order-2 space-y-5 lg:order-1 lg:col-span-4">
        {/* Win Odds */}
        <div
          className="rounded-xl border p-4"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink)' }}>
              Win Odds
            </h3>
            <div
              className="inline-flex overflow-hidden rounded-md border text-[10px] font-semibold"
              style={{ borderColor: 'var(--card-border)' }}
            >
              <button
                type="button"
                onClick={() => setProbView('pct')}
                className="px-2 py-1 transition"
                style={{
                  backgroundColor: probView === 'pct' ? 'var(--card-subtle)' : 'transparent',
                  color: probView === 'pct' ? 'var(--ink)' : 'var(--ink-muted)',
                }}
              >
                %
              </button>
              <button
                type="button"
                onClick={() => setProbView('num')}
                className="border-l px-2 py-1 transition"
                style={{
                  borderColor: 'var(--card-border)',
                  backgroundColor: probView === 'num' ? 'var(--card-subtle)' : 'transparent',
                  color: probView === 'num' ? 'var(--ink)' : 'var(--ink-muted)',
                }}
              >
                Dec
              </button>
            </div>
          </div>

          <div className="mt-3.5 flex items-baseline justify-between font-mono text-sm font-bold tabular-nums">
            <span style={{ color: 'var(--ink)' }}>
              {analytics.battingTeam}{' '}
              <span style={{ color: 'var(--prob-a)' }}>
                {probView === 'pct' ? `${analytics.battingWinPct}%` : oddA}
              </span>
            </span>
            <span style={{ color: 'var(--ink-secondary)' }}>
              <span style={{ color: 'var(--ink-muted)' }}>
                {probView === 'pct' ? `${analytics.bowlingWinPct}%` : oddB}
              </span>{' '}
              {analytics.bowlingTeam}
            </span>
          </div>

          <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--prob-b)' }}>
            <div
              className="h-full transition-all duration-700"
              style={{ width: `${analytics.battingWinPct}%`, backgroundColor: 'var(--prob-a)' }}
            />
          </div>
        </div>

        {/* Vertical Over Log */}
        <div
          className="rounded-xl border p-4"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink)' }}>
              Over Log
            </h3>
            <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              Latest first
            </span>
          </div>

          {recentOvers.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
              Waiting for over 1…
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentOvers.map((ov) => (
                <div
                  key={ov.over}
                  className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2"
                  style={{ backgroundColor: 'var(--card-subtle)' }}
                >
                  <span className="w-8 shrink-0 font-mono text-[11px] font-bold" style={{ color: 'var(--ink-secondary)' }}>
                    O{ov.over}
                  </span>
                  <div className="flex flex-1 flex-wrap items-center gap-1">
                    {ov.events.map((ev, i) => (
                      <span
                        key={`${ov.over}-${i}-${ev}`}
                        className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full border px-1 font-mono text-[10px] font-bold ${ballCircleCls(ev)}`}
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                  <span className="w-7 shrink-0 text-right font-mono text-xs font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                    {ov.runs}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Projections + Quick Predict CTA */}
        <div
          className="rounded-xl border p-4"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[13px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink)' }}>
              {scorecard.currentInnings === 1 ? 'Projections' : 'Chase Info'}
            </h3>
            <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              Dots {analytics.dotBallPct}%
            </span>
          </div>

          {scorecard.currentInnings === 1 ? (
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { lbl: 'CRR', val: analytics.projectedAtCurrent },
                { lbl: '10/ov', val: analytics.projectedAt10 },
                { lbl: '12/ov', val: analytics.projectedAt12 },
              ].map((s) => (
                <div key={s.lbl} className="rounded-lg py-2" style={{ backgroundColor: 'var(--card-subtle)' }}>
                  <div className="text-[10px]" style={{ color: 'var(--ink-muted)' }}>{s.lbl}</div>
                  <div className="font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{s.val}</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs" style={{ color: 'var(--ink-secondary)' }}>
              {scorecard.resultText
                ? scorecard.resultText
                : `Target ${scorecard.target} · Need ${scorecard.requiredRuns} in ${scorecard.ballsRemaining} balls`}
            </p>
          )}

          <button
            type="button"
            onClick={onGoToPredict}
            className="mt-3.5 w-full rounded-lg py-2 text-xs font-bold transition hover:opacity-90"
            style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)' }}
          >
            Predict Next Over
          </button>
        </div>

        {/* Fan Poll */}
        <div
          className="rounded-xl border p-4"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink)' }}>
              Fan Poll
            </span>
            <span className="font-mono text-[10px]" style={{ color: 'var(--ink-muted)' }}>
              {totalVotes.toLocaleString()} votes
            </span>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--ink-secondary)' }}>
            Who takes this match?
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {(
              [
                { side: 'a' as const, label: analytics.battingTeam, pct: voteAPct },
                { side: 'b' as const, label: analytics.bowlingTeam, pct: voteBPct },
              ]
            ).map((opt) => (
              <button
                key={opt.side}
                type="button"
                onClick={() => castVote(opt.side, opt.label)}
                className="relative overflow-hidden rounded-lg border py-2 text-center text-xs font-bold transition active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--card-subtle)',
                  borderColor: userVote === opt.label ? 'var(--tab-accent)' : 'var(--card-border)',
                  color: 'var(--ink)',
                }}
              >
                {userVote && (
                  <span
                    className="absolute inset-y-0 left-0 opacity-20 transition-all duration-500"
                    style={{ width: `${opt.pct}%`, backgroundColor: 'var(--prob-a)' }}
                  />
                )}
                <span className="relative">
                  {opt.label}
                  {userVote ? ` ${opt.pct}%` : ''}
                </span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* RIGHT MAIN (8 cols): Animated Player Header Cards + Commentary Feed */}
      <div className="order-1 space-y-5 lg:order-2 lg:col-span-8">
        {/* Animated Active Players Header Card */}
        <div
          className="overflow-hidden rounded-xl border"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          {/* Animated subtle strike progress bar along top edge */}
          <div className="relative h-[3px] w-full overflow-hidden" style={{ backgroundColor: 'var(--line)' }}>
            <div
              className="animate-strike-shimmer absolute inset-y-0 left-0 w-2/5"
              style={{
                background: 'linear-gradient(90deg, transparent, var(--tab-accent), transparent)',
              }}
            />
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
            style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}
          >
            <span className="font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink)' }}>
              At the Crease
            </span>
            <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
              P&apos;ship{' '}
              <strong style={{ color: 'var(--ink)' }}>
                {analytics.partnershipRuns}({analytics.partnershipBalls})
              </strong>
              <span className="mx-2 opacity-40">·</span>
              Last 5{' '}
              <strong style={{ color: 'var(--ink)' }}>
                {analytics.last5OversRuns}/{analytics.last5OversWickets}
              </strong>
            </span>
          </div>

          {/* Animated 3-Player Strip */}
          <div className="grid grid-cols-1 divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0" style={{ borderColor: 'var(--line)' }}>
            {[striker, nonStriker].map((batter, idx) => {
              if (!batter) {
                return (
                  <div key={idx} className="flex items-center gap-3 p-4 opacity-50">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold"
                      style={{ backgroundColor: 'var(--card-subtle)', color: 'var(--ink-muted)' }}
                    >
                      —
                    </span>
                    <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                      Waiting…
                    </span>
                  </div>
                );
              }
              const isStrike = batter.isOnStrike;
              const bio = getPlayerBio(batter.name);
              return (
                <button
                  key={batter.name}
                  type="button"
                  onClick={() => onSelectPlayer(batter.name)}
                  className="animate-player-slide group flex flex-col justify-center p-4 text-left transition hover:bg-[var(--card-subtle)]"
                  style={{ borderColor: 'var(--line)' }}
                >
                  <div className="flex flex-col items-center text-center">
                    <PlayerJersey
                      playerName={batter.name}
                      teamShort={bio.teamShort !== 'XI' ? bio.teamShort : activeInn?.battingShortName}
                      jerseyNumber={bio.jersey}
                      size="md"
                      isActive={isStrike}
                    />
                    <div className="mt-1.5 flex items-center justify-center gap-1.5">
                      <span className="truncate text-[13.5px] font-semibold" style={{ color: 'var(--ink)' }}>
                        {batter.name.split(' ').slice(-1)[0]}
                      </span>
                      {isStrike && (
                        <span
                          className="rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase"
                          style={{ backgroundColor: 'var(--tab-accent)', color: '#FFFFFF' }}
                        >
                          Strike
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-baseline justify-center gap-1 font-mono tabular-nums">
                      <span
                        key={`${batter.name}-${batter.runs}`}
                        className="animate-digit-flip text-[20px] font-bold leading-tight"
                        style={{ color: 'var(--ink)' }}
                      >
                        {batter.runs}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                        ({batter.balls})
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t pt-2 font-mono text-[10px] tabular-nums" style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}>
                    <span>4s: <strong style={{ color: 'var(--ink-secondary)' }}>{batter.fours}</strong></span>
                    <span>6s: <strong style={{ color: 'var(--ink-secondary)' }}>{batter.sixes}</strong></span>
                    <span>SR: <strong style={{ color: 'var(--ink-secondary)' }}>{batter.strikeRate.toFixed(0)}</strong></span>
                  </div>
                </button>
              );
            })}

            {/* Current Bowler Animated Card with team jersey */}
            <button
              type="button"
              disabled={!bowler}
              onClick={() => bowler && onSelectPlayer(bowler.name)}
              key={bowler?.name || 'no-bowler'}
              className="animate-player-slide group flex flex-col justify-center p-4 text-left transition hover:opacity-95 disabled:cursor-default"
              style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}
            >
              {bowler ? (
                <>
                  {(() => {
                    const bowlBio = getPlayerBio(bowler.name);
                    return (
                      <div className="flex flex-col items-center text-center">
                        <PlayerJersey
                          playerName={bowler.name}
                          teamShort={bowlBio.teamShort !== 'XI' ? bowlBio.teamShort : activeInn?.bowlingShortName}
                          jerseyNumber={bowlBio.jersey}
                          size="md"
                          isActive
                        />
                        <div className="mt-1.5 flex items-center justify-center gap-1.5">
                          <span className="truncate text-[13.5px] font-semibold" style={{ color: 'var(--ink)' }}>
                            {bowler.name.split(' ').slice(-1)[0]}
                          </span>
                          <span className="rounded bg-[#991B1B] px-1.5 py-px font-mono text-[9px] font-bold uppercase text-white">
                            Bowl
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-baseline justify-center gap-1 font-mono tabular-nums">
                          <span
                            key={`${bowler.name}-${bowler.wickets}-${bowler.runsConceded}`}
                            className="animate-digit-flip text-[20px] font-bold leading-tight"
                            style={{ color: 'var(--ink)' }}
                          >
                            {bowler.wickets}-{bowler.runsConceded}
                          </span>
                          <span className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                            ({bowler.overs})
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                  <div className="mt-2.5 flex items-center justify-between border-t pt-2 font-mono text-[10px] tabular-nums" style={{ borderColor: 'var(--card-border)', color: 'var(--ink-muted)' }}>
                    <span>M: <strong style={{ color: 'var(--ink-secondary)' }}>{bowler.maidens}</strong></span>
                    <span>Econ: <strong style={{ color: 'var(--ink-secondary)' }}>{bowler.economy.toFixed(1)}</strong></span>
                  </div>
                </>
              ) : (
                <span className="text-center text-xs" style={{ color: 'var(--ink-muted)' }}>
                  Waiting for bowler…
                </span>
              )}
            </button>
          </div>

          {analytics.lastWicketText && (
            <div className="border-t px-4 py-2 text-[11px]" style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}>
              Last wicket:{' '}
              <button
                type="button"
                onClick={() => {
                  const lastFow = activeInn?.fallOfWickets[activeInn.fallOfWickets.length - 1];
                  if (lastFow) onSelectPlayer(lastFow.batter);
                }}
                className="font-medium underline-offset-2 hover:underline"
                style={{ color: 'var(--link)' }}
              >
                {analytics.lastWicketText}
              </button>
            </div>
          )}
        </div>

        {/* G2 Innings Summary */}
        {latestSummary && (
          <div
            className="animate-callout rounded-xl border p-4"
            style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--tab-accent)' }}>
                Innings {latestSummary.innings} Summary
              </span>
              <button type="button" onClick={onDismissSummary} className="text-xs font-medium" style={{ color: 'var(--ink-muted)' }}>
                Dismiss
              </button>
            </div>
            <p className="mt-1 font-display text-xl font-bold" style={{ color: 'var(--ink)' }}>
              {latestSummary.headline}
            </p>
            <ul className="mt-2 space-y-1 text-[13px]" style={{ color: 'var(--ink-secondary)' }}>
              {latestSummary.highlights.map((h, i) => (
                <li key={i}>— {h}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Ball-by-Ball Commentary Card (current cycle only!) */}
        <div
          className="rounded-xl border p-4 sm:p-5"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <BallFeed balls={cycleBalls} loading={loading} onSelectPlayer={onSelectPlayer} />
        </div>
      </div>
    </div>
  );
}
