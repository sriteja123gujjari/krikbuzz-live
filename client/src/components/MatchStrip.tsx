'use client';

import type { ExternalMatch, ExternalSource, Match } from '@/lib/types';

interface MatchStripProps {
  matches: Match[];
  externalMatches?: ExternalMatch[];
  externalSource?: ExternalSource | null;
  externalNote?: string;
  selectedMatchId: string;
  selectedExternalId?: string | null;
  onSelectMatch: (id: string) => void;
  onSelectExternal?: (id: string) => void;
  onRefreshExternal?: () => void;
  refreshingExternal?: boolean;
}

function getFlag(shortName: string): string | null {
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

export function MatchStrip({
  matches,
  externalMatches = [],
  externalSource = null,
  externalNote,
  selectedMatchId,
  selectedExternalId = null,
  onSelectMatch,
  onSelectExternal,
  onRefreshExternal,
  refreshingExternal,
}: MatchStripProps) {
  return (
    <div className="space-y-8">
      {externalMatches.length > 0 && onSelectExternal && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
                Current Real Matches
              </h2>
              <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
                {externalSource === 'cricketdata' || externalSource === 'cache'
                  ? 'Live scores synced via CricketData Free API'
                  : externalNote || 'Curated snapshot of ongoing matches'}
              </p>
            </div>
            {onRefreshExternal && (
              <button
                type="button"
                onClick={onRefreshExternal}
                disabled={refreshingExternal}
                className="rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-85 disabled:opacity-50"
                style={{
                  backgroundColor: 'var(--card-bg)',
                  borderColor: 'var(--card-border)',
                  color: 'var(--ink-secondary)',
                }}
              >
                {refreshingExternal ? 'Refreshing…' : '↻ Refresh'}
              </button>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
            {externalMatches.map((em) => {
              const active = selectedExternalId === em.id;
              const s1 = em.scores[0];
              const s2 = em.scores[1];
              const statusText =
                em.status === 'live'
                  ? 'LIVE'
                  : em.status === 'innings_break'
                    ? 'BREAK'
                    : em.status === 'completed'
                      ? 'RESULT'
                      : 'UPCOMING';
              const flag1 = getFlag(em.teams[0].shortName) || em.teams[0].img;
              const flag2 = getFlag(em.teams[1].shortName) || em.teams[1].img;

              return (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => onSelectExternal(em.id)}
                  className="rounded-xl border p-5 text-left transition hover:opacity-95 active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--card-bg)',
                    borderColor: active ? 'var(--ink)' : 'var(--card-border)',
                    borderWidth: active ? '2px' : '1px',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="truncate" style={{ color: 'var(--ink-muted)' }}>
                      {em.format} · {em.venue}
                    </span>
                    <span
                      className="shrink-0 font-mono uppercase"
                      style={{ color: em.status === 'live' ? '#C62828' : 'var(--ink-muted)' }}
                    >
                      {statusText}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
                        {flag1 && (
                          <img src={flag1} alt="" className="h-5 w-7 rounded-[3px] object-cover ring-1 ring-black/10" />
                        )}
                        {em.teams[0].name}
                      </span>
                      <span className="font-mono text-[15px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                        {s1 ? `${s1.runs}-${s1.wickets}` : '—'}{' '}
                        {s1 && s1.overs > 0 && (
                          <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                            ({s1.overs})
                          </span>
                        )}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                        {flag2 && (
                          <img src={flag2} alt="" className="h-5 w-7 rounded-[3px] object-cover ring-1 ring-black/10" />
                        )}
                        {em.teams[1].name}
                      </span>
                      <span className="font-mono text-[15px] font-bold tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                        {s2 ? `${s2.runs}-${s2.wickets}` : '—'}{' '}
                        {s2 && s2.overs > 0 && (
                          <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                            ({s2.overs})
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div
                    className="mt-4 flex items-center justify-between gap-2 border-t pt-3 text-[12px] font-medium"
                    style={{ borderColor: 'var(--line)', color: 'var(--ink-secondary)' }}
                  >
                    <span className="truncate">{em.statusText}</span>
                    <span className="shrink-0 font-semibold" style={{ color: 'var(--ink)' }}>
                      {active ? 'Viewing' : 'Open'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-[18px] font-semibold" style={{ color: 'var(--ink)' }}>
          Interactive Match Centres (WebSocket + AI)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
        {matches.map((m) => {
          const active = m.id === selectedMatchId;
          const sc = m.scorecard;
          const inn1 = sc?.innings?.[0];
          const inn2 = sc?.innings?.[1];
          const firstShort = inn1?.battingShortName || m.teamA.shortName;
          const secondShort = inn1?.bowlingShortName || m.teamB.shortName;

          const statusText =
            m.status === 'live'
              ? 'LIVE'
              : m.status === 'innings_break'
                ? 'BREAK'
                : m.status === 'completed'
                  ? 'RESULT'
                  : 'UPCOMING';

          return (
            <button
              key={m.id}
              type="button"
              onClick={() => onSelectMatch(m.id)}
              className="rounded-xl border p-5 text-left transition hover:opacity-95 active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--card-bg)',
                borderColor: active ? 'var(--ink)' : 'var(--card-border)',
                borderWidth: active ? '2px' : '1px',
              }}
            >
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span style={{ color: 'var(--ink-muted)' }}>
                  {m.format} · {m.venue}
                </span>
                <span
                  className="font-mono uppercase"
                  style={{
                    color: m.status === 'live' ? '#C62828' : 'var(--ink-muted)',
                  }}
                >
                  {statusText}
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
                    {getFlag(firstShort) && (
                      <img
                        src={getFlag(firstShort)!}
                        alt=""
                        className="h-5 w-7 rounded-[3px] object-cover ring-1 ring-black/10"
                      />
                    )}
                    {firstShort}
                  </span>
                  <span className="font-mono text-[15px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                    {inn1 ? `${inn1.runs}-${inn1.wickets}` : '—'}{' '}
                    {inn1 && inn1.legalBalls > 0 && (
                      <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                        ({inn1.overs})
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold" style={{ color: 'var(--ink-secondary)' }}>
                    {getFlag(secondShort) && (
                      <img
                        src={getFlag(secondShort)!}
                        alt=""
                        className="h-5 w-7 rounded-[3px] object-cover ring-1 ring-black/10"
                      />
                    )}
                    {secondShort}
                  </span>
                  <span className="font-mono text-[15px] font-bold tabular-nums" style={{ color: 'var(--ink-secondary)' }}>
                    {inn2 && inn2.legalBalls > 0 ? `${inn2.runs}-${inn2.wickets}` : '—'}{' '}
                    {inn2 && inn2.legalBalls > 0 && (
                      <span className="text-xs font-normal" style={{ color: 'var(--ink-muted)' }}>
                        ({inn2.overs})
                      </span>
                    )}
                  </span>
                </div>
              </div>

              <div
                className="mt-4 flex items-center justify-between border-t pt-3 text-[12px] font-medium"
                style={{ borderColor: 'var(--line)', color: 'var(--ink-secondary)' }}
              >
                <span>
                  {sc?.resultText
                    ? sc.resultText
                    : m.status === 'upcoming'
                      ? `${m.tossWinner} opt to ${m.tossDecision}`
                      : m.id === 'demo'
                        ? 'Auto live every ~2.8s'
                        : 'In progress'}
                </span>
                <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                  {active ? 'Viewing' : 'Open'}
                </span>
              </div>
            </button>
          );
        })}
        </div>
      </div>
    </div>
  );
}
