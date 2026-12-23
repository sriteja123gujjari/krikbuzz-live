import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { moderateChatMessage } from '../ai/moderation.js';
import type { Database } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/rateLimit.js';
import type { RealtimeHub } from '../realtime/hub.js';

const chatSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty.').max(280, 'Message max length is 280 characters.'),
});

export function createChatRouter(db: Database, hub: RealtimeHub): Router {
  const router = Router();

  router.get('/:id/chat', async (req, res) => {
    const match = await db.getMatchById(req.params.id);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }
    const messages = await db.getRecentChatMessages(match.id, 60);
    res.json({ messages });
  });

  router.post('/:id/chat', requireAuth, async (req, res) => {
    const matchId = String(req.params.id);
    const match = await db.getMatchById(matchId);
    if (!match) {
      res.status(404).json({ error: 'Match not found.' });
      return;
    }

    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid message.' });
      return;
    }

    // M5: Rate limit 5 messages per 10 seconds per user per match
    const limitKey = `${match.id}:${req.user!.id}`;
    const limitResult = chatRateLimiter.check(limitKey);
    if (!limitResult.allowed) {
      res.setHeader('Retry-After', String(limitResult.retryAfterSeconds));
      res.status(429).json({
        error: `Slow down! You can send 5 messages every 10 seconds. Try again in ${limitResult.retryAfterSeconds}s.`,
        code: 'RATE_LIMITED',
        retryAfterSeconds: limitResult.retryAfterSeconds,
      });
      return;
    }

    // M5: AI moderation blocks abuse with HTTP 422
    const moderation = await moderateChatMessage(parsed.data.text);
    if (!moderation.allowed) {
      res.status(422).json({
        error: moderation.reason || 'Message blocked by moderation.',
        code: 'MODERATION_BLOCKED',
        reason: moderation.reason,
        method: moderation.method,
      });
      return;
    }

    try {
      const message = await db.insertChatMessage({
        id: crypto.randomUUID(),
        matchId: match.id,
        userId: req.user!.id,
        userName: req.user!.name,
        userRole: req.user!.role,
        text: parsed.data.text,
        createdAt: new Date().toISOString(),
      });

      await hub.broadcast(match.id, {
        type: 'chat',
        ...message,
      });

      res.status(201).json({ message });
    } catch (err) {
      console.error('[chat] Post error:', err);
      res.status(500).json({ error: 'Could not send message.' });
    }
  });

  return router;
}
