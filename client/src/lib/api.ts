import type {
  AskResponse,
  Ball,
  ChatMessage,
  ExternalMatch,
  ExternalMatchesResponse,
  ExternalSource,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchScorecard,
  Prediction,
  PredictionBucket,
  User,
} from './types';

const TOKEN_KEY = 'krikbuzz_token';
const USER_KEY = 'krikbuzz_user';
const SCORECARD_STORAGE_PREFIX = 'krikbuzz_scorecard_';

export function getApiBase(): string {
  if (typeof window === 'undefined') return '';
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
  // In local `next dev` on port 3001, talk to Express server on port 3000
  if (window.location.port === '3001') {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }
  return '';
}

export function getWsUrl(matchId: string, since?: number): string {
  const base = getApiBase();
  let wsBase: string;
  if (base) {
    wsBase = base.replace(/^http/, 'ws');
  } else {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsBase = `${proto}//${window.location.host}`;
  }
  const params = new URLSearchParams({ matchId });
  if (since !== undefined && since >= 0) {
    params.set('since', String(since));
  }
  return `${wsBase}/ws?${params.toString()}`;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export function saveAuth(token: string, user: User): void {
  try {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // ignore storage errors
  }
}

export function clearAuth(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

export function saveOfflineScorecard(matchId: string, match: Match, scorecard: MatchScorecard): void {
  try {
    localStorage.setItem(
      `${SCORECARD_STORAGE_PREFIX}${matchId}`,
      JSON.stringify({ match, scorecard, savedAt: new Date().toISOString() })
    );
  } catch {
    // ignore quota errors
  }
}

export function loadOfflineScorecard(
  matchId: string
): { match: Match; scorecard: MatchScorecard; savedAt: string } | null {
  try {
    const raw = localStorage.getItem(`${SCORECARD_STORAGE_PREFIX}${matchId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(
      String(data.error || data.reason || `Request failed (${res.status})`),
      res.status,
      data.code ? String(data.code) : undefined,
      typeof data.retryAfterSeconds === 'number' ? data.retryAfterSeconds : undefined
    );
  }
  return data as T;
}

export const api = {
  signup: (email: string, password: string, name: string) =>
    request<{ token: string; user: User }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  me: () => request<{ user: User }>('/api/auth/me'),

  getMatches: () => request<{ matches: Match[] }>('/api/matches'),

  getExternalMatches: (refresh = false) =>
    request<ExternalMatchesResponse>(`/api/external/matches${refresh ? '?refresh=1' : ''}`),

  getExternalMatch: (matchId: string) =>
    request<{ match: ExternalMatch; source: ExternalSource; configured: boolean }>(
      `/api/external/matches/${encodeURIComponent(matchId)}`
    ),

  getMatch: (matchId: string) =>
    request<{ match: Match; scorecard: MatchScorecard; summaries: InningsSummary[]; viewers?: number }>(
      `/api/matches/${encodeURIComponent(matchId)}`
    ),

  getBallsSince: (matchId: string, since: number, limit = 500) =>
    request<{ balls: Ball[]; since: number; latestSeq: number }>(
      `/api/matches/${encodeURIComponent(matchId)}/balls?since=${since}&limit=${limit}`
    ),

  submitPrediction: (matchId: string, innings: number, over: number, bucket: PredictionBucket) =>
    request<{ prediction: Prediction }>(`/api/matches/${encodeURIComponent(matchId)}/predictions`, {
      method: 'POST',
      body: JSON.stringify({ innings, over, bucket }),
    }),

  getMyPredictions: (matchId: string) =>
    request<{ predictions: Prediction[] }>(`/api/matches/${encodeURIComponent(matchId)}/predictions/me`),

  getLeaderboard: (matchId: string) =>
    request<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${encodeURIComponent(matchId)}/leaderboard`),

  getChat: (matchId: string) =>
    request<{ messages: ChatMessage[] }>(`/api/matches/${encodeURIComponent(matchId)}/chat`),

  sendChat: (matchId: string, text: string) =>
    request<{ message: ChatMessage }>(`/api/matches/${encodeURIComponent(matchId)}/chat`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  askMatch: (matchId: string, question: string) =>
    request<AskResponse>(`/api/matches/${encodeURIComponent(matchId)}/ask`, {
      method: 'POST',
      body: JSON.stringify({ question }),
    }),

  simulate: (
    matchId: string,
    body: { action?: 'ball' | 'start' | 'pause' | 'reset'; outcome?: string }
  ) =>
    request<Record<string, unknown>>(`/api/matches/${encodeURIComponent(matchId)}/simulate`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getVapidKey: () => request<{ enabled: boolean; publicKey: string | null }>('/api/push/vapid-public-key'),

  savePushSubscription: (subscription: PushSubscriptionJSON) =>
    request<{ subscribed: boolean; enabled: boolean }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify(subscription),
    }),
};
