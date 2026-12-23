import { Router } from 'express';
import { z } from 'zod';
import { answerMatchQuestion } from '../ai/ask.js';
import { computeMatchScorecard } from '../cricket/engine.js';
import type { Database } from '../db/index.js';
import { optionalAuth } from '../middleware/auth.js';
import { askRateLimiter } from '../middleware/rateLimit.js';

const askSchema = z.object({
  question: z.string().trim().min(2, 'Please enter a question.').max(300, 'Question is too long.'),
});

export function createAskRouter(db: Database): Router {
  const router = Router();

  router.post('/:id/ask', optionalAuth, async (req, res) => {
    const matchId = String(req.params.id);
    const match = await db.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const rateKey = req.user?.id || req.ip || 'anon';
    const rate = askRateLimiter.check(`ask:${rateKey}`);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many questions. Try again in ${rate.retryAfterSeconds}s.`,
      });
      return;
    }

    const parsed = askSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question.' });
      return;
    }

    try {
      const cycleBalls = await db.getBallsForCycle(match.id, match.cycle);
      const scorecard = computeMatchScorecard(match, cycleBalls);
      const result = await answerMatchQuestion(parsed.data.question, match, scorecard, cycleBalls);
      res.json(result);
    } catch (err) {
      console.error('[ask] Error:', err);
      res.status(500).json({ error: 'Could not answer the question right now.' });
    }
  });

  return router;
}
