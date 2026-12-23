import { EventEmitter } from 'node:events';
import { Redis } from 'ioredis';

export interface PubSubAdapter {
  readonly mode: 'memory' | 'redis';
  publish(channel: string, payload: string): Promise<void>;
  subscribe(channel: string, handler: (payload: string) => void): Promise<void>;
  close(): Promise<void>;
}

/**
 * Default single-instance in-process pub/sub.
 */
export class InMemoryPubSub implements PubSubAdapter {
  readonly mode = 'memory' as const;
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  async publish(channel: string, payload: string): Promise<void> {
    this.emitter.emit(channel, payload);
  }

  async subscribe(channel: string, handler: (payload: string) => void): Promise<void> {
    this.emitter.on(channel, handler);
  }

  async close(): Promise<void> {
    this.emitter.removeAllListeners();
  }
}

/**
 * G1: Redis Pub/Sub adapter so multiple backend instances can fan out
 * every ball/chat/summary message to all connected WebSocket clients.
 */
export class RedisPubSub implements PubSubAdapter {
  readonly mode = 'redis' as const;
  private pub: Redis;
  private sub: Redis;
  private handlers = new Map<string, Set<(payload: string) => void>>();

  constructor(redisUrl: string) {
    this.pub = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 3 });
    this.sub = new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 3 });

    this.sub.on('message', (channel: string, message: string) => {
      const set = this.handlers.get(channel);
      if (set) {
        for (const fn of set) fn(message);
      }
    });
  }

  async connect(): Promise<void> {
    await Promise.all([this.pub.connect(), this.sub.connect()]);
  }

  async publish(channel: string, payload: string): Promise<void> {
    await this.pub.publish(channel, payload);
  }

  async subscribe(channel: string, handler: (payload: string) => void): Promise<void> {
    let set = this.handlers.get(channel);
    if (!set) {
      set = new Set();
      this.handlers.set(channel, set);
      await this.sub.subscribe(channel);
    }
    set.add(handler);
  }

  async close(): Promise<void> {
    await Promise.allSettled([this.pub.quit(), this.sub.quit()]);
  }
}

export async function createPubSub(redisUrl: string): Promise<PubSubAdapter> {
  if (!redisUrl) {
    console.log('[pubsub] Using in-memory pub/sub (single instance mode)');
    return new InMemoryPubSub();
  }
  try {
    const adapter = new RedisPubSub(redisUrl);
    await adapter.connect();
    console.log('[pubsub] Connected to Redis pub/sub (multi-instance scaling enabled)');
    return adapter;
  } catch (err) {
    console.warn('[pubsub] Redis connection failed, falling back to in-memory:', (err as Error).message);
    return new InMemoryPubSub();
  }
}
