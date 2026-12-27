'use client';

import type { ExternalMatch, ExternalSource } from '@/lib/types';

interface ExternalMatchViewProps {
  match: ExternalMatch;
  source: ExternalSource | null;
  note?: string;
  loading?: boolean;
  onRefresh: () => void;
  onBackToDemo: () => void;
}

function getLocalFlag(shortName: string): string | null {
  switch (shortName.toUpperCase()) {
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

function TeamFlag({ shortName, img }: { shortName: string; img?: string }) {
  const src = getLocalFlag(shortName) || img;
  if (src) {
    return (
      <img
        src={src}
        alt={`${shortName} flag`}
        className="h-9 w-12 shrink-0 rounded-[4px] object-cover ring-1 ring-white/25"
      />
    );
  }
  return (
    <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-[4px] bg-white/10 font-mono text-xs font-bold text-white ring-1 ring-white/20">
      {shortName.slice(0, 3)}
    </div>
  );
}

export function ExternalMatchView({
  match,
  source,
  note,
  loading,
  onRefresh,
  onBackToDemo,
}: ExternalMatchViewProps) {
  const primaryScore = match.scores[match.scores.length - 1];
  const statusLabel =
    match.status === 'live'
      ? 'LIVE'
      : match.status === 'innings_break'
        ? 'BREAK'
        : match.status === 'completed'
          ? 'RESULT'
          : 'UPCOMING';

  const sourceBadge =
    source === 'cricketdata' || source === 'cache'
      ? 'CricketData Free API'
      : 'Curated Snapshot (Dec 27, 2026)';

  return (
    <div className="space-y-6">
      {/* Same Dark Broadcast Hero Band Style */}
      <section
        aria-label="External match scoreboard"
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
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium"
            style={{ color: 'var(--band-muted)' }}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                {match.format}
              </span>
              <span>{match.name}</span>
              <span className="hidden sm:inline">· {match.venue}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded border border-amber-400/30 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                {sourceBadge}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12">
            {/* Teams & Score */}
            <div className="flex flex-wrap items-center gap-4 md:col-span-6">
              <TeamFlag shortName={match.teams[0].shortName} img={match.teams[0].img} />
              <div>
                <div className="text-xs font-semibold tracking-wider" style={{ color: 'var(--band-muted)' }}>
                  {match.teams[0].name} vs {match.teams[1].name}
                </div>
                {primaryScore ? (
                  <div className="flex items-baseline gap-2">
                    <span
                      className="font-display text-[40px] font-bold leading-none tabular-nums sm:text-[46px]"
                      style={{ color: 'var(--score-accent)' }}
                    >
                      {primaryScore.runs}-{primaryScore.wickets}
                    </span>
                    {primaryScore.overs > 0 && (
                      <span className="font-mono text-sm tabular-nums" style={{ color: 'var(--band-muted)' }}>
                        ({primaryScore.overs})
                      </span>
                    )}
                  </div>
                ) : (
                  <div
                    className="font-display text-[32px] font-bold leading-none"
                    style={{ color: 'var(--score-accent)' }}
                  >
                    {statusLabel}
                  </div>
                )}
              </div>
            </div>

            {/* Status Text */}
            <div className="flex flex-col gap-1 md:col-span-6 md:items-end md:text-right">
              <span
                className="font-mono text-xs font-bold uppercase tracking-wider"
                style={{ color: match.status === 'live' ? '#FF6B6B' : '#EAB308' }}
              >
                {statusLabel}
              </span>
              <p className="text-sm font-semibold text-white">{match.statusText}</p>
              {match.date && (
                <span className="font-mono text-[11px]" style={{ color: 'var(--band-muted)' }}>
                  {match.date}
                </span>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <p className="text-xs" style={{ color: 'var(--band-muted)' }}>
              External matches show read-only live scores. Predictions, fan chat, Ask Match, and WebSocket replay run on the interactive Demo match.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
              >
                {loading ? 'Refreshing…' : '↻ Refresh Score'}
              </button>
              <button
                type="button"
                onClick={onBackToDemo}
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:opacity-90"
                style={{
                  backgroundColor: 'var(--tab-accent)',
                  color: '#FFFFFF',
                }}
              >
                Back to Demo Live
              </button>
            </div>
          </div>
        </div>
      </section>

      {note && (
        <div
          className="rounded-xl border px-4 py-3 text-xs"
          style={{
            backgroundColor: 'var(--card-subtle)',
            borderColor: 'var(--card-border)',
            color: 'var(--ink-secondary)',
          }}
        >
          {note}
        </div>
      )}

      {/* Innings breakdown cards */}
      <div className="grid gap-4 md:grid-cols-2">
        <div
          className="rounded-xl border p-5"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            Innings Scores
          </h3>
          {match.scores.length === 0 ? (
            <p className="mt-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
              No innings score recorded yet from the upstream feed.
            </p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {match.scores.map((sc, idx) => (
                <div
                  key={`${sc.inning}-${idx}`}
                  className="flex items-center justify-between rounded-lg border px-3.5 py-2.5"
                  style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}
                >
                  <span className="text-sm font-medium" style={{ color: 'var(--ink)' }}>
                    {sc.inning}
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                    {sc.runs}-{sc.wickets}
                    {sc.overs > 0 && (
                      <span className="ml-1.5 text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                        ({sc.overs} ov)
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className="rounded-xl border p-5"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
        >
          <h3 className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>
            Match Info
          </h3>
          <dl className="mt-3 space-y-2 text-xs">
            <div className="flex justify-between gap-4 border-b pb-2" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--ink-muted)' }}>Fixture</dt>
              <dd className="text-right font-medium" style={{ color: 'var(--ink)' }}>{match.name}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b pb-2" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--ink-muted)' }}>Venue</dt>
              <dd className="text-right font-medium" style={{ color: 'var(--ink)' }}>{match.venue}</dd>
            </div>
            <div className="flex justify-between gap-4 border-b pb-2" style={{ borderColor: 'var(--line)' }}>
              <dt style={{ color: 'var(--ink-muted)' }}>Format</dt>
              <dd className="font-mono font-semibold" style={{ color: 'var(--ink)' }}>{match.format}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt style={{ color: 'var(--ink-muted)' }}>Status</dt>
              <dd className="text-right font-medium" style={{ color: 'var(--ink)' }}>{match.statusText}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Detailed Scorecard (when provided by API or snapshot) */}
      {match.scorecard && match.scorecard.length > 0 && (
        <div className="space-y-4">
          {match.scorecard.map((inn, idx) => (
            <div
              key={`${inn.inning}-${idx}`}
              className="overflow-hidden rounded-xl border"
              style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
            >
              <div
                className="border-b px-5 py-3 text-sm font-semibold"
                style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink)' }}
              >
                {inn.inning}
              </div>

              {inn.batters.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}>
                        <th className="px-4 py-2.5 font-semibold">Batter</th>
                        <th className="px-3 py-2.5 font-semibold">Status</th>
                        <th className="px-3 py-2.5 text-right font-semibold">R</th>
                        <th className="px-3 py-2.5 text-right font-semibold">B</th>
                        <th className="px-3 py-2.5 text-right font-semibold">4s</th>
                        <th className="px-3 py-2.5 text-right font-semibold">6s</th>
                        <th className="px-4 py-2.5 text-right font-semibold">SR</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inn.batters.map((b, bi) => (
                        <tr key={`${b.name}-${bi}`} className="border-b last:border-b-0" style={{ borderColor: 'var(--line)' }}>
                          <td className="px-4 py-2.5 font-semibold" style={{ color: 'var(--ink)' }}>{b.name}</td>
                          <td className="px-3 py-2.5" style={{ color: 'var(--ink-muted)' }}>{b.dismissal}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{b.runs}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.balls}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.fours}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.sixes}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.strikeRate.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {inn.bowlers.length > 0 && (
                <div className="overflow-x-auto border-t" style={{ borderColor: 'var(--card-border)' }}>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}>
                        <th className="px-4 py-2.5 font-semibold">Bowler</th>
                        <th className="px-3 py-2.5 text-right font-semibold">O</th>
                        <th className="px-3 py-2.5 text-right font-semibold">M</th>
                        <th className="px-3 py-2.5 text-right font-semibold">R</th>
                        <th className="px-3 py-2.5 text-right font-semibold">W</th>
                        <th className="px-4 py-2.5 text-right font-semibold">ECO</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inn.bowlers.map((bw, bwi) => (
                        <tr key={`${bw.name}-${bwi}`} className="border-b last:border-b-0" style={{ borderColor: 'var(--line)' }}>
                          <td className="px-4 py-2.5 font-semibold" style={{ color: 'var(--ink)' }}>{bw.name}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{bw.overs}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{bw.maidens}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{bw.runs}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{bw.wickets}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{bw.economy.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
