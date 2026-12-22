import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_MATCH } from '../db/seed.js';
import { calcRunRate, computeMatchScorecard, formatOvers, isPredictionOverLocked } from '../cricket/engine.js';
import { runsToBucket, scorePrediction } from '../cricket/buckets.js';
import type { Ball } from '../types.js';

function makeBall(overrides: Partial<Ball> & { seq: number }): Ball {
  const runs = overrides.runs ?? 0;
  const extras = overrides.extras ?? 0;
  const extraType = overrides.extraType ?? null;
  const isLegal = overrides.isLegal ?? (extraType !== 'wide' && extraType !== 'noball');
  return {
    matchId: 'demo',
    cycle: 1,
    innings: 1,
    over: 1,
    ballInOver: 1,
    legalBallIndex: 1,
    isLegal,
    runs,
    extras,
    totalRuns: runs + extras,
    extraType,
    isWicket: false,
    wicketType: null,
    dismissedPlayer: null,
    batsman: 'Rohit Sharma',
    nonStriker: 'Yashasvi Jaiswal',
    bowler: 'Mitchell Starc',
    eventLabel: String(runs),
    commentary: null,
    timestamp: '2026-12-22T09:00:00.000Z',
    ...overrides,
  };
}

test('formatOvers counts legal balls only', () => {
  assert.equal(formatOvers(0), '0.0');
  assert.equal(formatOvers(1), '0.1');
  assert.equal(formatOvers(5), '0.5');
  assert.equal(formatOvers(6), '1.0');
  assert.equal(formatOvers(13), '2.1');
});

test('calcRunRate handles zero balls safely', () => {
  assert.equal(calcRunRate(0, 0), 0);
  assert.equal(calcRunRate(12, 6), 12);
  assert.equal(calcRunRate(10, 4), 15);
});

test('scorecard tracks runs, wickets, extras, overs (legal balls only), and bowler economy', () => {
  const balls: Ball[] = [
    makeBall({ seq: 1, over: 1, ballInOver: 1, legalBallIndex: 1, runs: 4, eventLabel: '4' }),
    makeBall({ seq: 2, over: 1, ballInOver: 1, legalBallIndex: 1, extraType: 'wide', extras: 1, isLegal: false, eventLabel: '1wd' }),
    makeBall({ seq: 3, over: 1, ballInOver: 2, legalBallIndex: 2, runs: 6, eventLabel: '6' }),
    makeBall({ seq: 4, over: 1, ballInOver: 3, legalBallIndex: 3, runs: 0, isWicket: true, wicketType: 'bowled', dismissedPlayer: 'Rohit Sharma', eventLabel: 'W' }),
    makeBall({ seq: 5, over: 1, ballInOver: 4, legalBallIndex: 4, batsman: 'Virat Kohli', extraType: 'legbye', extras: 1, isLegal: true, eventLabel: '1lb' }),
    makeBall({ seq: 6, over: 1, ballInOver: 5, legalBallIndex: 5, batsman: 'Yashasvi Jaiswal', runs: 2, eventLabel: '2' }),
    makeBall({ seq: 7, over: 1, ballInOver: 6, legalBallIndex: 6, batsman: 'Yashasvi Jaiswal', runs: 1, eventLabel: '1' }),
  ];

  const card = computeMatchScorecard(DEMO_MATCH, balls);
  const inn1 = card.innings[0];

  // Total runs = 4 + 1(wd) + 6 + 0 + 1(lb) + 2 + 1 = 15
  assert.equal(inn1.runs, 15);
  assert.equal(inn1.wickets, 1);
  // 7 deliveries, 1 wide => 6 legal balls => 1.0 overs
  assert.equal(inn1.legalBalls, 6);
  assert.equal(inn1.overs, '1.0');
  assert.equal(inn1.runRate, 15);
  assert.equal(inn1.extras.total, 2);
  assert.equal(inn1.extras.wides, 1);
  assert.equal(inn1.extras.legbyes, 1);

  // Bowler is NOT charged for leg-byes (15 - 1 = 14)
  const starc = inn1.bowlers.find((b) => b.name === 'Mitchell Starc')!;
  assert.equal(starc.runsConceded, 14);
  assert.equal(starc.wickets, 1);
  assert.equal(starc.overs, '1.0');
  assert.equal(starc.economy, 14);

  // Wide does NOT count as ball faced by Rohit (faced 4, 6, W = 3 balls)
  const rohit = inn1.batters.find((b) => b.name === 'Rohit Sharma')!;
  assert.equal(rohit.runs, 10);
  assert.equal(rohit.balls, 3);
  assert.equal(rohit.isOut, true);
  assert.equal(inn1.fallOfWickets.length, 1);
});

test('prediction buckets and exact (10) / adjacent (3) / miss (0) scoring', () => {
  assert.equal(runsToBucket(0), '0-5');
  assert.equal(runsToBucket(5), '0-5');
  assert.equal(runsToBucket(6), '6-10');
  assert.equal(runsToBucket(10), '6-10');
  assert.equal(runsToBucket(11), '11+');
  assert.equal(runsToBucket(24), '11+');

  assert.deepEqual(scorePrediction('0-5', 3), { actualBucket: '0-5', points: 10 });
  assert.deepEqual(scorePrediction('0-5', 8), { actualBucket: '6-10', points: 3 });
  assert.deepEqual(scorePrediction('0-5', 14), { actualBucket: '11+', points: 0 });
  assert.deepEqual(scorePrediction('6-10', 4), { actualBucket: '0-5', points: 3 });
  assert.deepEqual(scorePrediction('6-10', 12), { actualBucket: '11+', points: 3 });
  assert.deepEqual(scorePrediction('11+', 2), { actualBucket: '0-5', points: 0 });
});

test('prediction over locks as soon as first ball of that over is bowled', () => {
  // Before any ball: over 1 is open
  assert.equal(isPredictionOverLocked(DEMO_MATCH, [], 1, 1).locked, false);

  // Once over 1 ball 1 is bowled: over 1 locks, over 2 stays open
  const b1 = [makeBall({ seq: 1, over: 1, ballInOver: 1, legalBallIndex: 1, runs: 1 })];
  assert.equal(isPredictionOverLocked(DEMO_MATCH, b1, 1, 1).locked, true);
  assert.equal(isPredictionOverLocked(DEMO_MATCH, b1, 1, 2).locked, false);
});
