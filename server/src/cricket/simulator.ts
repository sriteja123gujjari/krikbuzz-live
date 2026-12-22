import crypto from 'node:crypto';
import type { Database } from '../db/index.js';
import type { Ball, ExtraType, InningsSummary, Match, MatchScorecard } from '../types.js';
import { computeMatchScorecard, getBattingAndBowlingTeams } from './engine.js';
import { scorePrediction } from './buckets.js';

export type ForcedOutcome = '0' | '1' | '2' | '3' | '4' | '6' | 'W' | 'Wd' | 'Nb';

interface DeliveryOutcome {
  runs: number;
  extras: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string | null;
  dismissedRole: 'striker' | 'nonStriker' | null;
  eventLabel: string;
}

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'caught behind', 'run out'];

function rollOutcome(forced?: ForcedOutcome, over = 1, wickets = 0): DeliveryOutcome {
  if (forced) {
    switch (forced) {
      case '0':
        return { runs: 0, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '0' };
      case '1':
        return { runs: 1, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1' };
      case '2':
        return { runs: 2, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '2' };
      case '3':
        return { runs: 3, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '3' };
      case '4':
        return { runs: 4, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '4' };
      case '6':
        return { runs: 6, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '6' };
      case 'W': {
        const wt = WICKET_TYPES[Math.floor(Math.random() * 4)];
        return { runs: 0, extras: 0, extraType: null, isWicket: true, wicketType: wt, dismissedRole: 'striker', eventLabel: 'W' };
      }
      case 'Wd':
        return { runs: 0, extras: 1, extraType: 'wide', isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1wd' };
      case 'Nb':
        return { runs: 0, extras: 1, extraType: 'noball', isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1nb' };
    }
  }

  // Realistic T20 outcome distribution adjusted slightly for phase
  const isDeathOvers = over >= 16;
  const r = Math.random();
  const wicketProb = wickets >= 8 ? 0.04 : isDeathOvers ? 0.075 : 0.05;

  if (r < 0.03) return { runs: 0, extras: 1, extraType: 'wide', isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1wd' };
  if (r < 0.042) return { runs: 0, extras: 1, extraType: 'noball', isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1nb' };
  if (r < 0.055) return { runs: 0, extras: 1, extraType: 'legbye', isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1lb' };
  if (r < 0.055 + wicketProb) {
    const wt = WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
    return { runs: 0, extras: 0, extraType: null, isWicket: true, wicketType: wt, dismissedRole: 'striker', eventLabel: 'W' };
  }
  const rest = (r - (0.055 + wicketProb)) / (1 - (0.055 + wicketProb));
  if (isDeathOvers) {
    if (rest < 0.22) return { runs: 0, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '0' };
    if (rest < 0.54) return { runs: 1, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1' };
    if (rest < 0.68) return { runs: 2, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '2' };
    if (rest < 0.85) return { runs: 4, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '4' };
    return { runs: 6, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '6' };
  }
  if (rest < 0.30) return { runs: 0, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '0' };
  if (rest < 0.66) return { runs: 1, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '1' };
  if (rest < 0.78) return { runs: 2, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '2' };
  if (rest < 0.80) return { runs: 3, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '3' };
  if (rest < 0.92) return { runs: 4, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '4' };
  return { runs: 6, extras: 0, extraType: null, isWicket: false, wicketType: null, dismissedRole: null, eventLabel: '6' };
}

export interface SimulatorCallbacks {
  onBall: (ball: Ball, scorecard: MatchScorecard) => void;
  onOverScored: (payload: {
    matchId: string;
    cycle: number;
    innings: number;
    over: number;
    actualRuns: number;
    actualBucket: string;
    scoredCount: number;
  }) => void;
  onInningsComplete: (match: Match, scorecard: MatchScorecard, inningsNumber: number) => Promise<InningsSummary | void>;
  onMatchReset: (matchId: string, newCycle: number, scorecard: MatchScorecard) => void;
}

export class MatchSimulator {
  private timers = new Map<string, NodeJS.Timeout>();
  private running = new Set<string>();
  private inFlight = new Set<string>();

  constructor(
    private readonly db: Database,
    private readonly callbacks: SimulatorCallbacks,
    private readonly intervalMs: number,
    private readonly inningsBreakMs: number,
    private readonly matchBreakMs: number
  ) {}

  isRunning(matchId: string): boolean {
    return this.running.has(matchId);
  }

  start(matchId: string): void {
    if (this.running.has(matchId)) return;
    this.running.add(matchId);
    this.scheduleNext(matchId, this.intervalMs);
    console.log(`[sim] Started live simulator for match "${matchId}" (${this.intervalMs}ms/ball)`);
  }

  pause(matchId: string): void {
    this.running.delete(matchId);
    const t = this.timers.get(matchId);
    if (t) {
      clearTimeout(t);
      this.timers.delete(matchId);
    }
    console.log(`[sim] Paused simulator for match "${matchId}"`);
  }

  stopAll(): void {
    for (const id of Array.from(this.running)) {
      this.pause(id);
    }
  }

  private scheduleNext(matchId: string, delayMs: number): void {
    if (!this.running.has(matchId)) return;
    const prev = this.timers.get(matchId);
    if (prev) clearTimeout(prev);

    const timer = setTimeout(async () => {
      try {
        const nextDelay = await this.tick(matchId);
        if (this.running.has(matchId)) {
          this.scheduleNext(matchId, nextDelay);
        }
      } catch (err) {
        console.error(`[sim] Tick error for match "${matchId}":`, err);
        if (this.running.has(matchId)) {
          this.scheduleNext(matchId, this.intervalMs);
        }
      }
    }, delayMs);
    timer.unref?.();
    this.timers.set(matchId, timer);
  }

  private async tick(matchId: string): Promise<number> {
    const match = await this.db.getMatchById(matchId);
    if (!match) return this.intervalMs;

    const cycleBalls = await this.db.getBallsForCycle(matchId, match.cycle);
    const scorecard = computeMatchScorecard(match, cycleBalls);

    if (scorecard.status === 'completed') {
      await this.resetMatchCycle(matchId);
      return this.intervalMs;
    }

    const result = await this.bowlNextBall(matchId);
    if (!result) return this.intervalMs;

    if (result.scorecard.status === 'innings_break') {
      return this.inningsBreakMs;
    }
    if (result.scorecard.status === 'completed') {
      return this.matchBreakMs;
    }
    return this.intervalMs;
  }

  async resetMatchCycle(matchId: string): Promise<{ cycle: number; scorecard: MatchScorecard }> {
    const match = await this.db.getMatchById(matchId);
    if (!match) throw new Error(`Match "${matchId}" not found`);
    const newCycle = await this.db.incrementMatchCycle(matchId);
    const updated = (await this.db.getMatchById(matchId))!;
    const scorecard = computeMatchScorecard(updated, []);
    // Preserve monotonic latestSeq across cycles so reconnecting WS clients never see seq go backwards!
    scorecard.latestSeq = await this.db.getLatestSeq(matchId);
    this.callbacks.onMatchReset(matchId, newCycle, scorecard);
    console.log(`[sim] Match "${matchId}" starting cycle #${newCycle} (seq continues from ${scorecard.latestSeq})`);
    return { cycle: newCycle, scorecard };
  }

  async bowlNextBall(
    matchId: string,
    forcedOutcome?: ForcedOutcome
  ): Promise<{ ball: Ball; scorecard: MatchScorecard } | null> {
    if (this.inFlight.has(matchId)) return null;
    this.inFlight.add(matchId);
    try {
      const match = await this.db.getMatchById(matchId);
      if (!match) throw new Error(`Match "${matchId}" not found`);

      const cycleBalls = await this.db.getBallsForCycle(matchId, match.cycle);
      const prevCard = computeMatchScorecard(match, cycleBalls);

      if (prevCard.status === 'completed') {
        return null;
      }

      const inningsNum = prevCard.currentInnings;
      const { batting, bowling } = getBattingAndBowlingTeams(match, inningsNum);
      const innBalls = cycleBalls.filter((b) => b.innings === inningsNum);
      const prevInn = prevCard.innings.find((i) => i.innings === inningsNum);

      const priorLegalBalls = prevInn?.legalBalls ?? 0;
      const currentOver = Math.floor(priorLegalBalls / 6) + 1;
      const bowlerIdx = (currentOver - 1) % bowling.bowlers.length;
      const bowler = bowling.bowlers[bowlerIdx];
      const batsman = prevInn?.currentStriker || batting.squad[0];
      const nonStriker = prevInn?.currentNonStriker || batting.squad[1];

      const outcome = rollOutcome(forcedOutcome, currentOver, prevInn?.wickets ?? 0);
      const isLegal = outcome.extraType !== 'wide' && outcome.extraType !== 'noball';
      const newLegalCount = priorLegalBalls + (isLegal ? 1 : 0);
      const ballInOver = isLegal
        ? ((newLegalCount - 1) % 6) + 1
        : (priorLegalBalls % 6);

      const nextSeq = (await this.db.getLatestSeq(matchId)) + 1;
      const dismissedPlayer = outcome.isWicket
        ? outcome.dismissedRole === 'nonStriker'
          ? nonStriker
          : batsman
        : null;

      const ball = await this.db.insertBall({
        matchId,
        seq: nextSeq,
        cycle: match.cycle,
        innings: inningsNum,
        over: currentOver,
        ballInOver,
        legalBallIndex: newLegalCount,
        isLegal,
        runs: outcome.runs,
        extras: outcome.extras,
        totalRuns: outcome.runs + outcome.extras,
        extraType: outcome.extraType,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        dismissedPlayer,
        batsman,
        nonStriker,
        bowler,
        eventLabel: outcome.eventLabel,
        commentary: null,
        timestamp: new Date().toISOString(),
      });

      const updatedBalls = [...cycleBalls, ball];
      const updatedCard = computeMatchScorecard(match, updatedBalls);
      updatedCard.latestSeq = ball.seq;

      if (match.status !== updatedCard.status) {
        await this.db.updateMatchStatus(matchId, updatedCard.status);
      }

      // Immediately emit ball to all connected fans (never blocked by AI!)
      this.callbacks.onBall(ball, updatedCard);

      // Score predictions if this over just completed (6 legal balls or innings ended during this over)
      const activeInn = updatedCard.innings.find((i) => i.innings === inningsNum);
      const overSummary = activeInn?.oversList.find((o) => o.over === currentOver);
      const overJustCompleted =
        (isLegal && newLegalCount % 6 === 0) || Boolean(activeInn?.isComplete);

      if (overJustCompleted && overSummary) {
        const pending = await this.db.getUnscoredPredictionsForOver(
          matchId,
          match.cycle,
          inningsNum,
          currentOver
        );
        if (pending.length > 0) {
          let lastBucket = '';
          for (const pred of pending) {
            const { actualBucket, points } = scorePrediction(pred.bucket, overSummary.runs);
            lastBucket = actualBucket;
            await this.db.scorePredictionRecord(pred.id, overSummary.runs, actualBucket, points);
          }
          this.callbacks.onOverScored({
            matchId,
            cycle: match.cycle,
            innings: inningsNum,
            over: currentOver,
            actualRuns: overSummary.runs,
            actualBucket: lastBucket,
            scoredCount: pending.length,
          });
        }
      }

      // Trigger G2 innings summary asynchronously when innings ends
      const justEndedInnings =
        Boolean(activeInn?.isComplete) && !Boolean(prevInn?.isComplete);
      if (justEndedInnings) {
        void this.callbacks
          .onInningsComplete(match, updatedCard, inningsNum)
          .catch((err) => console.error('[sim] Innings summary error:', err));
      }

      return { ball, scorecard: updatedCard };
    } finally {
      this.inFlight.delete(matchId);
    }
  }
}
