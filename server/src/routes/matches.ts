import { Router } from 'express';
import { z } from 'zod';
import { computeMatchScorecard } from '../cricket/engine.js';
import type { ForcedOutcome, MatchSimulator } from '../cricket/simulator.js';
import type { Database } from '../db/index.js';
import { requireAdmin } from '../middleware/auth.js';

const simulateSchema = z.object({
  action: z.enum(['ball', 'start', 'pause', 'reset']).optional().default('ball'),
  outcome: z.enum(['0', '1', '2', '3', '4', '6', 'W', 'Wd', 'Nb']).optional(),
});

export function createMatchesRouter(
  db: Database,
  simulator: MatchSimulator,
  getViewerCount?: (matchId: string) => number
): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    try {
      const matches = await db.getMatches();
      const enriched = await Promise.all(
        matches.map(async (match) => {
          const cycleBalls = await db.getBallsForCycle(match.id, match.cycle);
          const scorecard = computeMatchScorecard(match, cycleBalls);
          scorecard.latestSeq = await db.getLatestSeq(match.id);
          return {
            ...match,
            status: scorecard.status,
            simulating: simulator.isRunning(match.id),
            scorecard,
          };
        })
      );
      res.json({ matches: enriched });
    } catch (err) {
      console.error('[matches] List error:', err);
      res.status(500).json({ error: 'Failed to load matches.' });
    }
  });

  router.get('/:id', async (req, res) => {
    try {
      const match = await db.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }
      const cycleBalls = await db.getBallsForCycle(match.id, match.cycle);
      const scorecard = computeMatchScorecard(match, cycleBalls);
      scorecard.latestSeq = await db.getLatestSeq(match.id);
      const summaries = await db.getInningsSummaries(match.id, match.cycle);
      res.json({
        match: {
          ...match,
          status: scorecard.status,
          simulating: simulator.isRunning(match.id),
        },
        scorecard,
        summaries,
        viewers: getViewerCount ? getViewerCount(match.id) : 0,
      });
    } catch (err) {
      console.error('[matches] Get error:', err);
      res.status(500).json({ error: 'Failed to load match.' });
    }
  });

  router.get('/:id/balls', async (req, res) => {
    try {
      const match = await db.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }
      const rawSince = req.query.since;
      const since =
        typeof rawSince === 'string' && rawSince.trim() !== '' && !Number.isNaN(Number(rawSince))
          ? Math.max(0, Math.floor(Number(rawSince)))
          : 0;
      const rawLimit = Number(req.query.limit);
      const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(2000, Math.floor(rawLimit)) : 500;
      const balls = await db.getBallsSince(match.id, since, limit);
      const latestSeq = await db.getLatestSeq(match.id);
      res.json({ balls, since, latestSeq });
    } catch (err) {
      console.error('[matches] Balls error:', err);
      res.status(500).json({ error: 'Failed to fetch balls.' });
    }
  });

  router.get('/:id/scorecard', async (req, res) => {
    try {
      const match = await db.getMatchById(req.params.id);
      if (!match) {
        res.status(404).json({ error: 'Match not found.' });
        return;
      }
      const cycleBalls = await db.getBallsForCycle(match.id, match.cycle);
      const scorecard = computeMatchScorecard(match, cycleBalls);
      scorecard.latestSeq = await db.getLatestSeq(match.id);
      const summaries = await db.getInningsSummaries(match.id, match.cycle);
      res.json({ match, scorecard, summaries });
    } catch (err) {
      console.error('[matches] Scorecard error:', err);
      res.status(500).json({ error: 'Failed to load scorecard.' });
    }
  });

  // Admin-only simulator control
  router.post('/:id/simulate', requireAdmin, async (req, res) => {
    const matchId = String(req.params.id);
    const match = await db.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = simulateSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid simulate request.' });
      return;
    }

    try {
      const { action, outcome } = parsed.data;
      if (action === 'start') {
        simulator.start(match.id);
        res.json({ status: 'started', matchId: match.id, simulating: true });
        return;
      }
      if (action === 'pause') {
        simulator.pause(match.id);
        res.json({ status: 'paused', matchId: match.id, simulating: false });
        return;
      }
      if (action === 'reset') {
        const result = await simulator.resetMatchCycle(match.id);
        res.json({ status: 'reset', matchId: match.id, cycle: result.cycle, scorecard: result.scorecard });
        return;
      }

      const result = await simulator.bowlNextBall(match.id, outcome as ForcedOutcome | undefined);
      if (!result) {
        res.status(409).json({
          error: 'Could not bowl delivery (match may be completed or a delivery is already in progress).',
        });
        return;
      }
      res.json({
        status: 'bowled',
        ball: result.ball,
        scorecard: result.scorecard,
      });
    } catch (err) {
      console.error('[matches] Simulate error:', err);
      res.status(500).json({ error: 'Simulation step failed.' });
    }
  });

  return router;
}
