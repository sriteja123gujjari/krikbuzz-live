import assert from 'node:assert/strict';
import test from 'node:test';
import WebSocket from 'ws';
import { createApp } from '../app.js';
import { SqliteDatabase } from '../db/sqlite.js';
import { seedDatabase } from '../db/seed.js';
import { InMemoryPubSub } from '../realtime/pubsub.js';
import { config } from '../config.js';
import { chatRateLimiter } from '../middleware/rateLimit.js';

interface WsBallMsg {
  type: string;
  seq?: number;
  [key: string]: unknown;
}

function waitForOpen(ws: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    if (ws.readyState === WebSocket.OPEN) return resolve();
    ws.once('open', () => resolve());
    ws.once('error', reject);
  });
}

test('full contract test: auth, RBAC, replay, predictions, chat 429/422, grounded ask, and 50 concurrent WS clients < 1s', async () => {
  chatRateLimiter.reset();
  const db = new SqliteDatabase(':memory:');
  await db.init();
  await seedDatabase(db);
  const pubsub = new InMemoryPubSub();
  const instance = createApp(db, pubsub);

  await new Promise<void>((resolve) => instance.server.listen(0, '127.0.0.1', resolve));
  const address = instance.server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const wsUrl = `ws://127.0.0.1:${address.port}/ws`;

  try {
    // 1. Health check
    const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json() as Promise<{ status: string }>);
    assert.equal(health.status, 'ok');

    // 2. Auth signup (role must ALWAYS be fan even if client tries role: admin!)
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'tester@example.com',
        password: 'Password123!',
        name: 'Contract Tester',
        role: 'admin',
      }),
    });
    assert.equal(signupRes.status, 201);
    const fanAuth = (await signupRes.json()) as { token: string; user: { role: string; email: string } };
    assert.equal(fanAuth.user.role, 'fan');
    assert.ok(fanAuth.token.length > 20);

    // 3. Admin login
    const adminRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: config.admin.email,
        password: config.admin.password,
      }),
    });
    assert.equal(adminRes.status, 200);
    const adminAuth = (await adminRes.json()) as { token: string; user: { role: string } };
    assert.equal(adminAuth.user.role, 'admin');

    // 4. Simulate is admin-only
    const unauthSim = await fetch(`${baseUrl}/api/matches/demo/simulate`, { method: 'POST' });
    assert.equal(unauthSim.status, 401);

    const fanSim = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fanAuth.token}` },
    });
    assert.equal(fanSim.status, 403);

    // 5. Prediction BEFORE over 1 starts succeeds, duplicate returns 409
    const pred1 = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanAuth.token}` },
      body: JSON.stringify({ innings: 1, over: 1, bucket: '6-10' }),
    });
    assert.equal(pred1.status, 201);

    const dupPred = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanAuth.token}` },
      body: JSON.stringify({ innings: 1, over: 1, bucket: '11+' }),
    });
    assert.equal(dupPred.status, 409);

    // 6. Bowl 2 balls as admin -> verify sequence and locking of over 1
    for (const outcome of ['4', '6']) {
      const sim = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
        body: JSON.stringify({ action: 'ball', outcome }),
      });
      assert.equal(sim.status, 200);
    }

    // Over 1 has started -> new fan predicting over 1 gets 409 locked
    const fan2Res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'late@example.com', password: 'Password123!', name: 'Late Fan' }),
    });
    const fan2Auth = (await fan2Res.json()) as { token: string };
    const lockedPred = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fan2Auth.token}` },
      body: JSON.stringify({ innings: 1, over: 1, bucket: '0-5' }),
    });
    assert.equal(lockedPred.status, 409);

    // 7. GET /api/matches/:id/balls?since=1 returns only seq > 1
    const sinceRes = await fetch(`${baseUrl}/api/matches/demo/balls?since=1`).then(
      (r) => r.json() as Promise<{ balls: Array<{ seq: number }> }>
    );
    assert.equal(sinceRes.balls.length, 1);
    assert.equal(sinceRes.balls[0].seq, 2);

    // 8. Complete over 1 (4 more legal balls of 0 runs -> total 10 runs => bucket "6-10" => exact hit = 10 pts!)
    for (let i = 0; i < 4; i++) {
      await fetch(`${baseUrl}/api/matches/demo/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
        body: JSON.stringify({ action: 'ball', outcome: '0' }),
      });
    }

    const lbRes = await fetch(`${baseUrl}/api/matches/demo/leaderboard`).then(
      (r) => r.json() as Promise<{ leaderboard: Array<{ name: string; points: number }> }>
    );
    assert.equal(lbRes.leaderboard[0].name, 'Contract Tester');
    assert.equal(lbRes.leaderboard[0].points, 10);

    // 9. Chat moderation returns 422, rate limit (5 / 10s) returns 429 on 6th msg
    const badChat = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fanAuth.token}` },
      body: JSON.stringify({ text: 'you are a fucking cheat' }),
    });
    assert.equal(badChat.status, 422);

    // Note: the blocked message counted against the window or let's use fan2 for clean 5-then-6 check
    for (let i = 1; i <= 5; i++) {
      const ok = await fetch(`${baseUrl}/api/matches/demo/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fan2Auth.token}` },
        body: JSON.stringify({ text: `Great over #${i}!` }),
      });
      assert.equal(ok.status, 201);
    }
    const sixth = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fan2Auth.token}` },
      body: JSON.stringify({ text: 'Message 6 should be rate limited' }),
    });
    assert.equal(sixth.status, 429);

    // 10. Ask the match returns grounded answer & refuses unanswerable question
    const askGood = (await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    }).then((r) => r.json())) as { answer: string };
    assert.match(askGood.answer, /10/);

    const askBad = (await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What is the weather forecast tomorrow?' }),
    }).then((r) => r.json())) as { answer: string; refused: boolean };
    assert.equal(askBad.refused, true);

    // 11. Reconnect replay: client connects with since=2 and gets seq 3, 4, 5, 6 in order
    const replayClient = new WebSocket(`${wsUrl}?matchId=demo&since=2`);
    const replayedSeqs: number[] = [];
    const replayDone = new Promise<void>((resolve) => {
      replayClient.on('message', (data) => {
        const msg = JSON.parse(String(data)) as WsBallMsg;
        if (msg.type === 'ball' && typeof msg.seq === 'number') {
          replayedSeqs.push(msg.seq);
          if (replayedSeqs.length === 4) resolve();
        }
      });
    });
    await replayDone;
    assert.deepEqual(replayedSeqs, [3, 4, 5, 6]);
    replayClient.close();

    // 12. 50 concurrent WebSocket clients must ALL receive next ball (seq 7) within 1 second
    const CLIENTS = 50;
    const sockets = Array.from({ length: CLIENTS }, () => new WebSocket(`${wsUrl}?matchId=demo`));
    await Promise.all(sockets.map(waitForOpen));

    const receivePromises = sockets.map(
      (ws) =>
        new Promise<number>((resolve, reject) => {
          const timer = setTimeout(() => reject(new Error('Client timed out waiting for ball')), 1000);
          ws.on('message', (data) => {
            const msg = JSON.parse(String(data)) as WsBallMsg;
            if (msg.type === 'ball' && msg.seq === 7) {
              clearTimeout(timer);
              resolve(Date.now());
            }
          });
        })
    );

    const tStart = Date.now();
    await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
      body: JSON.stringify({ action: 'ball', outcome: '1' }),
    });

    const arrivalTimes = await Promise.all(receivePromises);
    const maxLatencyMs = Math.max(...arrivalTimes) - tStart;
    assert.ok(maxLatencyMs < 1000, `Expected all 50 clients within 1000ms, got ${maxLatencyMs}ms`);
    console.log(`[contract] All ${CLIENTS} WebSocket clients received seq #7 in max ${maxLatencyMs}ms`);

    sockets.forEach((ws) => ws.close());
  } finally {
    await instance.close();
    await pubsub.close();
    await db.close();
  }
});
