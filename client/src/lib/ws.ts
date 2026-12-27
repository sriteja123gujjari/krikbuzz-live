import { getWsUrl } from './api';
import type { Ball, ChatMessage, InningsSummary, LeaderboardEntry, MatchScorecard } from './types';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export interface WsEventHandlers {
  onStatus: (state: ConnectionState) => void;
  onBall: (ball: Ball, scorecard?: MatchScorecard) => void;
  onCommentary: (seq: number, commentary: string) => void;
  onChat: (msg: ChatMessage) => void;
  onPredictionScored: (payload: {
    innings: number;
    over: number;
    actualRuns: number;
    actualBucket: string;
    leaderboard: LeaderboardEntry[];
  }) => void;
  onInningsSummary: (summary: InningsSummary) => void;
  onMatchReset: (cycle: number, scorecard: MatchScorecard) => void;
  onViewers?: (count: number) => void;
}

export class MatchSocketClient {
  private ws: WebSocket | null = null;
  private closedByUser = false;
  private retryAttempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lastSeq = 0;

  constructor(
    private readonly matchId: string,
    initialSeq: number,
    private readonly handlers: WsEventHandlers
  ) {
    this.lastSeq = initialSeq;
  }

  setLastSeq(seq: number): void {
    if (seq > this.lastSeq) {
      this.lastSeq = seq;
    }
  }

  connect(): void {
    this.closedByUser = false;
    this.openSocket();
  }

  private openSocket(): void {
    if (this.closedByUser) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.handlers.onStatus('offline');
      return;
    }

    this.handlers.onStatus(this.retryAttempt > 0 ? 'reconnecting' : 'connecting');
    const url = getWsUrl(this.matchId, this.lastSeq);
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.retryAttempt = 0;
      this.handlers.onStatus('connected');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        switch (msg.type) {
          case 'ball': {
            const seq = Number(msg.seq);
            if (seq > this.lastSeq) this.lastSeq = seq;
            this.handlers.onBall(msg as unknown as Ball, msg.scorecard as MatchScorecard | undefined);
            break;
          }
          case 'commentary': {
            this.handlers.onCommentary(Number(msg.seq), String(msg.commentary));
            break;
          }
          case 'chat': {
            this.handlers.onChat(msg as unknown as ChatMessage);
            break;
          }
          case 'prediction_scored': {
            this.handlers.onPredictionScored({
              innings: Number(msg.innings),
              over: Number(msg.over),
              actualRuns: Number(msg.actualRuns),
              actualBucket: String(msg.actualBucket),
              leaderboard: (msg.leaderboard as LeaderboardEntry[]) || [],
            });
            break;
          }
          case 'innings_summary': {
            if (msg.summary) {
              this.handlers.onInningsSummary(msg.summary as InningsSummary);
            }
            break;
          }
          case 'match_reset': {
            if (msg.scorecard) {
              this.handlers.onMatchReset(Number(msg.cycle), msg.scorecard as MatchScorecard);
            }
            break;
          }
          case 'viewers': {
            if (typeof msg.count === 'number') {
              this.handlers.onViewers?.(msg.count);
            }
            break;
          }
        }
      } catch {
        // ignore malformed message
      }
    };

    ws.onclose = () => {
      if (this.closedByUser) return;
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  private scheduleReconnect(): void {
    if (this.closedByUser) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.handlers.onStatus('offline');
      return;
    }
    this.handlers.onStatus('reconnecting');
    const delay = Math.min(8000, 600 * Math.pow(1.6, this.retryAttempt));
    this.retryAttempt += 1;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => this.openSocket(), delay);
  }

  reconnectNow(): void {
    if (this.closedByUser) return;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryAttempt = 0;
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
    }
    this.openSocket();
  }

  close(): void {
    this.closedByUser = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
