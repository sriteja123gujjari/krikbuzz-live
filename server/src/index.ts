import { createApp } from './app.js';
import { config } from './config.js';
import { createDatabase } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { createPubSub } from './realtime/pubsub.js';

async function main(): Promise<void> {
  const db = await createDatabase();
  await seedDatabase(db);
  const pubsub = await createPubSub(config.redisUrl);

  const instance = createApp(db, pubsub);

  instance.server.listen(config.port, '0.0.0.0', () => {
    console.log(`[server] Krikbuzz Live listening on http://localhost:${config.port}`);
    console.log(`[server] WebSocket endpoint at ws://localhost:${config.port}/ws?matchId=demo&since=0`);

    if (config.simulator.enabled) {
      instance.simulator.start('demo');
    }
  });

  const shutdown = async () => {
    console.log('\n[server] Shutting down gracefully...');
    await instance.close();
    await pubsub.close();
    await db.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
