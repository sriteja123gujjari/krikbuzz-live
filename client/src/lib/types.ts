export type UserRole = 'fan' | 'admin';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  createdAt?: string;
}

export type MatchStatus = 'live' | 'innings_break' | 'completed' | 'upcoming';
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
  simulating?: boolean;
  scorecard?: MatchScorecard;
}

export interface Ball {
  matchId: string;
  seq: number;
  cycle: number;
  innings: number;
  over: number;
  ballInOver: number;
  legalBallIndex: number;
  isLegal: boolean;
  runs: number;
  extras: number;
  totalRuns: number;
  extraType: 'wide' | 'noball' | 'bye' | 'legbye' | null;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayer: string | null;
  batsman: string;
  nonStriker: string;
  bowler: string;
  eventLabel: string;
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

export interface AskResponse {
  answer: string;
  grounded: boolean;
  refused: boolean;
  source: 'gemini' | 'grounded';
  sources: string[];
}

export type ExternalSource = 'cricketdata' | 'cache' | 'fallback';

export interface ExternalTeam {
  name: string;
  shortName: string;
  img?: string;
}

export interface ExternalInningScore {
  inning: string;
  runs: number;
  wickets: number;
  overs: number;
}

export interface ExternalScorecardBatter {
  name: string;
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
}

export interface ExternalScorecardBowler {
  name: string;
  overs: number;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
}

export interface ExternalScorecardInning {
  inning: string;
  batters: ExternalScorecardBatter[];
  bowlers: ExternalScorecardBowler[];
}

export interface ExternalMatch {
  id: string;
  name: string;
  format: string;
  venue: string;
  status: MatchStatus;
  statusText: string;
  date: string;
  dateTimeGMT: string | null;
  teams: [ExternalTeam, ExternalTeam];
  scores: ExternalInningScore[];
  matchStarted: boolean;
  matchEnded: boolean;
  source: ExternalSource;
  scorecard?: ExternalScorecardInning[];
}

export interface ExternalMatchesResponse {
  matches: ExternalMatch[];
  source: ExternalSource;
  configured: boolean;
  cachedAt: string;
  stale: boolean;
  refreshIntervalMs: number;
  lastRequest: string;
  note?: string;
}
