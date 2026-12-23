import { Router } from 'express';
import type { Database } from '../db/index.js';
import type { RealtimeHub } from '../realtime/hub.js';
import type { PubSubAdapter } from '../realtime/pubsub.js';
import { isGeminiEnabled } from '../ai/gemini.js';

export function createHealthRouter(db: Database, hub: RealtimeHub, pubsub: PubSubAdapter): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      db: db.kind,
      pubsub: pubsub.mode,
      ai: isGeminiEnabled() ? 'gemini' : 'grounded-fallback',
      wsClients: hub.getClientCount(),
    });
  });

  return router;
}
