import assert from 'node:assert/strict';
import test from 'node:test';
import { config } from '../config.js';
import { generateWithGemini, getGeminiHealth, isBackgroundGeminiEnabled } from '../ai/gemini.js';
import { answerMatchQuestion, verifyAnswerNumbers } from '../ai/ask.js';
import { generateGroundedBallCommentary } from '../ai/commentary.js';
import { checkModerationRules } from '../ai/moderation.js';
import { buildGroundedInningsSummary } from '../ai/summary.js';
import { computeMatchScorecard } from '../cricket/engine.js';
import { DEMO_MATCH } from '../db/seed.js';
import type { Ball } from '../types.js';

const sampleBalls: Ball[] = [
  {
    matchId: 'demo', seq: 1, cycle: 1, innings: 1, over: 1, ballInOver: 1, legalBallIndex: 1,
    isLegal: true, runs: 4, extras: 0, totalRuns: 4, extraType: null,
    isWicket: false, wicketType: null, dismissedPlayer: null,
    batsman: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc',
    eventLabel: '4', commentary: null, timestamp: '2026-12-22T09:00:00.000Z',
  },
  {
    matchId: 'demo', seq: 2, cycle: 1, innings: 1, over: 1, ballInOver: 2, legalBallIndex: 2,
    isLegal: true, runs: 6, extras: 0, totalRuns: 6, extraType: null,
    isWicket: false, wicketType: null, dismissedPlayer: null,
    batsman: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc',
    eventLabel: '6', commentary: null, timestamp: '2026-12-22T09:00:02.000Z',
  },
  {
    matchId: 'demo', seq: 3, cycle: 1, innings: 1, over: 1, ballInOver: 3, legalBallIndex: 3,
    isLegal: true, runs: 0, extras: 0, totalRuns: 0, extraType: null,
    isWicket: true, wicketType: 'caught', dismissedPlayer: 'Rohit Sharma',
    batsman: 'Rohit Sharma', nonStriker: 'Yashasvi Jaiswal', bowler: 'Mitchell Starc',
    eventLabel: 'W', commentary: null, timestamp: '2026-12-22T09:00:04.000Z',
  },
];

test('moderation allows cricket banter and blocks abuse/slurs/threats', () => {
  assert.equal(checkModerationRules('What a stunning cover drive!').allowed, true);
  assert.equal(checkModerationRules('Come on India, defend this total!').allowed, true);
  assert.equal(checkModerationRules('That was a classic yorker').allowed, true);

  assert.equal(checkModerationRules('you fucking idiot').allowed, false);
  assert.equal(checkModerationRules('f*ck this bowler').allowed, false);
  assert.equal(checkModerationRules('go kill yourself').allowed, false);
  assert.equal(checkModerationRules('what a chutiya shot').allowed, false);
});

test('Ask the match returns exact grounded stats and refuses out-of-scope questions', async () => {
  const scorecard = computeMatchScorecard(DEMO_MATCH, sampleBalls);

  const topScorer = await answerMatchQuestion('Who is the top scorer?', DEMO_MATCH, scorecard, sampleBalls);
  assert.equal(topScorer.refused, false);
  assert.match(topScorer.answer, /Rohit Sharma/);
  assert.match(topScorer.answer, /10 runs/);

  const wickets = await answerMatchQuestion('Who has the most wickets?', DEMO_MATCH, scorecard, sampleBalls);
  assert.equal(wickets.refused, false);
  assert.match(wickets.answer, /Mitchell Starc/);
  assert.match(wickets.answer, /1 wicket/);

  const weather = await answerMatchQuestion('What is the weather forecast tomorrow?', DEMO_MATCH, scorecard, sampleBalls);
  assert.equal(weather.refused, true);

  const wc = await answerMatchQuestion('Who won the 2011 World Cup?', DEMO_MATCH, scorecard, sampleBalls);
  assert.equal(wc.refused, true);

  const unbowled = await answerMatchQuestion('How many runs in over 18?', DEMO_MATCH, scorecard, sampleBalls);
  assert.equal(unbowled.refused, true);
});

test('numeric verification guardrail rejects hallucinated numbers', () => {
  const ctx = { name: 'Rohit Sharma', runs: 10, balls: 3, strikeRate: 333.3 };
  assert.equal(verifyAnswerNumbers('Rohit Sharma scored 10 runs off 3 balls.', ctx), true);
  assert.equal(verifyAnswerNumbers('Rohit Sharma scored 47 runs off 12 balls.', ctx), false);
});

test('ball commentary and innings summary stay grounded in ball data', () => {
  const scorecard = computeMatchScorecard(DEMO_MATCH, sampleBalls);
  const c = generateGroundedBallCommentary(sampleBalls[2], scorecard);
  assert.match(c, /WICKET/i);
  assert.match(c, /Rohit Sharma/);
  assert.match(c, /Mitchell Starc/);

  const summary = buildGroundedInningsSummary(DEMO_MATCH, scorecard.innings[0]);
  assert.equal(summary.highlights.length, 3);
  assert.match(summary.headline, /IND/);
});

test('Gemini health follows actual responses without exposing the key or prompt', async (t) => {
  const originalBackground = config.gemini.background;
  t.after(() => { config.gemini.background = originalBackground; });
  const originalKey = config.gemini.apiKey;
  t.after(() => { config.gemini.apiKey = originalKey; });
  const warnings = t.mock.method(console, 'warn', () => {});
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('private response', { status: 404 }));
  config.gemini.apiKey = '';
  assert.equal(getGeminiHealth().gemini.lastRequest, 'disabled');
  assert.equal(await generateWithGemini('private question'), null);
  assert.equal(request.mock.callCount(), 0);

  config.gemini.apiKey = 'test-only-secret';
  config.gemini.background = true;
  assert.equal(isBackgroundGeminiEnabled(), true);
  config.gemini.background = false;
  assert.equal(isBackgroundGeminiEnabled(), false);
  assert.equal(getGeminiHealth().gemini.lastRequest, 'untried');
  assert.equal(await generateWithGemini('private question'), null);
  assert.equal(getGeminiHealth().ai, 'grounded-fallback');
  assert.equal(getGeminiHealth().gemini.lastRequest, 'http-error');
  const [url, init] = request.mock.calls[0].arguments;
  assert.ok(!String(url).includes(config.gemini.apiKey));
  assert.equal(new Headers(init?.headers).get('x-goog-api-key'), config.gemini.apiKey);
  const log = JSON.stringify(warnings.mock.calls[0].arguments);
  assert.match(log, /404/);
  assert.doesNotMatch(log, /test-only-secret|private question|private response/);

  request.mock.mockImplementation(async () => Response.json({
    candidates: [{ content: { parts: [{ thought: true, text: 'internal' }, { text: 'Four!' }] } }],
  }));
  assert.equal(await generateWithGemini('question'), 'Four!');
  assert.equal(getGeminiHealth().ai, 'gemini');
  request.mock.mockImplementation(async () => Response.json({ candidates: [] }));
  assert.equal(await generateWithGemini('question'), null);
  assert.equal(getGeminiHealth().ai, 'grounded-fallback');
  assert.equal(getGeminiHealth().gemini.lastRequest, 'empty');
});
