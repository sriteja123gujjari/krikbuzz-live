export type UserRole = 'fan' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt: string;
}

export interface UserRecord extends User {
  passwordHash: string;
}

export type MatchStatus = 'live' | 'innings_break' | 'completed' | 'upcoming';
export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye' | null;
export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface TeamInfo {
  name: string;
  shortName: string;
  color: string;
  squad: string[];
  bowlers: string[];
}

export interface Match {
  id: string;
  title: string;
  format: string;
  venue: string;
  status: MatchStatus;
  maxOvers: number;
  teamA: TeamInfo;
  teamB: TeamInfo;
  tossWinner: string;
  tossDecision: 'bat' | 'bowl';
  cycle: number;
  createdAt: string;
  updatedAt: string;
}

export interface Ball {
  id?: number;
  matchId: string;
  seq: number;
  cycle: number;
  innings: number; // 1 or 2
  over: number; // 1-indexed (1..maxOvers)
  ballInOver: number; // 1..6 for legal ball count in over (0 if extra before first legal ball or same count)
  legalBallIndex: number; // 1-based legal ball count within the innings (unchanged for wides/no-balls)
  isLegal: boolean;
  runs: number; // off the bat
  extras: number;
  totalRuns: number;
  extraType: ExtraType;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayer: string | null;
  batsman: string;
  nonStriker: string;
  bowler: string;
  eventLabel: string; // "0", "1", "2", "3", "4", "6", "W", "1wd", "1nb", etc.
  commentary: string | null;
  timestamp: string;
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissal: string | null;
  isOnStrike: boolean;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
}

export interface OverSummary {
  innings: number;
  over: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  isComplete: boolean;
  bowler: string;
  events: string[];
}

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overs: string;
  batter: string;
  wicketType: string;
  bowler: string;
}

export interface Partnership {
  batters: [string, string];
  runs: number;
  balls: number;
  active: boolean;
}

export interface InningsScorecard {
  innings: number;
  battingTeam: string;
  battingShortName: string;
  bowlingTeam: string;
  bowlingShortName: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  fours: number;
  sixes: number;
  extras: {
    total: number;
    wides: number;
    noballs: number;
    byes: number;
    legbyes: number;
  };
  batters: BatterStats[];
  bowlers: BowlerStats[];
  currentStriker: string | null;
  currentNonStriker: string | null;
  currentBowler: string | null;
  thisOver: string[];
  oversList: OverSummary[];
  fallOfWickets: FallOfWicket[];
  partnerships?: Partnership[];
  isComplete: boolean;
}

export interface MatchScorecard {
  matchId: string;
  cycle: number;
  status: MatchStatus;
  latestSeq: number;
  currentInnings: number;
  target: number | null;
  requiredRuns: number | null;
  ballsRemaining: number | null;
  requiredRunRate: number | null;
  resultText: string | null;
  nextPredictableOver: { innings: number; over: number } | null;
  innings: InningsScorecard[];
  lastBall: Ball | null;
}

export interface Prediction {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  cycle: number;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  points: number | null;
  scored: boolean;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  points: number;
  exactHits: number;
  adjacentHits: number;
  totalPredictions: number;
  scoredPredictions: number;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  text: string;
  createdAt: string;
}

export interface InningsSummary {
  id: string;
  matchId: string;
  cycle: number;
  innings: number;
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  headline: string;
  highlights: string[];
  source: 'gemini' | 'grounded';
  createdAt: string;
}

export interface PushSubscriptionRecord {
  id: string;
  userId: string | null;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: string;
}
