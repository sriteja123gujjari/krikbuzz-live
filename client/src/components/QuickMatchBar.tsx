'use client';

import type { ExternalMatch, ExternalSource, Match } from '@/lib/types';

export type SelectedMatchRef =
  | { kind: 'internal'; id: string }
  | { kind: 'external'; id: string };

interface QuickMatchBarProps {
  internalMatches: Match[];
  externalMatches: ExternalMatch[];
  externalSource: ExternalSource | null;
  externalNote?: string;
  selected: SelectedMatchRef;
  onSelect: (ref: SelectedMatchRef) => void;
  onRefreshExternal: () => void;
  refreshingExternal?: boolean;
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

function TeamBadge({ shortName, img }: { shortName: string; img?: string }) {
  const local = getLocalFlag(shortName);
  const src = local || img;
  if (src) {
    return (
      <img
        src={src}
        alt=""
        className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-black/15"
      />
    );
  }
  return (
    <span
      className="inline-flex h-3.5 min-w-[18px] items-center justify-center rounded-[2px] px-0.5 font-mono text-[8px] font-bold"
      style={{ backgroundColor: 'var(--card-subtle)', color: 'var(--ink-secondary)' }}
    >
      {shortName.slice(0, 3)}
    </span>
  );
}

function statusDotColor(status: Match['status']): string {
  if (status === 'live') return '#DC2626';
  if (status === 'innings_break') return '#D97706';
  if (status === 'upcoming') return '#2563EB';
  return '#6B7280';
}

export function QuickMatchBar({
  internalMatches,
  externalMatches,
  externalSource,
  externalNote,
  selected,
  onSelect,
  onRefreshExternal,
  refreshingExternal,
}: QuickMatchBarProps) {
  const sourceLabel =
    externalSource === 'cricketdata' || externalSource === 'cache'
      ? 'Live Feed'
      : 'Real Fixtures';

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-3 sm:px-6">
      <div className="flex items-center gap-2 overflow-x-auto pb-1.5" aria-label="Quick match switcher">
        {/* Internal Interactive Matches */}
        {internalMatches.map((m) => {
          const active = selected.kind === 'internal' && selected.id === m.id;
          const sc = m.scorecard;
          const activeInn =
            sc?.innings?.find((i) => i.innings === sc.currentInnings) || sc?.innings?.[0];
          const t1 = activeInn?.battingShortName || m.teamA.shortName;
          const t2 = activeInn?.bowlingShortName || m.teamB.shortName;
          const scoreText =
            activeInn && activeInn.legalBalls > 0
              ? `${activeInn.runs}-${activeInn.wickets} (${activeInn.overs})`
              : m.status === 'upcoming'
                ? 'Upcoming'
                : 'Live';

          return (
            <button
              key={`int-${m.id}`}
              type="button"
              onClick={() => onSelect({ kind: 'internal', id: m.id })}
              className="group flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]"
              style={{
                backgroundColor: active ? 'var(--band-bg)' : 'var(--card-bg)',
                borderColor: active ? 'var(--tab-accent)' : 'var(--card-border)',
                color: active ? 'var(--band-text)' : 'var(--ink)',
              }}
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusDotColor(m.status) }}
                  />
                  <span style={{ color: active ? 'var(--band-muted)' : 'var(--ink-muted)' }}>
                    {m.format}
                  </span>
                  {m.id === 'demo' && (
                    <span
                      className="rounded px-1 py-px font-mono text-[9px] font-bold"
                      style={{
                        backgroundColor: active ? 'rgba(20,184,166,0.22)' : 'var(--card-subtle)',
                        color: active ? '#5EEAD4' : 'var(--tab-accent)',
                      }}
                    >
                      WS
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold">
                  <TeamBadge shortName={t1} />
                  <span>{t1}</span>
                  <span className="font-mono text-[11px] font-bold tabular-nums opacity-90">
                    {scoreText}
                  </span>
                  <span className="text-[10px] opacity-60">vs</span>
                  <span>{t2}</span>
                </div>
              </div>
            </button>
          );
        })}

        {externalMatches.length > 0 && (
          <div
            aria-hidden="true"
            className="mx-1 h-8 w-px shrink-0"
            style={{ backgroundColor: 'var(--card-border)' }}
          />
        )}

        {/* Real / External Ongoing Matches */}
        {externalMatches.map((em) => {
          const active = selected.kind === 'external' && selected.id === em.id;
          const latestScore = em.scores[em.scores.length - 1];
          const scoreText = latestScore
            ? `${latestScore.runs}-${latestScore.wickets}${latestScore.overs > 0 ? ` (${latestScore.overs})` : ''}`
            : em.status === 'upcoming'
              ? 'Upcoming'
              : 'Live';

          return (
            <button
              key={`ext-${em.id}`}
              type="button"
              onClick={() => onSelect({ kind: 'external', id: em.id })}
              className="flex shrink-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]"
              style={{
                backgroundColor: active ? 'var(--band-bg)' : 'var(--card-bg)',
                borderColor: active ? 'var(--tab-accent)' : 'var(--card-border)',
                color: active ? 'var(--band-text)' : 'var(--ink)',
              }}
            >
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: statusDotColor(em.status) }}
                  />
                  <span style={{ color: active ? 'var(--band-muted)' : 'var(--ink-muted)' }}>
                    {em.format}
                  </span>
                  <span
                    className="rounded px-1 py-px font-mono text-[9px] font-bold"
                    style={{
                      backgroundColor: active ? 'rgba(234,179,8,0.22)' : 'var(--card-subtle)',
                      color: active ? '#FDE047' : 'var(--ink-secondary)',
                    }}
                  >
                    REAL
                  </span>
                </div>
                <div className="flex items-center gap-1.5 whitespace-nowrap text-[12px] font-semibold">
                  <TeamBadge shortName={em.teams[0].shortName} img={em.teams[0].img} />
                  <span>
                    {em.teams[0].shortName} v {em.teams[1].shortName}
                  </span>
                  <span className="font-mono text-[11px] font-bold tabular-nums opacity-90">
                    {scoreText}
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {/* Refresh external feed chip */}
        <button
          type="button"
          onClick={onRefreshExternal}
          disabled={refreshingExternal}
          title={externalNote || `${sourceLabel} — click to refresh`}
          className="shrink-0 rounded-xl border px-2.5 py-2 font-mono text-[10px] font-semibold transition hover:opacity-85 disabled:opacity-50"
          style={{
            backgroundColor: 'var(--card-bg)',
            borderColor: 'var(--card-border)',
            color: 'var(--ink-muted)',
          }}
        >
          {refreshingExternal ? '…' : `↻ ${sourceLabel}`}
        </button>
      </div>
    </div>
  );
}
