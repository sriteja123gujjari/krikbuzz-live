import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  Ball,
  ChatMessage,
  ExtraType,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchStatus,
  Prediction,
  PredictionBucket,
  PushSubscriptionRecord,
  TeamInfo,
  UserRecord,
  UserRole,
} from '../types.js';
import { type Database, DuplicateError } from './index.js';

function isUniqueViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes('UNIQUE constraint failed') || msg.includes('PRIMARY KEY');
}

export class SqliteDatabase implements Database {
  readonly kind = 'sqlite' as const;
  private db!: DatabaseSync;

  constructor(private readonly filePath: string) {}

  async init(): Promise<void> {
    if (this.filePath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    }
    this.db = new DatabaseSync(this.filePath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'fan',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS matches (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        format TEXT NOT NULL,
        venue TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'live',
        max_overs INTEGER NOT NULL DEFAULT 20,
        team_a_json TEXT NOT NULL,
        team_b_json TEXT NOT NULL,
        toss_winner TEXT NOT NULL,
        toss_decision TEXT NOT NULL,
        cycle INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS balls (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        seq INTEGER NOT NULL,
        cycle INTEGER NOT NULL DEFAULT 1,
        innings INTEGER NOT NULL,
        over_num INTEGER NOT NULL,
        ball_in_over INTEGER NOT NULL,
        legal_ball_index INTEGER NOT NULL,
        is_legal INTEGER NOT NULL,
        runs INTEGER NOT NULL,
        extras INTEGER NOT NULL,
        total_runs INTEGER NOT NULL,
        extra_type TEXT,
        is_wicket INTEGER NOT NULL,
        wicket_type TEXT,
        dismissed_player TEXT,
        batsman TEXT NOT NULL,
        non_striker TEXT NOT NULL,
        bowler TEXT NOT NULL,
        event_label TEXT NOT NULL,
        commentary TEXT,
        created_at TEXT NOT NULL,
        UNIQUE(match_id, seq)
      );

      CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
      CREATE INDEX IF NOT EXISTS idx_balls_match_cycle ON balls(match_id, cycle, seq);

      CREATE TABLE IF NOT EXISTS predictions (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        cycle INTEGER NOT NULL DEFAULT 1,
        innings INTEGER NOT NULL,
        over_num INTEGER NOT NULL,
        bucket TEXT NOT NULL,
        actual_runs INTEGER,
        actual_bucket TEXT,
        points INTEGER,
        scored INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        UNIQUE(match_id, cycle, user_id, innings, over_num)
      );

      CREATE INDEX IF NOT EXISTS idx_predictions_lookup ON predictions(match_id, cycle, innings, over_num, scored);

      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        user_name TEXT NOT NULL,
        user_role TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_chat_match_time ON chat_messages(match_id, created_at);

      CREATE TABLE IF NOT EXISTS innings_summaries (
        id TEXT PRIMARY KEY,
        match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        cycle INTEGER NOT NULL,
        innings INTEGER NOT NULL,
        batting_team TEXT NOT NULL,
        runs INTEGER NOT NULL,
        wickets INTEGER NOT NULL,
        overs TEXT NOT NULL,
        headline TEXT NOT NULL,
        highlights_json TEXT NOT NULL,
        source TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(match_id, cycle, innings)
      );

      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  async close(): Promise<void> {
    this.db.close();
  }

  private mapUser(row: Record<string, unknown>): UserRecord {
    return {
      id: String(row.id),
      email: String(row.email),
      name: String(row.name),
      passwordHash: String(row.password_hash),
      role: String(row.role) as UserRole,
      createdAt: String(row.created_at),
    };
  }

  private mapMatch(row: Record<string, unknown>): Match {
    return {
      id: String(row.id),
      title: String(row.title),
      format: String(row.format),
      venue: String(row.venue),
      status: String(row.status) as MatchStatus,
      maxOvers: Number(row.max_overs),
      teamA: JSON.parse(String(row.team_a_json)) as TeamInfo,
      teamB: JSON.parse(String(row.team_b_json)) as TeamInfo,
      tossWinner: String(row.toss_winner),
      tossDecision: String(row.toss_decision) as 'bat' | 'bowl',
      cycle: Number(row.cycle),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private mapBall(row: Record<string, unknown>): Ball {
    return {
      id: Number(row.id),
      matchId: String(row.match_id),
      seq: Number(row.seq),
      cycle: Number(row.cycle),
      innings: Number(row.innings),
      over: Number(row.over_num),
      ballInOver: Number(row.ball_in_over),
      legalBallIndex: Number(row.legal_ball_index),
      isLegal: Number(row.is_legal) === 1,
      runs: Number(row.runs),
      extras: Number(row.extras),
      totalRuns: Number(row.total_runs),
      extraType: row.extra_type ? (String(row.extra_type) as ExtraType) : null,
      isWicket: Number(row.is_wicket) === 1,
      wicketType: row.wicket_type ? String(row.wicket_type) : null,
      dismissedPlayer: row.dismissed_player ? String(row.dismissed_player) : null,
      batsman: String(row.batsman),
      nonStriker: String(row.non_striker),
      bowler: String(row.bowler),
      eventLabel: String(row.event_label),
      commentary: row.commentary ? String(row.commentary) : null,
      timestamp: String(row.created_at),
    };
  }

  private mapPrediction(row: Record<string, unknown>): Prediction {
    return {
      id: String(row.id),
      matchId: String(row.match_id),
      userId: String(row.user_id),
      userName: String(row.user_name || ''),
      cycle: Number(row.cycle),
      innings: Number(row.innings),
      over: Number(row.over_num),
      bucket: String(row.bucket) as PredictionBucket,
      actualRuns: row.actual_runs !== null && row.actual_runs !== undefined ? Number(row.actual_runs) : null,
      actualBucket: row.actual_bucket ? (String(row.actual_bucket) as PredictionBucket) : null,
      points: row.points !== null && row.points !== undefined ? Number(row.points) : null,
      scored: Number(row.scored) === 1,
      createdAt: String(row.created_at),
    };
  }

  async createUser(user: UserRecord): Promise<UserRecord> {
    try {
      this.db
        .prepare(
          `INSERT INTO users (id, email, name, password_hash, role, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        )
        .run(user.id, user.email.toLowerCase(), user.name, user.passwordHash, user.role, user.createdAt);
      return { ...user, email: user.email.toLowerCase() };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new DuplicateError('An account with this email already exists.');
      }
      throw err;
    }
  }

  async getUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(email.toLowerCase()) as Record<string, unknown> | undefined;
    return row ? this.mapUser(row) : null;
  }

  async getUserById(id: string): Promise<UserRecord | null> {
    const row = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapUser(row) : null;
  }

  async upsertMatch(match: Match): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO matches (id, title, format, venue, status, max_overs, team_a_json, team_b_json, toss_winner, toss_decision, cycle, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           title = excluded.title,
           format = excluded.format,
           venue = excluded.venue,
           max_overs = excluded.max_overs,
           team_a_json = excluded.team_a_json,
           team_b_json = excluded.team_b_json,
           updated_at = excluded.updated_at`
      )
      .run(
        match.id,
        match.title,
        match.format,
        match.venue,
        match.status,
        match.maxOvers,
        JSON.stringify(match.teamA),
        JSON.stringify(match.teamB),
        match.tossWinner,
        match.tossDecision,
        match.cycle,
        match.createdAt,
        match.updatedAt
      );
  }

  async getMatches(): Promise<Match[]> {
    const rows = this.db
      .prepare(`SELECT * FROM matches ORDER BY CASE WHEN id = 'demo' THEN 0 ELSE 1 END, created_at ASC`)
      .all() as Record<string, unknown>[];
    return rows.map((r) => this.mapMatch(r));
  }

  async getMatchById(id: string): Promise<Match | null> {
    const row = this.db.prepare('SELECT * FROM matches WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.mapMatch(row) : null;
  }

  async updateMatchStatus(id: string, status: MatchStatus): Promise<void> {
    this.db
      .prepare('UPDATE matches SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
  }

  async incrementMatchCycle(id: string): Promise<number> {
    const now = new Date().toISOString();
    this.db
      .prepare('UPDATE matches SET cycle = cycle + 1, status = ?, updated_at = ? WHERE id = ?')
      .run('live', now, id);
    const row = this.db.prepare('SELECT cycle FROM matches WHERE id = ?').get(id) as
      | { cycle: number }
      | undefined;
    return row ? Number(row.cycle) : 1;
  }

  async getLatestSeq(matchId: string): Promise<number> {
    const row = this.db
      .prepare('SELECT COALESCE(MAX(seq), 0) AS max_seq FROM balls WHERE match_id = ?')
      .get(matchId) as { max_seq: number } | undefined;
    return row ? Number(row.max_seq) : 0;
  }

  async insertBall(ball: Omit<Ball, 'id'>): Promise<Ball> {
    const result = this.db
      .prepare(
        `INSERT INTO balls (
          match_id, seq, cycle, innings, over_num, ball_in_over, legal_ball_index,
          is_legal, runs, extras, total_runs, extra_type, is_wicket, wicket_type,
          dismissed_player, batsman, non_striker, bowler, event_label, commentary, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        ball.matchId,
        ball.seq,
        ball.cycle,
        ball.innings,
        ball.over,
        ball.ballInOver,
        ball.legalBallIndex,
        ball.isLegal ? 1 : 0,
        ball.runs,
        ball.extras,
        ball.totalRuns,
        ball.extraType,
        ball.isWicket ? 1 : 0,
        ball.wicketType,
        ball.dismissedPlayer,
        ball.batsman,
        ball.nonStriker,
        ball.bowler,
        ball.eventLabel,
        ball.commentary,
        ball.timestamp
      );
    return { ...ball, id: Number(result.lastInsertRowid) };
  }

  async getBallsSince(matchId: string, sinceSeq: number, limit = 500): Promise<Ball[]> {
    const rows = this.db
      .prepare(
        'SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC LIMIT ?'
      )
      .all(matchId, sinceSeq, limit) as Record<string, unknown>[];
    return rows.map((r) => this.mapBall(r));
  }

  async getBallsForCycle(matchId: string, cycle: number): Promise<Ball[]> {
    const rows = this.db
      .prepare('SELECT * FROM balls WHERE match_id = ? AND cycle = ? ORDER BY seq ASC')
      .all(matchId, cycle) as Record<string, unknown>[];
    return rows.map((r) => this.mapBall(r));
  }

  async updateBallCommentary(matchId: string, seq: number, commentary: string): Promise<void> {
    this.db
      .prepare('UPDATE balls SET commentary = ? WHERE match_id = ? AND seq = ?')
      .run(commentary, matchId, seq);
  }

  async createPrediction(input: {
    id: string;
    matchId: string;
    userId: string;
    cycle: number;
    innings: number;
    over: number;
    bucket: PredictionBucket;
    createdAt: string;
  }): Promise<Prediction> {
    try {
      this.db
        .prepare(
          `INSERT INTO predictions (id, match_id, user_id, cycle, innings, over_num, bucket, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          input.id,
          input.matchId,
          input.userId,
          input.cycle,
          input.innings,
          input.over,
          input.bucket,
          input.createdAt
        );
      const user = await this.getUserById(input.userId);
      return {
        id: input.id,
        matchId: input.matchId,
        userId: input.userId,
        userName: user?.name || 'Fan',
        cycle: input.cycle,
        innings: input.innings,
        over: input.over,
        bucket: input.bucket,
        actualRuns: null,
        actualBucket: null,
        points: null,
        scored: false,
        createdAt: input.createdAt,
      };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new DuplicateError(`You have already predicted innings ${input.innings}, over ${input.over}.`);
      }
      throw err;
    }
  }

  async getUnscoredPredictionsForOver(
    matchId: string,
    cycle: number,
    innings: number,
    over: number
  ): Promise<Prediction[]> {
    const rows = this.db
      .prepare(
        `SELECT p.*, u.name AS user_name
         FROM predictions p
         JOIN users u ON u.id = p.user_id
         WHERE p.match_id = ? AND p.cycle = ? AND p.innings = ? AND p.over_num = ? AND p.scored = 0`
      )
      .all(matchId, cycle, innings, over) as Record<string, unknown>[];
    return rows.map((r) => this.mapPrediction(r));
  }

  async scorePredictionRecord(
    id: string,
    actualRuns: number,
    actualBucket: PredictionBucket,
    points: number
  ): Promise<void> {
    this.db
      .prepare(
        `UPDATE predictions SET actual_runs = ?, actual_bucket = ?, points = ?, scored = 1 WHERE id = ?`
      )
      .run(actualRuns, actualBucket, points, id);
  }

  async getUserPredictions(matchId: string, userId: string, cycle?: number): Promise<Prediction[]> {
    const rows =
      cycle !== undefined
        ? (this.db
            .prepare(
              `SELECT p.*, u.name AS user_name
               FROM predictions p
               JOIN users u ON u.id = p.user_id
               WHERE p.match_id = ? AND p.user_id = ? AND p.cycle = ?
               ORDER BY p.innings DESC, p.over_num DESC`
            )
            .all(matchId, userId, cycle) as Record<string, unknown>[])
        : (this.db
            .prepare(
              `SELECT p.*, u.name AS user_name
               FROM predictions p
               JOIN users u ON u.id = p.user_id
               WHERE p.match_id = ? AND p.user_id = ?
               ORDER BY p.created_at DESC LIMIT 50`
            )
            .all(matchId, userId) as Record<string, unknown>[]);
    return rows.map((r) => this.mapPrediction(r));
  }

  async getLeaderboard(matchId: string): Promise<LeaderboardEntry[]> {
    const rows = this.db
      .prepare(
        `SELECT
           p.user_id,
           u.name,
           COALESCE(SUM(CASE WHEN p.scored = 1 THEN p.points ELSE 0 END), 0) AS points,
           SUM(CASE WHEN p.scored = 1 AND p.points = 10 THEN 1 ELSE 0 END) AS exact_hits,
           SUM(CASE WHEN p.scored = 1 AND p.points = 3 THEN 1 ELSE 0 END) AS adjacent_hits,
           COUNT(*) AS total_predictions,
           SUM(CASE WHEN p.scored = 1 THEN 1 ELSE 0 END) AS scored_predictions
         FROM predictions p
         JOIN users u ON u.id = p.user_id
         WHERE p.match_id = ?
         GROUP BY p.user_id, u.name
         ORDER BY points DESC, exact_hits DESC, u.name ASC
         LIMIT 100`
      )
      .all(matchId) as Record<string, unknown>[];

    return rows.map((r, idx) => ({
      rank: idx + 1,
      userId: String(r.user_id),
      name: String(r.name),
      points: Number(r.points),
      exactHits: Number(r.exact_hits),
      adjacentHits: Number(r.adjacent_hits),
      totalPredictions: Number(r.total_predictions),
      scoredPredictions: Number(r.scored_predictions),
    }));
  }

  async insertChatMessage(msg: ChatMessage): Promise<ChatMessage> {
    this.db
      .prepare(
        `INSERT INTO chat_messages (id, match_id, user_id, user_name, user_role, text, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(msg.id, msg.matchId, msg.userId, msg.userName, msg.userRole, msg.text, msg.createdAt);
    return msg;
  }

  async getRecentChatMessages(matchId: string, limit = 60): Promise<ChatMessage[]> {
    const rows = this.db
      .prepare(
        `SELECT * FROM chat_messages WHERE match_id = ? ORDER BY created_at DESC LIMIT ?`
      )
      .all(matchId, limit) as Record<string, unknown>[];
    return rows.reverse().map((r) => ({
      id: String(r.id),
      matchId: String(r.match_id),
      userId: String(r.user_id),
      userName: String(r.user_name),
      userRole: String(r.user_role) as UserRole,
      text: String(r.text),
      createdAt: String(r.created_at),
    }));
  }

  async saveInningsSummary(summary: InningsSummary): Promise<InningsSummary> {
    this.db
      .prepare(
        `INSERT INTO innings_summaries (id, match_id, cycle, innings, batting_team, runs, wickets, overs, headline, highlights_json, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(match_id, cycle, innings) DO UPDATE SET
           headline = excluded.headline,
           highlights_json = excluded.highlights_json,
           source = excluded.source`
      )
      .run(
        summary.id,
        summary.matchId,
        summary.cycle,
        summary.innings,
        summary.battingTeam,
        summary.runs,
        summary.wickets,
        summary.overs,
        summary.headline,
        JSON.stringify(summary.highlights),
        summary.source,
        summary.createdAt
      );
    return summary;
  }

  async getInningsSummaries(matchId: string, cycle?: number): Promise<InningsSummary[]> {
    const rows =
      cycle !== undefined
        ? (this.db
            .prepare(
              'SELECT * FROM innings_summaries WHERE match_id = ? AND cycle = ? ORDER BY innings ASC'
            )
            .all(matchId, cycle) as Record<string, unknown>[])
        : (this.db
            .prepare(
              'SELECT * FROM innings_summaries WHERE match_id = ? ORDER BY cycle DESC, innings DESC LIMIT 10'
            )
            .all(matchId) as Record<string, unknown>[]);
    return rows.map((r) => ({
      id: String(r.id),
      matchId: String(r.match_id),
      cycle: Number(r.cycle),
      innings: Number(r.innings),
      battingTeam: String(r.batting_team),
      runs: Number(r.runs),
      wickets: Number(r.wickets),
      overs: String(r.overs),
      headline: String(r.headline),
      highlights: JSON.parse(String(r.highlights_json)) as string[],
      source: String(r.source) as 'gemini' | 'grounded',
      createdAt: String(r.created_at),
    }));
  }

  async savePushSubscription(sub: PushSubscriptionRecord): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, created_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`
      )
      .run(sub.id, sub.userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, sub.createdAt);
  }

  async getAllPushSubscriptions(): Promise<PushSubscriptionRecord[]> {
    const rows = this.db.prepare('SELECT * FROM push_subscriptions').all() as Record<
      string,
      unknown
    >[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: r.user_id ? String(r.user_id) : null,
      endpoint: String(r.endpoint),
      keys: { p256dh: String(r.p256dh), auth: String(r.auth) },
      createdAt: String(r.created_at),
    }));
  }

  async deletePushSubscription(endpoint: string): Promise<void> {
    this.db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  }
}
