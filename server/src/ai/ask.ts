import type { Ball, Match, MatchScorecard } from '../types.js';
import { generateWithGemini, isGeminiEnabled } from './gemini.js';

export interface AskResult {
  answer: string;
  grounded: boolean;
  refused: boolean;
  source: 'gemini' | 'grounded';
  sources: string[];
}

export function buildMatchStatsContext(match: Match, scorecard: MatchScorecard, balls: Ball[]) {
  const allBatters = scorecard.innings.flatMap((inn) =>
    inn.batters.map((b) => ({
      team: inn.battingShortName,
      innings: inn.innings,
      name: b.name,
      runs: b.runs,
      balls: b.balls,
      fours: b.fours,
      sixes: b.sixes,
      strikeRate: b.strikeRate,
      isOut: b.isOut,
      dismissal: b.dismissal,
      isOnStrike: b.isOnStrike,
    }))
  );

  const allBowlers = scorecard.innings.flatMap((inn) =>
    inn.bowlers.map((bw) => ({
      team: inn.bowlingShortName,
      innings: inn.innings,
      name: bw.name,
      overs: bw.overs,
      maidens: bw.maidens,
      runsConceded: bw.runsConceded,
      wickets: bw.wickets,
      economy: bw.economy,
    }))
  );

  const topScorer = [...allBatters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const topWicketTaker =
    [...allBowlers].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0] ||
    null;
  const bestEconomy =
    [...allBowlers]
      .filter((bw) => bw.overs !== '0.0')
      .sort((a, b) => a.economy - b.economy)[0] || null;

  const activeInn =
    scorecard.innings.find((i) => i.innings === scorecard.currentInnings) || scorecard.innings[0];

  const allFallOfWickets = scorecard.innings.flatMap((inn) =>
    inn.fallOfWickets.map((f) => ({ innings: inn.innings, team: inn.battingShortName, ...f }))
  );

  return {
    match: {
      id: match.id,
      title: match.title,
      format: match.format,
      venue: match.venue,
      status: scorecard.status,
      toss: `${match.tossWinner} won the toss and elected to ${match.tossDecision}`,
      result: scorecard.resultText,
      totalBallsRecorded: balls.length,
    },
    currentScore: activeInn
      ? {
          innings: activeInn.innings,
          team: activeInn.battingShortName,
          runs: activeInn.runs,
          wickets: activeInn.wickets,
          overs: activeInn.overs,
          runRate: activeInn.runRate,
          currentStriker: activeInn.currentStriker,
          currentNonStriker: activeInn.currentNonStriker,
          currentBowler: activeInn.currentBowler,
          target: scorecard.target,
          requiredRuns: scorecard.requiredRuns,
          ballsRemaining: scorecard.ballsRemaining,
          requiredRunRate: scorecard.requiredRunRate,
        }
      : null,
    inningsSummary: scorecard.innings.map((inn) => ({
      innings: inn.innings,
      battingTeam: inn.battingShortName,
      runs: inn.runs,
      wickets: inn.wickets,
      overs: inn.overs,
      runRate: inn.runRate,
      fours: inn.fours,
      sixes: inn.sixes,
      extras: inn.extras,
      overByOver: inn.oversList.map((o) => ({
        over: o.over,
        runs: o.runs,
        wickets: o.wickets,
        bowler: o.bowler,
      })),
    })),
    topScorer,
    topWicketTaker,
    bestEconomy,
    batters: allBatters,
    bowlers: allBowlers,
    fallOfWickets: allFallOfWickets,
    lastWicket: allFallOfWickets.length > 0 ? allFallOfWickets[allFallOfWickets.length - 1] : null,
  };
}

export function collectAllowedNumbers(obj: unknown, set = new Set<string>()): Set<string> {
  if (typeof obj === 'number' && Number.isFinite(obj)) {
    set.add(String(obj));
    if (Number.isInteger(obj)) {
      set.add(obj.toFixed(1));
      set.add(obj.toFixed(2));
    }
    return set;
  }
  if (typeof obj === 'string') {
    const nums = obj.match(/\b\d+(?:\.\d+)?\b/g);
    if (nums) nums.forEach((n) => set.add(n));
    return set;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) collectAllowedNumbers(item, set);
    return set;
  }
  if (obj && typeof obj === 'object') {
    for (const val of Object.values(obj)) collectAllowedNumbers(val, set);
  }
  return set;
}

export function verifyAnswerNumbers(answer: string, contextObj: unknown): boolean {
  const allowed = collectAllowedNumbers(contextObj);
  // Allow common cricket format literals like 20 (T20) or 1/2/3/4/6
  const matches = answer.match(/\b\d+(?:\.\d+)?\b/g);
  if (!matches) return true;
  return matches.every((n) => allowed.has(n));
}

const OUT_OF_SCOPE_PATTERNS = [
  /\b(weather|rain|temperature|humidity|forecast|wind)\b/i,
  /\b(net worth|salary|contract|wife|girlfriend|age|height|birthday|jersey|insta|instagram|twitter)\b/i,
  /\b(world cup|ipl|ashes|2011|2019|2023|1983|2007|history|all[- ]time|career|ranking|icc)\b/i,
  /\b(who will win|predict|prediction|odds|bet|betting|guarantee|future|next match|tomorrow)\b/i,
  /\b(crowd|attendance|ticket|umpire|referee|commentator|tv|channel|stream|speed|km\/h|kmph|mph|distance|meter|metre|pitch|hawk[- ]eye|drs|ultra[- ]edge)\b/i,
  /\b(president|prime minister|capital|recipe|code|python|javascript|math|joke)\b/i,
];

function isOutOfScope(question: string): boolean {
  return OUT_OF_SCOPE_PATTERNS.some((re) => re.test(question));
}

const REFUSAL_MESSAGE =
  "I can only answer using the recorded match data for this game. That information isn't available in the ball-by-ball records.";

export function answerDeterministically(
  question: string,
  match: Match,
  scorecard: MatchScorecard,
  balls: Ball[]
): AskResult | null {
  const q = question.toLowerCase().trim();
  const ctx = buildMatchStatsContext(match, scorecard, balls);

  if (isOutOfScope(q)) {
    return {
      answer: REFUSAL_MESSAGE,
      grounded: true,
      refused: true,
      source: 'grounded',
      sources: ['scope-guardrail'],
    };
  }

  if (balls.length === 0) {
    return {
      answer: `No balls have been bowled yet in ${match.title}. Once play starts, ask me about scores, batters, bowlers, or overs.`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['match-state'],
    };
  }

  const active = ctx.currentScore;

  // Specific over lookup: "over 3", "runs in over 5"
  const overMatch = q.match(/over\s+(\d+)/);
  if (overMatch) {
    const overNum = Number(overMatch[1]);
    const innNum = q.includes('2nd') || q.includes('second') ? 2 : q.includes('1st') || q.includes('first') ? 1 : scorecard.currentInnings;
    const inn = scorecard.innings.find((i) => i.innings === innNum);
    const ov = inn?.oversList.find((o) => o.over === overNum);
    if (!ov) {
      return {
        answer: `Over ${overNum} of innings ${innNum} hasn't been bowled yet in the recorded data.`,
        grounded: true,
        refused: true,
        source: 'grounded',
        sources: [`innings-${innNum}`],
      };
    }
    return {
      answer: `In innings ${innNum}, over ${overNum} (bowled by ${ov.bowler}): ${ov.runs} run${ov.runs === 1 ? '' : 's'} and ${ov.wickets} wicket${ov.wickets === 1 ? '' : 's'} (${ov.events.join(', ')}).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: [`innings-${innNum}-over-${overNum}`],
    };
  }

  // Top scorer / highest run scorer / most runs
  if (
    /(top|highest|best|leading|most)\s+(run[s]?\s*)?(scorer|runs|batter|batsman)/.test(q) ||
    q.includes('who scored the most') ||
    q.includes('top scorer')
  ) {
    const t = ctx.topScorer;
    if (!t) return null;
    return {
      answer: `${t.name} (${t.team}) is the top scorer with ${t.runs} runs off ${t.balls} balls (${t.fours} fours, ${t.sixes} sixes, SR ${t.strikeRate}).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.batters'],
    };
  }

  // Most wickets / top wicket taker / best bowler
  if (
    /(most|top|highest|leading|best)\s+(wickets?|wicket[- ]taker|bowler|bowling)/.test(q) ||
    q.includes('who took the most')
  ) {
    const bw = ctx.topWicketTaker;
    if (!bw || bw.wickets === 0) {
      return {
        answer: 'No wickets have fallen yet in this match.',
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.bowlers'],
      };
    }
    return {
      answer: `${bw.name} (${bw.team}) leads the wicket charts with ${bw.wickets} wicket${bw.wickets === 1 ? '' : 's'} for ${bw.runsConceded} runs in ${bw.overs} overs (economy ${bw.economy}).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.bowlers'],
    };
  }

  // Best economy
  if (q.includes('economy') || q.includes('most economical')) {
    const bw = ctx.bestEconomy;
    if (!bw) return null;
    return {
      answer: `${bw.name} (${bw.team}) has the best economy rate at ${bw.economy} (${bw.runsConceded} runs in ${bw.overs} overs, ${bw.wickets} wicket${bw.wickets === 1 ? '' : 's'}).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.bowlers'],
    };
  }

  // Last wicket / fall of wickets
  if (q.includes('last wicket') || q.includes('who got out') || q.includes('recent wicket')) {
    const lw = ctx.lastWicket;
    if (!lw) {
      return {
        answer: 'No wickets have fallen yet in this match.',
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.fallOfWickets'],
      };
    }
    return {
      answer: `The last wicket was ${lw.batter} (${lw.wicketType} b ${lw.bowler}) at ${lw.team} ${lw.score}/${lw.wicketNumber} in ${lw.overs} overs.`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.fallOfWickets'],
    };
  }

  // Boundaries: sixes / fours
  if (q.includes('six') || q.includes('6s') || q.includes('four') || q.includes('4s') || q.includes('boundar')) {
    const totalFours = scorecard.innings.reduce((acc, i) => acc + i.fours, 0);
    const totalSixes = scorecard.innings.reduce((acc, i) => acc + i.sixes, 0);
    return {
      answer: `So far in the match there have been ${totalFours} four${totalFours === 1 ? '' : 's'} and ${totalSixes} six${totalSixes === 1 ? '' : 'es'} (${totalFours + totalSixes} boundaries in total).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.boundaries'],
    };
  }

  // Extras
  if (q.includes('extra') || q.includes('wide') || q.includes('no-ball') || q.includes('noball')) {
    const total = scorecard.innings.reduce((acc, i) => acc + i.extras.total, 0);
    const wides = scorecard.innings.reduce((acc, i) => acc + i.extras.wides, 0);
    const noballs = scorecard.innings.reduce((acc, i) => acc + i.extras.noballs, 0);
    const byes = scorecard.innings.reduce((acc, i) => acc + i.extras.byes, 0);
    const legbyes = scorecard.innings.reduce((acc, i) => acc + i.extras.legbyes, 0);
    return {
      answer: `Total extras recorded: ${total} (${wides} wides, ${noballs} no-balls, ${byes} byes, ${legbyes} leg-byes).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.extras'],
    };
  }

  // Target / equation / need to win
  if (q.includes('target') || q.includes('need') || q.includes('require') || q.includes('chase')) {
    if (scorecard.target === null) {
      return {
        answer: `The target isn't set yet — ${active?.team} are still batting in the first innings (${active?.runs}/${active?.wickets} in ${active?.overs} overs).`,
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.target'],
      };
    }
    if (scorecard.resultText) {
      return {
        answer: `${scorecard.resultText}. The target was ${scorecard.target}.`,
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.result'],
      };
    }
    return {
      answer: `${active?.team} need ${scorecard.requiredRuns} more runs from ${scorecard.ballsRemaining} balls to chase ${scorecard.target} (required run rate ${scorecard.requiredRunRate}).`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.target'],
    };
  }

  // Run rate
  if (q.includes('run rate') || q.includes('crr') || q.includes('rrr')) {
    if (!active) return null;
    const extra =
      scorecard.requiredRunRate !== null
        ? ` Required run rate is ${scorecard.requiredRunRate}.`
        : '';
    return {
      answer: `${active.team}'s current run rate is ${active.runRate} (${active.runs}/${active.wickets} in ${active.overs} overs).${extra}`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.runRate'],
    };
  }

  // Current batters / crease / batting
  if (q.includes('who is batting') || q.includes('on strike') || q.includes('at the crease') || q.includes('current batter')) {
    if (!active) return null;
    const s = active.currentStriker;
    const ns = active.currentNonStriker;
    return {
      answer: `At the crease for ${active.team}: ${s || 'N/A'} (on strike) and ${ns || 'N/A'}. Current bowler: ${active.currentBowler || 'N/A'}.`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.currentState'],
    };
  }

  // Current score / summary / status
  if (q.includes('score') || q.includes('status') || q.includes('happening') || q.includes('summary') || q.includes('result')) {
    if (scorecard.resultText) {
      return {
        answer: `${match.title}: ${scorecard.resultText}. ${scorecard.innings.map((i) => `${i.battingShortName} ${i.runs}/${i.wickets} (${i.overs})`).join(' vs ')}.`,
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.summary'],
      };
    }
    if (!active) return null;
    return {
      answer: `${active.team} are ${active.runs}/${active.wickets} in ${active.overs} overs (CRR ${active.runRate}). ${active.currentStriker || ''} and ${active.currentNonStriker || ''} are batting against ${active.currentBowler || ''}.`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['scorecard.summary'],
    };
  }

  // Toss
  if (q.includes('toss')) {
    return {
      answer: `${match.tossWinner} won the toss and elected to ${match.tossDecision}.`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['match.toss'],
    };
  }

  // Venue
  if (q.includes('venue') || q.includes('where') || q.includes('stadium')) {
    return {
      answer: `${match.title} is being played at ${match.venue}.`,
      grounded: true,
      refused: false,
      source: 'grounded',
      sources: ['match.venue'],
    };
  }

  // Specific player lookup (batter or bowler mentioned by last name or full name)
  for (const batter of ctx.batters) {
    const parts = batter.name.toLowerCase().split(' ');
    const lastName = parts[parts.length - 1];
    if (q.includes(batter.name.toLowerCase()) || (lastName.length >= 4 && q.includes(lastName))) {
      const statusText = batter.isOut ? `out (${batter.dismissal})` : 'not out';
      return {
        answer: `${batter.name} (${batter.team}) has scored ${batter.runs} runs off ${batter.balls} balls (${batter.fours} fours, ${batter.sixes} sixes, SR ${batter.strikeRate}) — ${statusText}.`,
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.batters'],
      };
    }
  }

  for (const bowler of ctx.bowlers) {
    const parts = bowler.name.toLowerCase().split(' ');
    const lastName = parts[parts.length - 1];
    if (q.includes(bowler.name.toLowerCase()) || (lastName.length >= 4 && q.includes(lastName))) {
      return {
        answer: `${bowler.name} (${bowler.team}) has bowled ${bowler.overs} overs, conceding ${bowler.runsConceded} runs and taking ${bowler.wickets} wicket${bowler.wickets === 1 ? '' : 's'} (economy ${bowler.economy}).`,
        grounded: true,
        refused: false,
        source: 'grounded',
        sources: ['scorecard.bowlers'],
      };
    }
  }

  return null;
}

export async function answerMatchQuestion(
  question: string,
  match: Match,
  scorecard: MatchScorecard,
  balls: Ball[]
): Promise<AskResult> {
  // 1. Always check scope guardrails and fast exact deterministic stat queries first
  const direct = answerDeterministically(question, match, scorecard, balls);
  if (direct) return direct;

  // 2. If Gemini is available, answer using ONLY the computed JSON stats snapshot
  if (isGeminiEnabled()) {
    const ctx = buildMatchStatsContext(match, scorecard, balls);
    const aiAnswer = await generateWithGemini(
      `Match Data JSON:\n${JSON.stringify(ctx)}\n\nFan question: ${question}`,
      {
        systemInstruction:
          'You are a strict cricket stats assistant. Answer ONLY using facts and numbers explicitly present in the Match Data JSON. Never calculate or invent missing numbers, speeds, rankings, history, or predictions. If the JSON does not contain the answer, reply with exactly: REFUSE',
        temperature: 0.1,
        maxOutputTokens: 120,
        timeoutMs: 6000,
      }
    );

    if (aiAnswer) {
      const trimmed = aiAnswer.trim();
      if (trimmed.toUpperCase() === 'REFUSE' || trimmed.toUpperCase().startsWith('REFUSE')) {
        return {
          answer: REFUSAL_MESSAGE,
          grounded: true,
          refused: true,
          source: 'gemini',
          sources: ['ai-refusal'],
        };
      }

      // Post-generation numeric verification guardrail
      if (verifyAnswerNumbers(trimmed, ctx)) {
        return {
          answer: trimmed,
          grounded: true,
          refused: false,
          source: 'gemini',
          sources: ['scorecard', 'gemini-verified'],
        };
      }
      // If Gemini invented a number, fall through to honest refusal!
      return {
        answer: REFUSAL_MESSAGE,
        grounded: true,
        refused: true,
        source: 'grounded',
        sources: ['numeric-guardrail'],
      };
    }
  }

  // 3. Honest refusal when neither deterministic lookup nor Gemini can answer from data
  return {
    answer: REFUSAL_MESSAGE,
    grounded: true,
    refused: true,
    source: 'grounded',
    sources: ['data-boundary'],
  };
}
