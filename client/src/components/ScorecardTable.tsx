'use client';

import { useState } from 'react';
import type { MatchScorecard } from '@/lib/types';

interface ScorecardTableProps {
  scorecard: MatchScorecard;
  onSelectPlayer?: (name: string) => void;
}

export function ScorecardTable({ scorecard, onSelectPlayer }: ScorecardTableProps) {
  const [selectedInn, setSelectedInn] = useState<number>(scorecard.currentInnings || 1);
  const inn = scorecard.innings.find((i) => i.innings === selectedInn) || scorecard.innings[0];

  if (!inn) {
    return (
      <div className="rounded-xl border p-8 text-center text-sm" style={{ borderColor: 'var(--card-border)', color: 'var(--ink-muted)' }}>
        Scorecard updates once play begins.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {scorecard.innings.length > 1 && (
        <div className="flex gap-2">
          {scorecard.innings.map((i) => {
            const active = inn.innings === i.innings;
            return (
              <button
                key={i.innings}
                type="button"
                onClick={() => setSelectedInn(i.innings)}
                className="rounded-full border px-4 py-1.5 text-[13px] font-semibold transition"
                style={{
                  backgroundColor: active ? 'var(--btn-primary-bg)' : 'transparent',
                  color: active ? 'var(--btn-primary-text)' : 'var(--ink-secondary)',
                  borderColor: active ? 'var(--btn-primary-bg)' : 'var(--card-border)',
                }}
              >
                {i.battingShortName} {i.runs}-{i.wickets} ({i.overs})
              </button>
            );
          })}
        </div>
      )}

      {/* Batting */}
      <div className="overflow-x-auto rounded-xl border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
        <div className="flex items-center justify-between border-b px-5 py-3" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}>
          <span className="text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>{inn.battingTeam} Batting</span>
          <span className="font-mono text-[13px] font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{inn.runs}-{inn.wickets} ({inn.overs})</span>
        </div>
        <table className="w-full min-w-[440px] text-left text-[13px]">
          <thead className="border-b text-[11px] uppercase tracking-[0.06em]" style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}>
            <tr>
              <th className="px-5 py-2.5">Batter</th>
              <th className="px-2 py-2.5 text-right">R</th>
              <th className="px-2 py-2.5 text-right">B</th>
              <th className="px-2 py-2.5 text-right">4s</th>
              <th className="px-2 py-2.5 text-right">6s</th>
              <th className="px-5 py-2.5 text-right">SR</th>
            </tr>
          </thead>
          <tbody>
            {inn.batters.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-6 text-center" style={{ color: 'var(--ink-muted)' }}>No batters yet.</td></tr>
            ) : inn.batters.map((b) => (
              <tr key={b.name} className="border-t" style={{ borderColor: 'var(--line)' }}>
                <td className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectPlayer?.(b.name)}
                    className="text-left font-semibold underline-offset-2 hover:underline"
                    style={{ color: 'var(--link)' }}
                  >
                    {b.name}{b.isOnStrike && <span className="ml-1" style={{ color: 'var(--tab-accent)' }}>*</span>}
                  </button>
                  <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>{b.isOut ? b.dismissal : 'not out'}</div>
                </td>
                <td className="px-2 py-3 text-right font-mono font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{b.runs}</td>
                <td className="px-2 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>{b.balls}</td>
                <td className="px-2 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.fours}</td>
                <td className="px-2 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.sixes}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{b.strikeRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t text-[12px]" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--card-subtle)', color: 'var(--ink-secondary)' }}>
              <td className="px-5 py-2.5 font-semibold" style={{ color: 'var(--ink)' }}>Extras</td>
              <td colSpan={5} className="px-5 py-2.5 text-right font-mono tabular-nums">
                <strong style={{ color: 'var(--ink)' }}>{inn.extras.total}</strong> (WD {inn.extras.wides}, NB {inn.extras.noballs}, B {inn.extras.byes}, LB {inn.extras.legbyes})
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Bowling */}
      <div className="overflow-x-auto rounded-xl border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
        <div className="border-b px-5 py-3 text-[14px] font-semibold" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)', color: 'var(--ink)' }}>
          {inn.bowlingTeam} Bowling
        </div>
        <table className="w-full min-w-[380px] text-left text-[13px]">
          <thead className="border-b text-[11px] uppercase tracking-[0.06em]" style={{ borderColor: 'var(--line)', color: 'var(--ink-muted)' }}>
            <tr>
              <th className="px-5 py-2.5">Bowler</th>
              <th className="px-2 py-2.5 text-right">O</th>
              <th className="px-2 py-2.5 text-right">M</th>
              <th className="px-2 py-2.5 text-right">R</th>
              <th className="px-2 py-2.5 text-right">W</th>
              <th className="px-5 py-2.5 text-right">Econ</th>
            </tr>
          </thead>
          <tbody>
            {inn.bowlers.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-6 text-center" style={{ color: 'var(--ink-muted)' }}>No bowlers yet.</td></tr>
            ) : inn.bowlers.map((bw) => (
              <tr key={bw.name} className="border-t" style={{ borderColor: 'var(--line)' }}>
                <td className="px-5 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectPlayer?.(bw.name)}
                    className="text-left font-semibold underline-offset-2 hover:underline"
                    style={{ color: 'var(--link)' }}
                  >
                    {bw.name}
                  </button>
                </td>
                <td className="px-2 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>{bw.overs}</td>
                <td className="px-2 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>{bw.maidens}</td>
                <td className="px-2 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{bw.runsConceded}</td>
                <td className="px-2 py-3 text-right font-mono font-bold tabular-nums" style={{ color: 'var(--ink)' }}>{bw.wickets}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums" style={{ color: 'var(--ink-secondary)' }}>{bw.economy.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inn.partnerships && inn.partnerships.length > 0 && (
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
          <div className="mb-3 text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Partnerships</div>
          <div className="space-y-3">
            {(() => {
              const maxRuns = Math.max(1, ...inn.partnerships.map((p) => p.runs));
              return inn.partnerships.map((p, idx) => {
                const widthPct = Math.max(4, Math.round((p.runs / maxRuns) * 100));
                const label = `${p.batters[0].split(' ').slice(-1)[0]} & ${p.batters[1].split(' ').slice(-1)[0]}`;
                return (
                  <div key={`${label}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium" style={{ color: 'var(--ink)' }}>
                        {label}
                        {p.active && (
                          <span
                            className="ml-2 rounded px-1.5 py-px font-mono text-[9px] font-bold uppercase"
                            style={{ backgroundColor: 'var(--card-subtle)', color: 'var(--tab-accent)' }}
                          >
                            Active
                          </span>
                        )}
                      </span>
                      <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                        {p.runs}{' '}
                        <span className="font-normal" style={{ color: 'var(--ink-muted)' }}>
                          ({p.balls}b)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--line)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor: p.active ? 'var(--tab-accent)' : 'var(--ink-muted)',
                        }}
                      />
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      )}

      {inn.fallOfWickets.length > 0 && (
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
          <div className="mb-3 text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Fall of Wickets</div>
          <div className="flex flex-wrap gap-2">
            {inn.fallOfWickets.map((f) => (
              <button
                type="button"
                key={f.wicketNumber}
                onClick={() => onSelectPlayer?.(f.batter)}
                className="rounded-md border px-2.5 py-1 font-mono text-[11px] transition hover:opacity-80"
                style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink-secondary)' }}
              >
                <strong style={{ color: 'var(--ink)' }}>{f.score}-{f.wicketNumber}</strong> {f.batter.split(' ').slice(-1)[0]}, {f.overs}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
