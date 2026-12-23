import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { isPredictionOverLocked } from '../cricket/engine.js';
import { DuplicateError, type Database } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const predictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(50),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export function createPredictionsRouter(db: Database): Router {
  const router = Router();

  router.post('/:id/predictions', requireAuth, async (req, res) => {
    const matchId = String(req.params.id);
    const match = await db.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = predictionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid prediction. Bucket must be 0-5, 6-10, or 11+.',
      });
      return;
    }

    const { innings, over, bucket } = parsed.data;
    if (over > match.maxOvers) {
      res.status(400).json({ error: `Over must be between 1 and ${match.maxOvers}.` });
      return;
    }

    const cycleBalls = await db.getBallsForCycle(match.id, match.cycle);
    const lockCheck = isPredictionOverLocked(match, cycleBalls, innings, over);
    if (lockCheck.locked) {
      res.status(409).json({
        error: lockCheck.reason || 'Predictions for this over are locked.',
        code: 'OVER_LOCKED',
      });
      return;
    }

    try {
      const prediction = await db.createPrediction({
        id: crypto.randomUUID(),
        matchId: match.id,
        userId: req.user!.id,
        cycle: match.cycle,
        innings,
        over,
        bucket,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ prediction });
    } catch (err) {
      if (err instanceof DuplicateError) {
        res.status(409).json({ error: err.message, code: 'DUPLICATE_PREDICTION' });
        return;
      }
      console.error('[predictions] Create error:', err);
      res.status(500).json({ error: 'Could not save prediction.' });
    }
  });

  router.get('/:id/predictions/me', requireAuth, async (req, res) => {
    const matchId = String(req.params.id);
    const match = await db.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const predictions = await db.getUserPredictions(match.id, req.user!.id, match.cycle);
    res.json({ predictions });
  });

  router.get('/:id/leaderboard', async (req, res) => {
    const matchId = String(req.params.id);
    const match = await db.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const leaderboard = await db.getLeaderboard(match.id);
    res.json({ leaderboard });
  });

  return router;
}
