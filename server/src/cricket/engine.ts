import type {
  Ball,
  BatterStats,
  BowlerStats,
  FallOfWicket,
  InningsScorecard,
  Match,
  MatchScorecard,
  OverSummary,
  Partnership,
  TeamInfo,
} from '../types.js';

export function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const remainder = legalBalls % 6;
  return `${completed}.${remainder}`;
}

export function calcRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs / legalBalls) * 6).toFixed(2));
}

export function getBattingAndBowlingTeams(
  match: Match,
  innings: number
): { batting: TeamInfo; bowling: TeamInfo } {
  const firstBattingIsA =
    (match.tossWinner === match.teamA.shortName && match.tossDecision === 'bat') ||
    (match.tossWinner === match.teamB.shortName && match.tossDecision === 'bowl');

  const firstBat = firstBattingIsA ? match.teamA : match.teamB;
  const firstBowl = firstBattingIsA ? match.teamB : match.teamA;

  if (innings === 1) {
    return { batting: firstBat, bowling: firstBowl };
  }
  return { batting: firstBowl, bowling: firstBat };
}

export function computeInningsScorecard(
  match: Match,
  inningsNumber: number,
  balls: Ball[],
  target: number | null
): InningsScorecard {
  const { batting, bowling } = getBattingAndBowlingTeams(match, inningsNumber);

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let fours = 0;
  let sixes = 0;
  const extras = { total: 0, wides: 0, noballs: 0, byes: 0, legbyes: 0 };

  const batterMap = new Map<string, BatterStats>();
  const batterOrder: string[] = [];
  const bowlerMap = new Map<string, BowlerStats>();
  const bowlerOrder: string[] = [];
  const oversMap = new Map<number, OverSummary>();
  const overRunsByBowler = new Map<string, { runs: number; legal: number }>();
  const fallOfWickets: FallOfWicket[] = [];

  const getBatter = (name: string): BatterStats => {
    let b = batterMap.get(name);
    if (!b) {
      b = {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissal: null,
        isOnStrike: false,
      };
      batterMap.set(name, b);
      batterOrder.push(name);
    }
    return b;
  };

  const getBowler = (name: string): BowlerStats => {
    let bw = bowlerMap.get(name);
    if (!bw) {
      bw = {
        name,
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runsConceded: 0,
        wickets: 0,
        economy: 0,
      };
      bowlerMap.set(name, bw);
      bowlerOrder.push(name);
    }
    return bw;
  };

  for (const ball of balls) {
    runs += ball.totalRuns;
    if (ball.isLegal) {
      legalBalls += 1;
    }

    if (ball.runs === 4) fours += 1;
    if (ball.runs === 6) sixes += 1;

    if (ball.extras > 0) {
      extras.total += ball.extras;
      if (ball.extraType === 'wide') extras.wides += ball.extras;
      else if (ball.extraType === 'noball') extras.noballs += ball.extras;
      else if (ball.extraType === 'bye') extras.byes += ball.extras;
      else if (ball.extraType === 'legbye') extras.legbyes += ball.extras;
    }

    const striker = getBatter(ball.batsman);
    getBatter(ball.nonStriker);

    if (ball.extraType !== 'wide') {
      striker.balls += 1;
    }
    striker.runs += ball.runs;
    if (ball.runs === 4) striker.fours += 1;
    if (ball.runs === 6) striker.sixes += 1;

    const bowler = getBowler(ball.bowler);
    const conceded =
      ball.runs + (ball.extraType === 'wide' || ball.extraType === 'noball' ? ball.extras : 0);
    bowler.runsConceded += conceded;
    if (ball.isLegal) {
      bowler.legalBalls += 1;
    }

    let overSummary = oversMap.get(ball.over);
    if (!overSummary) {
      overSummary = {
        innings: inningsNumber,
        over: ball.over,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        isComplete: false,
        bowler: ball.bowler,
        events: [],
      };
      oversMap.set(ball.over, overSummary);
    }
    overSummary.runs += ball.totalRuns;
    if (ball.isLegal) overSummary.legalBalls += 1;
    overSummary.events.push(ball.eventLabel);

    const obKey = `${ball.over}:${ball.bowler}`;
    const ob = overRunsByBowler.get(obKey) || { runs: 0, legal: 0 };
    ob.runs += conceded;
    if (ball.isLegal) ob.legal += 1;
    overRunsByBowler.set(obKey, ob);

    if (ball.isWicket) {
      wickets += 1;
      overSummary.wickets += 1;
      const outName = ball.dismissedPlayer || ball.batsman;
      const outBatter = getBatter(outName);
      outBatter.isOut = true;
      const wt = ball.wicketType || 'out';
      outBatter.dismissal =
        wt === 'run out' ? `run out (${ball.bowler})` : `${wt} b ${ball.bowler}`;
      if (wt !== 'run out') {
        bowler.wickets += 1;
      }
      fallOfWickets.push({
        wicketNumber: wickets,
        score: runs,
        overs: formatOvers(legalBalls),
        batter: outName,
        wicketType: wt,
        bowler: ball.bowler,
      });
    }
  }

  // Finalize maidens
  for (const [key, val] of overRunsByBowler.entries()) {
    if (val.legal === 6 && val.runs === 0) {
      const bowlerName = key.split(':').slice(1).join(':');
      const bw = bowlerMap.get(bowlerName);
      if (bw) bw.maidens += 1;
    }
  }

  // Determine current strike
  const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;
  let currentStriker: string | null = batting.squad[0] || null;
  let currentNonStriker: string | null = batting.squad[1] || null;
  let currentBowler: string | null = bowling.bowlers[0] || null;

  if (lastBall) {
    currentBowler = lastBall.bowler;
    let s = lastBall.batsman;
    let ns = lastBall.nonStriker;
    const runsForSwap =
      lastBall.extraType === 'wide' || lastBall.extraType === 'noball'
        ? lastBall.runs
        : lastBall.runs + (lastBall.extraType === 'bye' || lastBall.extraType === 'legbye' ? lastBall.extras : 0);

    if (runsForSwap % 2 === 1) {
      [s, ns] = [ns, s];
    }

    if (lastBall.isWicket) {
      const outName = lastBall.dismissedPlayer || lastBall.batsman;
      const nextBatter =
        batting.squad.find((p) => !batterMap.has(p)) ||
        batting.squad.find((p) => !batterMap.get(p)?.isOut && p !== s && p !== ns) ||
        null;
      if (s === outName) s = nextBatter || '';
      else if (ns === outName) ns = nextBatter || '';
    }

    if (lastBall.isLegal && legalBalls % 6 === 0) {
      [s, ns] = [ns, s];
    }

    currentStriker = s || null;
    currentNonStriker = ns || null;
  }

  const batters = batterOrder.map((name) => {
    const b = batterMap.get(name)!;
    return {
      ...b,
      strikeRate: b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0,
      isOnStrike: !b.isOut && name === currentStriker,
    };
  });

  const bowlers = bowlerOrder.map((name) => {
    const bw = bowlerMap.get(name)!;
    return {
      ...bw,
      overs: formatOvers(bw.legalBalls),
      economy: calcRunRate(bw.runsConceded, bw.legalBalls),
    };
  });

  const maxBalls = match.maxOvers * 6;
  const reachedTarget = target !== null && runs >= target;
  const isComplete = wickets >= 10 || legalBalls >= maxBalls || reachedTarget;

  const oversList = Array.from(oversMap.values())
    .sort((a, b) => a.over - b.over)
    .map((ov) => ({
      ...ov,
      isComplete: ov.legalBalls >= 6 || (isComplete && lastBall?.over === ov.over),
    }));

  const currentOverSummary =
    oversList.length > 0 && !oversList[oversList.length - 1].isComplete
      ? oversList[oversList.length - 1]
      : null;

  // Compute wicket-by-wicket partnerships
  const partnerships: Partnership[] = [];
  let pRuns = 0;
  let pBalls = 0;
  let pBatters: [string, string] | null = null;
  for (const ball of balls) {
    if (!pBatters) {
      pBatters = [ball.batsman, ball.nonStriker];
    }
    pRuns += ball.totalRuns;
    if (ball.isLegal || ball.extraType === 'noball') {
      pBalls += 1;
    }
    if (ball.isWicket) {
      partnerships.push({
        batters: pBatters,
        runs: pRuns,
        balls: pBalls,
        active: false,
      });
      pRuns = 0;
      pBalls = 0;
      pBatters = null;
    }
  }
  if (pBatters && (pRuns > 0 || pBalls > 0 || !isComplete)) {
    partnerships.push({
      batters: pBatters,
      runs: pRuns,
      balls: pBalls,
      active: !isComplete,
    });
  } else if (!isComplete && currentStriker && currentNonStriker) {
    partnerships.push({
      batters: [currentStriker, currentNonStriker],
      runs: 0,
      balls: 0,
      active: true,
    });
  }

  return {
    innings: inningsNumber,
    battingTeam: batting.name,
    battingShortName: batting.shortName,
    bowlingTeam: bowling.name,
    bowlingShortName: bowling.shortName,
    runs,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    runRate: calcRunRate(runs, legalBalls),
    fours,
    sixes,
    extras,
    batters,
    bowlers,
    currentStriker,
    currentNonStriker,
    currentBowler,
    thisOver: currentOverSummary ? currentOverSummary.events : [],
    oversList,
    fallOfWickets,
    partnerships,
    isComplete,
  };
}

export function computeMatchScorecard(match: Match, allBalls: Ball[]): MatchScorecard {
  const sorted = [...allBalls].sort((a, b) => a.seq - b.seq);
  const inn1Balls = sorted.filter((b) => b.innings === 1);
  const inn2Balls = sorted.filter((b) => b.innings === 2);

  const innings1 = computeInningsScorecard(match, 1, inn1Balls, null);
  const target = innings1.isComplete ? innings1.runs + 1 : null;

  const inningsList: InningsScorecard[] = [innings1];
  let innings2: InningsScorecard | null = null;
  if (inn2Balls.length > 0 || innings1.isComplete) {
    innings2 = computeInningsScorecard(match, 2, inn2Balls, target);
    inningsList.push(innings2);
  }

  const currentInnings = innings2 && (inn2Balls.length > 0 || innings1.isComplete) ? 2 : 1;
  const active = currentInnings === 2 && innings2 ? innings2 : innings1;
  const lastBall = sorted.length > 0 ? sorted[sorted.length - 1] : null;

  let requiredRuns: number | null = null;
  let ballsRemaining: number | null = null;
  let requiredRunRate: number | null = null;
  let resultText: string | null = null;

  if (innings2 && target !== null) {
    requiredRuns = Math.max(0, target - innings2.runs);
    ballsRemaining = Math.max(0, match.maxOvers * 6 - innings2.legalBalls);
    requiredRunRate = ballsRemaining > 0 ? calcRunRate(requiredRuns, ballsRemaining) : 0;

    if (innings2.isComplete) {
      if (innings2.runs >= target) {
        const wktsLeft = 10 - innings2.wickets;
        resultText = `${innings2.battingShortName} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`;
      } else if (innings2.runs === target - 1) {
        resultText = 'Match tied';
      } else {
        const runMargin = target - 1 - innings2.runs;
        resultText = `${innings1.battingShortName} won by ${runMargin} run${runMargin === 1 ? '' : 's'}`;
      }
    }
  }

  // Derive live status
  let status = match.status;
  if (innings2?.isComplete) {
    status = 'completed';
  } else if (innings1.isComplete && inn2Balls.length === 0) {
    status = 'innings_break';
  } else if (sorted.length > 0) {
    status = 'live';
  }

  // Next over that has NOT started yet (open for fan prediction)
  let nextPredictableOver: { innings: number; over: number } | null = null;
  if (status !== 'completed') {
    const activeBalls = currentInnings === 2 ? inn2Balls : inn1Balls;
    if (status === 'innings_break') {
      nextPredictableOver = { innings: 2, over: 1 };
    } else if (activeBalls.length === 0) {
      nextPredictableOver = { innings: currentInnings, over: 1 };
    } else {
      const highestStartedOver = Math.max(...activeBalls.map((b) => b.over));
      const candidate = highestStartedOver + 1;
      if (candidate <= match.maxOvers) {
        nextPredictableOver = { innings: currentInnings, over: candidate };
      }
    }
  }

  return {
    matchId: match.id,
    cycle: match.cycle,
    status,
    latestSeq: lastBall ? lastBall.seq : 0,
    currentInnings,
    target,
    requiredRuns,
    ballsRemaining,
    requiredRunRate,
    resultText,
    nextPredictableOver,
    innings: inningsList,
    lastBall,
  };
}

/**
 * Returns whether predictions for (innings, over) are still open or locked.
 * Over N locks as soon as the first delivery of over N is bowled.
 */
export function isPredictionOverLocked(
  match: Match,
  allBalls: Ball[],
  innings: number,
  over: number
): { locked: boolean; reason?: string } {
  if (match.status === 'completed') {
    return { locked: true, reason: 'Match is completed.' };
  }
  const scorecard = computeMatchScorecard(match, allBalls);
  if (scorecard.status === 'completed') {
    return { locked: true, reason: 'Match is completed.' };
  }
  if (innings < scorecard.currentInnings) {
    return { locked: true, reason: `Innings ${innings} is already over.` };
  }
  if (innings === scorecard.currentInnings) {
    const ballsInInn = allBalls.filter((b) => b.innings === innings);
    const hasStarted = ballsInInn.some((b) => b.over >= over);
    if (hasStarted) {
      return { locked: true, reason: `Over ${over} has already started and predictions are locked.` };
    }
  }
  return { locked: false };
}
