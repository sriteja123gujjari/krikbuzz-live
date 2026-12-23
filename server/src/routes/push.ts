import crypto from 'node:crypto';
import { Router } from 'express';
import webpush from 'web-push';
import { z } from 'zod';
import { config } from '../config.js';
import type { Database } from '../db/index.js';
import { optionalAuth } from '../middleware/auth.js';

const subSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
});

let vapidConfigured = false;
if (config.vapid.publicKey && config.vapid.privateKey) {
  try {
    webpush.setVapidDetails(config.vapid.subject, config.vapid.publicKey, config.vapid.privateKey);
    vapidConfigured = true;
  } catch (err) {
    console.warn('[push] Invalid VAPID keys, Web Push disabled:', (err as Error).message);
  }
}

export function isPushEnabled(): boolean {
  return vapidConfigured;
}

export async function sendWicketPush(
  db: Database,
  payload: { title: string; body: string; matchId: string }
): Promise<void> {
  if (!vapidConfigured) return;
  const subs = await db.getAllPushSubscriptions();
  if (subs.length === 0) return;

  const data = JSON.stringify({
    ...payload,
    icon: '/icon-192.svg',
    tag: `wicket-${payload.matchId}`,
  });

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, data);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db.deletePushSubscription(sub.endpoint);
        }
      }
    })
  );
}

export function createPushRouter(db: Database): Router {
  const router = Router();

  router.get('/vapid-public-key', (_req, res) => {
    res.json({
      enabled: vapidConfigured,
      publicKey: vapidConfigured ? config.vapid.publicKey : null,
    });
  });

  router.post('/subscribe', optionalAuth, async (req, res) => {
    const parsed = subSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid push subscription.' });
      return;
    }
    try {
      await db.savePushSubscription({
        id: crypto.randomUUID(),
        userId: req.user?.id || null,
        endpoint: parsed.data.endpoint,
        keys: parsed.data.keys,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ subscribed: true, enabled: vapidConfigured });
    } catch (err) {
      console.error('[push] Subscribe error:', err);
      res.status(500).json({ error: 'Could not save subscription.' });
    }
  });

  return router;
}
