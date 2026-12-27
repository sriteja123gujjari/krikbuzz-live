import type { IncomingMessage } from 'node:http';
import type { Server as HttpServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import type { Database } from '../db/index.js';
import type { Ball } from '../types.js';
import type { PubSubAdapter } from './pubsub.js';

interface ClientState {
  ws: WebSocket;
  matchId: string;
  replaying: boolean;
  pendingQueue: Array<{ seq?: number; raw: string }>;
  maxSentSeq: number;
  isAlive: boolean;
}

const CHANNEL_PREFIX = 'krikbuzz:match:';

export class RealtimeHub {
  private wss: WebSocketServer;
  private rooms = new Map<string, Set<ClientState>>();
  private subscribedChannels = new Set<string>();
  private heartbeatTimer: NodeJS.Timeout;

  constructor(
    server: HttpServer,
    private readonly db: Database,
    private readonly pubsub: PubSubAdapter
  ) {
    this.wss = new WebSocketServer({ noServer: true });

    server.on('upgrade', (req, socket, head) => {
      try {
        const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        if (url.pathname !== '/ws') {
          socket.destroy();
          return;
        }
        this.wss.handleUpgrade(req, socket, head, (ws) => {
          this.wss.emit('connection', ws, req);
        });
      } catch {
        socket.destroy();
      }
    });

    this.wss.on('connection', (ws, req) => {
      void this.handleConnection(ws, req);
    });

    this.heartbeatTimer = setInterval(() => {
      for (const clients of this.rooms.values()) {
        for (const client of clients) {
          if (!client.isAlive) {
            clients.delete(client);
            client.ws.terminate();
            continue;
          }
          client.isAlive = false;
          if (client.ws.readyState === WebSocket.OPEN) {
            client.ws.ping();
          }
        }
      }
    }, 30_000);
    this.heartbeatTimer.unref?.();
  }

  private async ensureChannelSubscribed(matchId: string): Promise<void> {
    const channel = `${CHANNEL_PREFIX}${matchId}`;
    if (this.subscribedChannels.has(channel)) return;
    this.subscribedChannels.add(channel);

    await this.pubsub.subscribe(channel, (raw) => {
      this.fanOutLocal(matchId, raw);
    });
  }

  private fanOutLocal(matchId: string, raw: string): void {
    const clients = this.rooms.get(matchId);
    if (!clients || clients.size === 0) return;

    let seq: number | undefined;
    try {
      const parsed = JSON.parse(raw) as { type?: string; seq?: number };
      if (parsed.type === 'ball' && typeof parsed.seq === 'number') {
        seq = parsed.seq;
      }
    } catch {
      // ignore malformed
    }

    for (const client of clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (client.replaying) {
        // Buffer live events while DB replay is in flight so no ball is ever dropped or out-of-order!
        client.pendingQueue.push({ seq, raw });
        continue;
      }
      if (seq !== undefined) {
        if (seq <= client.maxSentSeq) continue; // Deduplicate
        client.maxSentSeq = seq;
      }
      client.ws.send(raw);
    }
  }

  async broadcast(matchId: string, event: Record<string, unknown>): Promise<void> {
    await this.ensureChannelSubscribed(matchId);
    const raw = JSON.stringify(event);
    await this.pubsub.publish(`${CHANNEL_PREFIX}${matchId}`, raw);
  }

  private ballToMessage(ball: Ball): string {
    return JSON.stringify({
      ...ball,
      type: 'ball',
    });
  }

  private async handleConnection(ws: WebSocket, req: IncomingMessage): Promise<void> {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const matchId = url.searchParams.get('matchId') || 'demo';
    const sinceParam = url.searchParams.get('since');
    const hasSince = sinceParam !== null && sinceParam.trim() !== '' && !Number.isNaN(Number(sinceParam));
    const sinceSeq = hasSince ? Math.max(0, Math.floor(Number(sinceParam))) : null;

    await this.ensureChannelSubscribed(matchId);

    const client: ClientState = {
      ws,
      matchId,
      replaying: sinceSeq !== null,
      pendingQueue: [],
      maxSentSeq: sinceSeq ?? 0,
      isAlive: true,
    };

    let room = this.rooms.get(matchId);
    if (!room) {
      room = new Set();
      this.rooms.set(matchId, room);
    }
    room.add(client);
    this.broadcastViewerCount(matchId);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    ws.on('close', () => {
      const r = this.rooms.get(matchId);
      if (r) {
        r.delete(client);
        if (r.size === 0) this.rooms.delete(matchId);
      }
      this.broadcastViewerCount(matchId);
    });

    ws.on('error', () => {
      const r = this.rooms.get(matchId);
      if (r) r.delete(client);
      this.broadcastViewerCount(matchId);
    });

    // If client requests replay (`since=<seq>`), send every missed ball strictly in order BEFORE flushing live queue
    if (sinceSeq !== null) {
      try {
        const missed = await this.db.getBallsSince(matchId, sinceSeq, 2000);
        for (const ball of missed) {
          if (ws.readyState !== WebSocket.OPEN) break;
          if (ball.seq > client.maxSentSeq) {
            ws.send(this.ballToMessage(ball));
            client.maxSentSeq = ball.seq;
          }
        }
      } catch (err) {
        console.error(`[ws] Replay error for ${matchId} since=${sinceSeq}:`, err);
      } finally {
        client.replaying = false;
        // Flush buffered live events with strict monotonic dedupe
        for (const item of client.pendingQueue) {
          if (ws.readyState !== WebSocket.OPEN) break;
          if (item.seq !== undefined) {
            if (item.seq <= client.maxSentSeq) continue;
            client.maxSentSeq = item.seq;
          }
          ws.send(item.raw);
        }
        client.pendingQueue = [];
      }
    } else {
      const latestSeq = await this.db.getLatestSeq(matchId).catch(() => 0);
      client.maxSentSeq = latestSeq;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'connected',
            matchId,
            latestSeq,
            pubsubMode: this.pubsub.mode,
          })
        );
      }
    }
  }

  private broadcastViewerCount(matchId: string): void {
    const r = this.rooms.get(matchId);
    if (!r || r.size === 0) return;
    const raw = JSON.stringify({
      type: 'viewers',
      matchId,
      count: r.size,
    });
    for (const c of r) {
      if (c.ws.readyState === WebSocket.OPEN && !c.replaying) {
        c.ws.send(raw);
      }
    }
  }

  getClientCount(matchId?: string): number {
    if (matchId) return this.rooms.get(matchId)?.size ?? 0;
    let total = 0;
    for (const r of this.rooms.values()) total += r.size;
    return total;
  }

  close(): void {
    clearInterval(this.heartbeatTimer);
    this.wss.close();
  }
}
