import type { Ball, MatchScorecard } from '../types.js';
import { generateWithGemini, isBackgroundGeminiEnabled } from './gemini.js';

export function buildAllowedNumbersForBall(ball: Ball, scorecard: MatchScorecard): Set<string> {
  const inn = scorecard.innings.find((i) => i.innings === ball.innings);
  const allowed = new Set<string>([
    String(ball.over),
    String(Math.max(0, ball.over - 1)),
    String(ball.ballInOver),
    String(ball.runs),
    String(ball.extras),
    String(ball.totalRuns),
    String(ball.innings),
  ]);
  if (inn) {
    allowed.add(String(inn.runs));
    allowed.add(String(inn.wickets));
    allowed.add(inn.overs);
    allowed.add(String(inn.runRate));
  }
  return allowed;
}

function hasUngroundedNumbers(text: string, allowed: Set<string>): boolean {
  const matches = text.match(/\b\d+(?:\.\d+)?\b/g);
  if (!matches) return false;
  for (const num of matches) {
    if (!allowed.has(num)) return true;
  }
  return false;
}

export function generateGroundedBallCommentary(ball: Ball, scorecard: MatchScorecard): string {
  const inn = scorecard.innings.find((i) => i.innings === ball.innings);
  const scoreStr = inn ? `${inn.battingShortName} ${inn.runs}/${inn.wickets}` : '';
  const overTag = `${ball.over - 1}.${ball.ballInOver}`;

  if (ball.isWicket) {
    const wt = ball.wicketType || 'out';
    const dismissed = ball.dismissedPlayer || ball.batsman;
    return `WICKET! ${overTag} ${ball.bowler} strikes — ${dismissed} is ${wt}. ${scoreStr}.`;
  }
  if (ball.extraType === 'wide') {
    return `${overTag} Wide from ${ball.bowler} to ${ball.batsman}, ${ball.extras} extra run. ${scoreStr}.`;
  }
  if (ball.extraType === 'noball') {
    return `${overTag} No-ball by ${ball.bowler} to ${ball.batsman}, ${ball.extras} extra added. ${scoreStr}.`;
  }
  if (ball.extraType === 'legbye' || ball.extraType === 'bye') {
    return `${overTag} ${ball.extras} ${ball.extraType} off ${ball.bowler} to ${ball.batsman}. ${scoreStr}.`;
  }

  const pick = (options: string[]) => options[ball.seq % options.length];
  switch (ball.runs) {
    case 6:
      return pick([
        `SIX! ${ball.batsman} launches ${ball.bowler} cleanly over the ropes. ${scoreStr}.`,
        `MASSIVE! ${ball.batsman} sends ${ball.bowler} flying for 6. ${scoreStr}.`,
        `Maximum! ${ball.batsman} takes ${ball.bowler} downtown for 6. ${scoreStr}.`,
      ]);
    case 4:
      return pick([
        `FOUR! ${ball.batsman} threads the gap off ${ball.bowler}. ${scoreStr}.`,
        `Crisp boundary! ${ball.batsman} punches ${ball.bowler} for 4. ${scoreStr}.`,
        `Shot! ${ball.batsman} dispatches ${ball.bowler} to the fence for 4. ${scoreStr}.`,
      ]);
    case 3:
      return `${ball.batsman} works ${ball.bowler} into the deep and sprints back for 3. ${scoreStr}.`;
    case 2:
      return `${ball.batsman} pushes ${ball.bowler} into the gap for a sharp 2. ${scoreStr}.`;
    case 1:
      return pick([
        `${ball.batsman} rotates strike off ${ball.bowler} with a tidy single.`,
        `${ball.batsman} taps ${ball.bowler} into space for 1 run.`,
        `Easy single for ${ball.batsman} off ${ball.bowler}.`,
      ]);
    default:
      return pick([
        `Dot ball! Tight line from ${ball.bowler} keeps ${ball.batsman} quiet.`,
        `No run. ${ball.batsman} defends solidly against ${ball.bowler}.`,
        `Good length from ${ball.bowler}, ${ball.batsman} finds the fielder.`,
      ]);
  }
}

export async function generateBallCommentary(
  ball: Ball,
  scorecard: MatchScorecard
): Promise<string> {
  const fallback = generateGroundedBallCommentary(ball, scorecard);
  if (!isBackgroundGeminiEnabled()) return fallback;

  const inn = scorecard.innings.find((i) => i.innings === ball.innings);
  const factPayload = {
    overLabel: `${ball.over - 1}.${ball.ballInOver}`,
    bowler: ball.bowler,
    batsman: ball.batsman,
    runsOffBat: ball.runs,
    extras: ball.extras,
    extraType: ball.extraType,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    dismissedPlayer: ball.dismissedPlayer,
    teamScore: inn ? `${inn.battingShortName} ${inn.runs}/${inn.wickets}` : null,
  };

  const aiLine = await generateWithGemini(
    `Write ONE energetic cricket commentary sentence (max 18 words) using ONLY these facts:\n${JSON.stringify(factPayload)}`,
    {
      systemInstruction:
        'You are a live cricket commentator. Write exactly one short sentence based ONLY on the provided JSON facts. NEVER invent ball speed, shot distance, player stats, strike rates, or venue details not in the JSON.',
      temperature: 0.4,
      maxOutputTokens: 60,
      timeoutMs: 4500,
    }
  );

  if (!aiLine) return fallback;
  const cleaned = aiLine.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
  if (cleaned.length < 8 || cleaned.length > 200) return fallback;

  // Guardrail: reject commentary containing numbers not backed by the ball payload
  const allowed = buildAllowedNumbersForBall(ball, scorecard);
  if (hasUngroundedNumbers(cleaned, allowed)) {
    return fallback;
  }

  return cleaned;
}
