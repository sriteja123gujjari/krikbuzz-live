import type { Ball, InningsScorecard, Match, MatchScorecard } from './types';

export interface LiveAnalytics {
  battingTeam: string;
  bowlingTeam: string;
  battingWinPct: number;
  bowlingWinPct: number;
  partnershipRuns: number;
  partnershipBalls: number;
  last5OversRuns: number;
  last5OversWickets: number;
  projectedAtCurrent: number;
  projectedAt10: number;
  projectedAt12: number;
  recentOvers: Array<{
    over: number;
    runs: number;
    wickets: number;
    events: string[];
  }>;
  lastWicketText: string | null;
  dotBallPct: number;
}

/**
 * Computes honest, deterministic live analytics strictly from the match scorecard
 * and recorded deliveries (win probability, current partnership, projections, last 5 overs).
 */
export function computeLiveAnalytics(
  match: Match,
  scorecard: MatchScorecard,
  balls: Ball[]
): LiveAnalytics {
  const activeInn: InningsScorecard | undefined =
    scorecard.innings.find((i) => i.innings === scorecard.currentInnings) || scorecard.innings[0];

  const battingTeam = activeInn?.battingShortName || match.teamA.shortName;
  const bowlingTeam = activeInn?.bowlingShortName || match.teamB.shortName;
  const maxBalls = match.maxOvers * 6;

  if (!activeInn) {
    return {
      battingTeam,
      bowlingTeam,
      battingWinPct: 50,
      bowlingWinPct: 50,
      partnershipRuns: 0,
      partnershipBalls: 0,
      last5OversRuns: 0,
      last5OversWickets: 0,
      projectedAtCurrent: 0,
      projectedAt10: 0,
      projectedAt12: 0,
      recentOvers: [],
      lastWicketText: null,
      dotBallPct: 0,
    };
  }

  // Partnership runs & balls since last wicket in this innings (current cycle only!)
  const innBalls = balls.filter(
    (b) => b.cycle === scorecard.cycle && b.innings === activeInn.innings
  );
  let lastWicketIdx = -1;
  for (let i = innBalls.length - 1; i >= 0; i--) {
    if (innBalls[i].isWicket) {
      lastWicketIdx = i;
      break;
    }
  }
  const pBalls = lastWicketIdx >= 0 ? innBalls.slice(lastWicketIdx + 1) : innBalls;
  const partnershipRuns = pBalls.reduce((acc, b) => acc + b.totalRuns, 0);
  const partnershipBalls = pBalls.filter((b) => b.isLegal).length;

  // Dot ball percentage (legal balls only)
  const legalInnBalls = innBalls.filter((b) => b.isLegal);
  const dotCount = legalInnBalls.filter((b) => b.totalRuns === 0 && !b.isWicket).length;
  const dotBallPct =
    legalInnBalls.length > 0 ? Math.round((dotCount / legalInnBalls.length) * 100) : 0;

  // Last 5 overs window (up to 30 legal balls)
  const last30LegalStart = Math.max(0, activeInn.legalBalls - 30);
  const last5Slice = innBalls.filter((b) => b.legalBallIndex > last30LegalStart);
  const last5OversRuns = last5Slice.reduce((acc, b) => acc + b.totalRuns, 0);
  const last5OversWickets = last5Slice.filter((b) => b.isWicket).length;

  // Projected scores (1st innings)
  const oversRemaining = Math.max(0, (maxBalls - activeInn.legalBalls) / 6);
  const crr = activeInn.runRate > 0 ? activeInn.runRate : 7.5;
  const projectedAtCurrent = Math.round(activeInn.runs + oversRemaining * crr);
  const projectedAt10 = Math.round(activeInn.runs + oversRemaining * 10);
  const projectedAt12 = Math.round(activeInn.runs + oversRemaining * 12);

  // Recent 3 overs strip
  const recentOvers = activeInn.oversList.slice(-3).map((o) => ({
    over: o.over,
    runs: o.runs,
    wickets: o.wickets,
    events: o.events,
  }));

  // Last wicket short label
  const lastFow =
    activeInn.fallOfWickets.length > 0
      ? activeInn.fallOfWickets[activeInn.fallOfWickets.length - 1]
      : null;
  const lastWicketText = lastFow
    ? `${lastFow.batter.split(' ').slice(-1)[0]} at ${lastFow.score}/${lastFow.wicketNumber} (${lastFow.overs})`
    : null;

  // Transparent heuristic Win Probability (strictly derived from live score state)
  let battingWinPct = 50;
  if (scorecard.status === 'completed' && scorecard.resultText) {
    if (scorecard.resultText.startsWith(battingTeam)) {
      battingWinPct = 100;
    } else if (scorecard.resultText.startsWith(bowlingTeam)) {
      battingWinPct = 0;
    } else {
      battingWinPct = 50;
    }
  } else if (scorecard.currentInnings === 2 && scorecard.target !== null) {
    const req = scorecard.requiredRuns ?? 0;
    const remBalls = Math.max(1, scorecard.ballsRemaining ?? 1);
    const rrr = (req / remBalls) * 6;
    const wktsInHand = 10 - activeInn.wickets;
    const advantage = (8.8 - rrr) * 0.42 + (wktsInHand - 5) * 0.28 + (activeInn.runRate - rrr) * 0.2;
    const sig = 1 / (1 + Math.exp(-advantage));
    battingWinPct = Math.min(98, Math.max(2, Math.round(sig * 100)));
  } else {
    const parProj = 165;
    const wktsFactor = (activeInn.wickets - Math.max(0, (activeInn.legalBalls / 120) * 6)) * -6;
    const raw = 50 + (projectedAtCurrent - parProj) * 0.55 + wktsFactor;
    battingWinPct = Math.min(92, Math.max(12, Math.round(raw)));
  }

  return {
    battingTeam,
    bowlingTeam,
    battingWinPct,
    bowlingWinPct: 100 - battingWinPct,
    partnershipRuns,
    partnershipBalls,
    last5OversRuns,
    last5OversWickets,
    projectedAtCurrent,
    projectedAt10,
    projectedAt12,
    recentOvers,
    lastWicketText,
    dotBallPct,
  };
}
