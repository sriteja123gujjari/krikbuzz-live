import { config } from '../config.js';
import type {
  Ball,
  ChatMessage,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchStatus,
  Prediction,
  PredictionBucket,
  PushSubscriptionRecord,
  UserRecord,
} from '../types.js';
import { PostgresDatabase } from './postgres.js';
import { SqliteDatabase } from './sqlite.js';

export interface Database {
  readonly kind: 'postgres' | 'sqlite';
  init(): Promise<void>;
  close(): Promise<void>;

  // Users
  createUser(user: UserRecord): Promise<UserRecord>;
  getUserByEmail(email: string): Promise<UserRecord | null>;
  getUserById(id: string): Promise<UserRecord | null>;

  // Matches
  upsertMatch(match: Match): Promise<void>;
  getMatches(): Promise<Match[]>;
  getMatchById(id: string): Promise<Match | null>;
  updateMatchStatus(id: string, status: MatchStatus): Promise<void>;
  incrementMatchCycle(id: string): Promise<number>;

  // Balls
  getLatestSeq(matchId: string): Promise<number>;
  insertBall(ball: Omit<Ball, 'id'>): Promise<Ball>;
  getBallsSince(matchId: string, sinceSeq: number, limit?: number): Promise<Ball[]>;
  getBallsForCycle(matchId: string, cycle: number): Promise<Ball[]>;
  updateBallCommentary(matchId: string, seq: number, commentary: string): Promise<void>;

  // Predictions
  createPrediction(input: {
    id: string;
    matchId: string;
    userId: string;
    cycle: number;
    innings: number;
    over: number;
    bucket: PredictionBucket;
    createdAt: string;
  }): Promise<Prediction>;
  getUnscoredPredictionsForOver(
    matchId: string,
    cycle: number,
    innings: number,
    over: number
  ): Promise<Prediction[]>;
  scorePredictionRecord(
    id: string,
    actualRuns: number,
    actualBucket: PredictionBucket,
    points: number
  ): Promise<void>;
  getUserPredictions(matchId: string, userId: string, cycle?: number): Promise<Prediction[]>;
  getLeaderboard(matchId: string): Promise<LeaderboardEntry[]>;

  // Chat
  insertChatMessage(msg: ChatMessage): Promise<ChatMessage>;
  getRecentChatMessages(matchId: string, limit?: number): Promise<ChatMessage[]>;

  // Innings summaries (G2)
  saveInningsSummary(summary: InningsSummary): Promise<InningsSummary>;
  getInningsSummaries(matchId: string, cycle?: number): Promise<InningsSummary[]>;

  // Web Push subscriptions (Bonus)
  savePushSubscription(sub: PushSubscriptionRecord): Promise<void>;
  getAllPushSubscriptions(): Promise<PushSubscriptionRecord[]>;
  deletePushSubscription(endpoint: string): Promise<void>;
}

export class DuplicateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DuplicateError';
  }
}

export async function createDatabase(): Promise<Database> {
  if (config.databaseUrl) {
    const pg = new PostgresDatabase(config.databaseUrl, config.pgSsl);
    await pg.init();
    console.log('[db] Connected to PostgreSQL');
    return pg;
  }
  const sqlite = new SqliteDatabase(config.sqlitePath);
  await sqlite.init();
  console.log(`[db] Using persistent SQLite at ${config.sqlitePath}`);
  return sqlite;
}
