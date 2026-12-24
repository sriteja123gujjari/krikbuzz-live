'use client';

import type { Match, MatchScorecard } from '@/lib/types';

interface ManhattanChartProps {
  match: Match;
  scorecard: MatchScorecard;
}

export function ManhattanChart({ match, scorecard }: ManhattanChartProps) {
  const inn1 = scorecard.innings[0];
  const inn2 = scorecard.innings[1];
  const activeInn = inn2 && scorecard.currentInnings === 2 ? inn2 : inn1;

  if (!activeInn || activeInn.oversList.length === 0) {
    return (
      <div className="rounded-xl border p-8 text-center text-sm" style={{ borderColor: 'var(--card-border)', color: 'var(--ink-muted)' }}>
        Graphs appear after the first over starts.
      </div>
    );
  }

  const maxRunsInOver = Math.max(14, ...scorecard.innings.flatMap((i) => i.oversList.map((o) => o.runs)));
  const oversCount = Math.max(activeInn.oversList.length, 6);
  const barSlots = Array.from({ length: Math.min(match.maxOvers, oversCount) }, (_, idx) => {
    const ovNum = idx + 1;
    return activeInn.oversList.find((o) => o.over === ovNum) || null;
  });

  const buildWorm = (inn: typeof inn1) => {
    if (!inn) return [];
    let total = 0;
    return [{ over: 0, runs: 0 }, ...inn.oversList.map((o) => { total += o.runs; return { over: o.over, runs: total }; })];
  };

  const w1 = buildWorm(inn1);
  const w2 = buildWorm(inn2);
  const maxWormRuns = Math.max(20, w1.length ? w1[w1.length - 1].runs : 0, w2.length ? w2[w2.length - 1].runs : 0);
  const maxWormOvers = Math.max(4, inn1?.oversList.length || 0, inn2?.oversList.length || 0);

  const svgW = 360;
  const svgH = 115;
  const padX = 28;
  const padY = 12;
  const toX = (ov: number) => padX + (ov / maxWormOvers) * (svgW - padX - 8);
  const toY = (runs: number) => svgH - padY - (runs / maxWormRuns) * (svgH - padY * 2);
  const toPath = (pts: Array<{ over: number; runs: number }>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.over).toFixed(1)} ${toY(p.runs).toFixed(1)}`).join(' ');

  const boundaryRuns = activeInn.fours * 4 + activeInn.sixes * 6;
  const extraRuns = activeInn.extras.total;
  const runningRuns = Math.max(0, activeInn.runs - boundaryRuns - extraRuns);
  const denom = Math.max(1, activeInn.runs);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>
            Runs per Over · {activeInn.battingShortName}
          </h3>
          <span className="font-mono text-xs font-semibold tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            {activeInn.runs}-{activeInn.wickets} ({activeInn.overs})
          </span>
        </div>

        <div className="relative h-44 overflow-x-auto pt-5 pb-6">
          <div className="pointer-events-none absolute inset-x-0 top-5 bottom-6 flex flex-col justify-between">
            {[maxRunsInOver, Math.round(maxRunsInOver / 2), 0].map((v) => (
              <div key={v} className="flex items-center gap-2">
                <span className="w-5 text-right font-mono text-[9px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>{v}</span>
                <div className="h-px flex-1 border-t border-dashed" style={{ borderColor: 'var(--line)' }} />
              </div>
            ))}
          </div>

          <div className="relative ml-7 flex h-full items-end gap-2 pr-2">
            {barSlots.map((ov, idx) => {
              const ovNum = idx + 1;
              const pct = ov ? Math.max(4, (ov.runs / maxRunsInOver) * 100) : 0;
              return (
                <div key={ovNum} className="relative flex h-full min-w-[24px] flex-1 flex-col items-center justify-end">
                  {ov ? (
                    <>
                      {ov.wickets > 0 && (
                        <div className="mb-1 flex gap-0.5">
                          {Array.from({ length: Math.min(3, ov.wickets) }).map((_, wi) => (
                            <span key={wi} className="h-2 w-2 rounded-full bg-[#991B1B]" />
                          ))}
                        </div>
                      )}
                      <span className="mb-0.5 font-mono text-[9px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>{ov.runs}</span>
                      <div
                        className="animate-bar-rise w-full max-w-[28px] rounded-t-[3px]"
                        style={{
                          height: `${pct}%`,
                          backgroundColor: ov.wickets > 0 ? '#991B1B' : 'var(--prob-a)',
                          opacity: ov.isComplete ? 1 : 0.65,
                        }}
                      />
                    </>
                  ) : (
                    <div className="h-[2px] w-full max-w-[24px]" style={{ backgroundColor: 'var(--line)' }} />
                  )}
                  <span className="absolute -bottom-5 font-mono text-[9px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>{ovNum}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>Worm Comparison</h3>
            <div className="flex items-center gap-3 font-mono text-[11px] font-semibold">
              {inn1 && <span style={{ color: 'var(--ink)' }}>{inn1.battingShortName}</span>}
              {inn2 && w2.length > 1 && <span style={{ color: 'var(--ink-muted)' }}>{inn2.battingShortName}</span>}
            </div>
          </div>
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="h-32 w-full overflow-visible">
            {[0, 0.5, 1].map((f) => {
              const val = Math.round(maxWormRuns * f);
              const y = toY(val);
              return (
                <g key={f}>
                  <line x1={padX} x2={svgW - 8} y1={y} y2={y} stroke="var(--line)" strokeDasharray="3 3" />
                  <text x={padX - 6} y={y + 3} textAnchor="end" fill="var(--ink-muted)" fontSize="8.5" fontFamily="var(--font-mono)">{val}</text>
                </g>
              );
            })}
            {w1.length > 1 && <path d={toPath(w1)} fill="none" stroke="var(--prob-a)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />}
            {w2.length > 1 && <path d={toPath(w2)} fill="none" stroke="#991B1B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />}
          </svg>
        </div>

        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
          <div className="mb-2 flex items-center justify-between text-[13px]">
            <span className="font-semibold" style={{ color: 'var(--ink)' }}>Scoring Mix · {activeInn.battingShortName}</span>
            <span className="font-mono text-[11px] tabular-nums" style={{ color: 'var(--ink-muted)' }}>{activeInn.fours}×4 · {activeInn.sixes}×6</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--prob-b)' }}>
            <div className="h-full bg-[#1D8EA8]" style={{ width: `${(activeInn.fours * 4 * 100) / denom}%` }} />
            <div className="h-full bg-[#B45309]" style={{ width: `${(activeInn.sixes * 6 * 100) / denom}%` }} />
            <div className="h-full" style={{ width: `${(runningRuns * 100) / denom}%`, backgroundColor: 'var(--prob-a)' }} />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-4 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>
            <span>4s: {activeInn.fours * 4}</span>
            <span>6s: {activeInn.sixes * 6}</span>
            <span>Running: {runningRuns}</span>
            <span>Extras: {extraRuns}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
