import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { generateBallCommentary } from './ai/commentary.js';
import { generateInningsSummary } from './ai/summary.js';
import { config } from './config.js';
import { MatchSimulator } from './cricket/simulator.js';
import type { Database } from './db/index.js';
import { RealtimeHub } from './realtime/hub.js';
import type { PubSubAdapter } from './realtime/pubsub.js';
import { createAskRouter } from './routes/ask.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import { createExternalRouter } from './routes/external.js';
import { createHealthRouter } from './routes/health.js';
import { createMatchesRouter } from './routes/matches.js';
import { createPredictionsRouter } from './routes/predictions.js';
import { createPushRouter, sendWicketPush } from './routes/push.js';

export interface AppInstance {
  app: express.Express;
  server: http.Server;
  hub: RealtimeHub;
  simulator: MatchSimulator;
  close(): Promise<void>;
}

export function createApp(db: Database, pubsub: PubSubAdapter): AppInstance {
  const app = express();
  const server = http.createServer(app);
  const hub = new RealtimeHub(server, db, pubsub);

  app.set('trust proxy', 1);
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const simulator = new MatchSimulator(
    db,
    {
      onBall: (ball, scorecard) => {
        // 1. Broadcast ball immediately (< 50ms) — never wait for LLM!
        void hub.broadcast(ball.matchId, {
          ...ball,
          type: 'ball',
          scorecard,
        });

        // 2. Generate 1-line AI commentary asynchronously and patch feed when ready
        void generateBallCommentary(ball, scorecard)
          .then(async (commentary) => {
            await db.updateBallCommentary(ball.matchId, ball.seq, commentary);
            await hub.broadcast(ball.matchId, {
              type: 'commentary',
              matchId: ball.matchId,
              seq: ball.seq,
              commentary,
            });
          })
          .catch((err) => console.error('[ai] Commentary error:', err));

        // 3. Fire Web Push alert on wickets (Bonus)
        if (ball.isWicket) {
          const inn = scorecard.innings.find((i) => i.innings === ball.innings);
          void sendWicketPush(db, {
            title: `WICKET! ${ball.dismissedPlayer || ball.batsman} out`,
            body: `${ball.bowler} strikes (${ball.wicketType}). ${inn ? `${inn.battingShortName} ${inn.runs}/${inn.wickets} (${inn.overs})` : ''}`,
            matchId: ball.matchId,
          }).catch(() => {});
        }
      },
      onOverScored: (payload) => {
        void db.getLeaderboard(payload.matchId).then((leaderboard) => {
          void hub.broadcast(payload.matchId, {
            type: 'prediction_scored',
            ...payload,
            leaderboard,
          });
        });
      },
      onInningsComplete: async (match, scorecard, inningsNumber) => {
        const inn = scorecard.innings.find((i) => i.innings === inningsNumber);
        if (!inn) return;
        const summary = await generateInningsSummary(match, inn);
        await db.saveInningsSummary(summary);
        await hub.broadcast(match.id, {
          type: 'innings_summary',
          summary,
        });
        return summary;
      },
      onMatchReset: (matchId, newCycle, scorecard) => {
        void hub.broadcast(matchId, {
          type: 'match_reset',
          matchId,
          cycle: newCycle,
          scorecard,
        });
      },
    },
    config.simulator.intervalMs,
    config.simulator.inningsBreakMs,
    config.simulator.matchBreakMs
  );

  // API routes matching required contract exactly
  app.use('/api/health', createHealthRouter(db, hub, pubsub));
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/matches', createMatchesRouter(db, simulator, (id) => hub.getClientCount(id)));
  app.use('/api/matches', createPredictionsRouter(db));
  app.use('/api/matches', createChatRouter(db, hub));
  app.use('/api/matches', createAskRouter(db));
  app.use('/api/external', createExternalRouter());
  app.use('/api/push', createPushRouter(db));

  // Unknown API route returns JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Serve Next.js static export (client/out) in production / after `npm run build`
  const clientOut = path.resolve(process.cwd(), 'client', 'out');
  if (fs.existsSync(clientOut)) {
    app.use(
      express.static(clientOut, {
        extensions: ['html'],
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(clientOut, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'Krikbuzz Live API',
        status: 'ok',
        hint: 'Run `npm run build` to serve the Next.js frontend from this server, or `npm run dev` for development.',
      });
    });
  }

  return {
    app,
    server,
    hub,
    simulator,
    async close() {
      simulator.stopAll();
      hub.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}
