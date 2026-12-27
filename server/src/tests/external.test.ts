import assert from 'node:assert/strict';
import test from 'node:test';
import { config } from '../config.js';
import {
  FALLBACK_REAL_MATCHES,
  fetchExternalMatches,
  normalizeCricApiMatches,
  resetExternalCacheForTests,
} from '../cricket/externalApi.js';

test('normalizeCricApiMatches maps fields and sorts live matches first', () => {
  const result = normalizeCricApiMatches([
    {
      id: 'ended-1',
      name: 'India vs Pakistan, Final',
      matchType: 'odi',
      status: 'India won by 4 wickets',
      venue: 'Eden Gardens, Kolkata',
      date: '2026-12-26',
      teams: ['India', 'Pakistan'],
      score: [{ inning: 'India Inning 1', r: 280, w: 6, o: 49.2 }],
      matchStarted: true,
      matchEnded: true,
    },
    {
      id: 'live-1',
      name: 'India vs Sri Lanka, 3rd T20I',
      matchType: 't20',
      status: 'India batting',
      venue: 'MCA Stadium, Pune',
      date: '2026-12-27',
      teams: ['India', 'Sri Lanka'],
      teamInfo: [
        { name: 'India', shortname: 'IND', img: 'https://example.com/ind.png' },
        { name: 'Sri Lanka', shortname: 'SL', img: 'https://example.com/sl.png' },
      ],
      score: [{ inning: 'India Inning 1', r: 102, w: 2, o: 5.5 }],
      matchStarted: true,
      matchEnded: false,
    },
    {
      id: 'upcoming-1',
      name: 'Australia vs England, 1st T20I',
      matchType: 't20',
      status: 'Match not started',
      venue: 'MCG, Melbourne',
      date: '2026-12-28',
      matchStarted: false,
      matchEnded: false,
    },
  ]);

  assert.equal(result.length, 3);
  assert.equal(result[0].id, 'live-1');
  assert.equal(result[0].status, 'live');
  assert.equal(result[0].format, 'T20');
  assert.equal(result[0].teams[0].shortName, 'IND');
  assert.equal(result[0].teams[1].shortName, 'SL');
  assert.equal(result[0].scores[0].runs, 102);

  assert.equal(result[1].id, 'upcoming-1');
  assert.equal(result[1].status, 'upcoming');
  assert.equal(result[1].teams[0].shortName, 'AUS');
  assert.equal(result[1].teams[1].shortName, 'ENG');

  assert.equal(result[2].id, 'ended-1');
  assert.equal(result[2].status, 'completed');
  assert.equal(result[2].teams[1].shortName, 'PAK');
});

test('fetchExternalMatches falls back cleanly when CRICKET_API_KEY is unset', async () => {
  const prevKey = config.cricketApi.apiKey;
  config.cricketApi.apiKey = '';
  resetExternalCacheForTests();
  try {
    const res = await fetchExternalMatches();
    assert.equal(res.configured, false);
    assert.equal(res.source, 'fallback');
    assert.equal(res.lastRequest, 'disabled');
    assert.equal(res.matches.length, FALLBACK_REAL_MATCHES.length);
  } finally {
    config.cricketApi.apiKey = prevKey;
    resetExternalCacheForTests();
  }
});

test('fetchExternalMatches caches live API results and serves stale cache on upstream error', async () => {
  const prevKey = config.cricketApi.apiKey;
  const prevTtl = config.cricketApi.cacheTtlMs;
  const prevFetch = globalThis.fetch;
  let calls = 0;

  config.cricketApi.apiKey = 'test-cricket-key-do-not-leak';
  config.cricketApi.cacheTtlMs = 60_000;
  resetExternalCacheForTests();

  globalThis.fetch = (async () => {
    calls += 1;
    if (calls === 1) {
      return new Response(
        JSON.stringify({
          status: 'success',
          data: [
            {
              id: 'api-live-1',
              name: 'India vs Sri Lanka, 3rd T20I',
              matchType: 't20',
              status: 'Live',
              venue: 'Pune',
              date: '2026-12-27',
              teams: ['India', 'Sri Lanka'],
              score: [{ inning: 'India Inning 1', r: 120, w: 2, o: 7.1 }],
              matchStarted: true,
              matchEnded: false,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response('rate limit', { status: 429 });
  }) as typeof fetch;

  try {
    const first = await fetchExternalMatches();
    assert.equal(first.source, 'cricketdata');
    assert.equal(first.lastRequest, 'ok');
    assert.equal(first.matches[0].scores[0].runs, 120);
    assert.equal(calls, 1);

    // Second call uses cache without hitting upstream again
    const cached = await fetchExternalMatches();
    assert.equal(cached.source, 'cache');
    assert.equal(cached.stale, false);
    assert.equal(calls, 1);

    // Forced refresh fails with 429 -> serves stale cache instead of crashing
    const stale = await fetchExternalMatches({ forceRefresh: true });
    assert.equal(stale.source, 'cache');
    assert.equal(stale.stale, true);
    assert.equal(stale.lastRequest, 'http-error');
    assert.equal(stale.matches[0].id, 'api-live-1');
    assert.ok(!JSON.stringify(stale).includes('test-cricket-key-do-not-leak'));
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = prevFetch;
    config.cricketApi.apiKey = prevKey;
    config.cricketApi.cacheTtlMs = prevTtl;
    resetExternalCacheForTests();
  }
});
