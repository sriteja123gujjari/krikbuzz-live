import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { DuplicateError, type Database } from '../db/index.js';
import { hashPassword, requireAuth, signToken, verifyPassword } from '../middleware/auth.js';

const signupSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

function sanitizeUser(u: { id: string; email: string; name: string; role: string; createdAt: string }) {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    createdAt: u.createdAt,
  };
}

export function createAuthRouter(db: Database): Router {
  const router = Router();

  router.post('/signup', async (req, res) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid signup data.' });
      return;
    }

    try {
      // Server ALWAYS assigns role "fan" on public signup — never trusts client input!
      const user = await db.createUser({
        id: crypto.randomUUID(),
        email: parsed.data.email.toLowerCase(),
        name: parsed.data.name,
        passwordHash: hashPassword(parsed.data.password),
        role: 'fan',
        createdAt: new Date().toISOString(),
      });

      const token = signToken(user);
      res.status(201).json({
        token,
        user: sanitizeUser(user),
      });
    } catch (err) {
      if (err instanceof DuplicateError) {
        res.status(409).json({ error: err.message });
        return;
      }
      console.error('[auth] Signup error:', err);
      res.status(500).json({ error: 'Could not create account.' });
    }
  });

  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login data.' });
      return;
    }

    try {
      const user = await db.getUserByEmail(parsed.data.email.toLowerCase());
      if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signToken(user);
      res.json({
        token,
        user: sanitizeUser(user),
      });
    } catch (err) {
      console.error('[auth] Login error:', err);
      res.status(500).json({ error: 'Could not log in.' });
    }
  });

  router.get('/me', requireAuth, async (req, res) => {
    const user = await db.getUserById(req.user!.id);
    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: sanitizeUser(user) });
  });

  return router;
}
