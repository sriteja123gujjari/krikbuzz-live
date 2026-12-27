import crypto from 'node:crypto';
import type { InningsScorecard, InningsSummary, Match } from '../types.js';
import { generateWithGemini, isBackgroundGeminiEnabled } from './gemini.js';
import { verifyAnswerNumbers } from './ask.js';

export function buildGroundedInningsSummary(
  match: Match,
  innings: InningsScorecard
): InningsSummary {
  const topBatter = [...innings.batters].sort((a, b) => b.runs - a.runs)[0];
  const topBowler = [...innings.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
  )[0];
  const bestOver = [...innings.oversList].sort((a, b) => b.runs - a.runs)[0];

  const highlights: string[] = [];
  if (topBatter) {
    highlights.push(
      `Top knock: ${topBatter.name} made ${topBatter.runs} off ${topBatter.balls} balls (${topBatter.fours} fours, ${topBatter.sixes} sixes).`
    );
  } else {
    highlights.push(
      `${innings.battingTeam} scored ${innings.runs}/${innings.wickets} in ${innings.overs} overs (RR ${innings.runRate}).`
    );
  }

  if (topBowler && topBowler.wickets > 0) {
    highlights.push(
      `Bowling standout: ${topBowler.name} took ${topBowler.wickets}/${topBowler.runsConceded} in ${topBowler.overs} overs (econ ${topBowler.economy}).`
    );
  } else {
    highlights.push(
      `Boundaries tally: ${innings.fours} fours and ${innings.sixes} sixes hit in the innings.`
    );
  }

  if (bestOver) {
    highlights.push(
      `Biggest over: Over ${bestOver.over} (bowled by ${bestOver.bowler}) produced ${bestOver.runs} runs.`
    );
  } else {
    highlights.push(`Total extras conceded: ${innings.extras.total}.`);
  }

  return {
    id: crypto.randomUUID(),
    matchId: match.id,
    cycle: match.cycle,
    innings: innings.innings,
    battingTeam: innings.battingTeam,
    runs: innings.runs,
    wickets: innings.wickets,
    overs: innings.overs,
    headline: `${innings.battingShortName} finish on ${innings.runs}/${innings.wickets} (${innings.overs} ov, RR ${innings.runRate})`,
    highlights: highlights.slice(0, 3),
    source: 'grounded',
    createdAt: new Date().toISOString(),
  };
}

export async function generateInningsSummary(
  match: Match,
  innings: InningsScorecard
): Promise<InningsSummary> {
  const fallback = buildGroundedInningsSummary(match, innings);
  if (!isBackgroundGeminiEnabled()) return fallback;

  const facts = {
    battingTeam: innings.battingTeam,
    battingShortName: innings.battingShortName,
    runs: innings.runs,
    wickets: innings.wickets,
    overs: innings.overs,
    runRate: innings.runRate,
    fours: innings.fours,
    sixes: innings.sixes,
    extras: innings.extras.total,
    topBatters: [...innings.batters]
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 3)
      .map((b) => ({ name: b.name, runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes })),
    topBowlers: [...innings.bowlers]
      .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
      .slice(0, 3)
      .map((bw) => ({
        name: bw.name,
        wickets: bw.wickets,
        runsConceded: bw.runsConceded,
        overs: bw.overs,
        economy: bw.economy,
      })),
    biggestOver: [...innings.oversList].sort((a, b) => b.runs - a.runs)[0] || null,
  };

  const raw = await generateWithGemini(
    `Create a JSON innings recap from ONLY these verified stats:\n${JSON.stringify(facts)}\n\nReturn strictly JSON: {"headline": "...", "highlights": ["...", "...", "..."]}. Exactly 3 concise highlights.`,
    {
      systemInstruction:
        'You are a cricket analyst. Output ONLY valid JSON with keys "headline" and "highlights" (array of 3 strings). Use only numbers present in the input facts.',
      temperature: 0.3,
      maxOutputTokens: 240,
      timeoutMs: 6000,
    }
  );

  if (!raw) return fallback;
  try {
    const jsonStr = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(jsonStr) as { headline?: string; highlights?: string[] };
    if (
      typeof parsed.headline !== 'string' ||
      !Array.isArray(parsed.highlights) ||
      parsed.highlights.length !== 3
    ) {
      return fallback;
    }
    const allText = `${parsed.headline} ${parsed.highlights.join(' ')}`;
    if (!verifyAnswerNumbers(allText, facts)) {
      return fallback;
    }
    return {
      ...fallback,
      headline: parsed.headline.trim(),
      highlights: parsed.highlights.map((h) => String(h).trim()),
      source: 'gemini',
    };
  } catch {
    return fallback;
  }
}
