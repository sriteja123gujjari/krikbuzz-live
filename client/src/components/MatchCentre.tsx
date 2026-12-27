'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, ClipboardList, MessageCircle, Sparkles, Target } from 'lucide-react';
import {
  api,
  clearAuth,
  getStoredUser,
  loadOfflineScorecard,
  saveOfflineScorecard,
} from '@/lib/api';
import { registerServiceWorker, subscribeToWicketAlerts } from '@/lib/push';
import type {
  Ball,
  ChatMessage,
  ExternalMatch,
  ExternalSource,
  InningsSummary,
  LeaderboardEntry,
  Match,
  MatchScorecard,
  Prediction,
  User,
} from '@/lib/types';
import { MatchSocketClient, type ConnectionState } from '@/lib/ws';
import { AdminPanel } from './AdminPanel';
import { AskPanel } from './AskPanel';
import { AuthModal } from './AuthModal';
import { ChatPanel } from './ChatPanel';
import { CrexHeroBand, type PageTab } from './CrexHeroBand';
import { CrexLiveView } from './CrexLiveView';
import { ExternalMatchView } from './ExternalMatchView';
import { Header, type ThemeMode } from './Header';
import { ManhattanChart } from './ManhattanChart';
import { MatchStrip } from './MatchStrip';
import { PlayerModal } from './PlayerModal';
import { PredictionsPanel } from './PredictionsPanel';
import { QuickMatchBar, type SelectedMatchRef } from './QuickMatchBar';
import { ScorecardTable } from './ScorecardTable';

const THEME_KEY = 'krikbuzz_theme';

export function MatchCentre() {
  const [theme, setTheme] = useState<ThemeMode>('white');
  const [matches, setMatches] = useState<Match[]>([]);
  const [externalMatches, setExternalMatches] = useState<ExternalMatch[]>([]);
  const [externalSource, setExternalSource] = useState<ExternalSource | null>(null);
  const [externalNote, setExternalNote] = useState<string | undefined>(undefined);
  const [selectedExternalId, setSelectedExternalId] = useState<string | null>(null);
  const [externalDetail, setExternalDetail] = useState<ExternalMatch | null>(null);
  const [refreshingExternal, setRefreshingExternal] = useState(false);
  const [selectedMatchId, setSelectedMatchId] = useState<string>('demo');
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [scorecard, setScorecard] = useState<MatchScorecard | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [myPredictions, setMyPredictions] = useState<Prediction[]>([]);
  const [latestSummary, setLatestSummary] = useState<InningsSummary | null>(null);
  const [lastBallFlash, setLastBallFlash] = useState<Ball | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [offlineSavedAt, setOfflineSavedAt] = useState<string | null>(null);
  const [wsStatus, setWsStatus] = useState<ConnectionState>('connecting');
  const [viewers, setViewers] = useState<number>(0);

  const [user, setUser] = useState<User | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PageTab>('live');
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);

  const wsRef = useRef<MatchSocketClient | null>(null);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  // Apply Black / White theme cleanly
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'black' || saved === 'white') {
        setTheme(saved);
        document.documentElement.setAttribute('data-theme', saved);
      }
    } catch {
      // ignore
    }
  }, []);

  function toggleTheme() {
    const next: ThemeMode = theme === 'white' ? 'black' : 'white';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore
    }
  }

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    void registerServiceWorker();
    const stored = getStoredUser();
    if (stored) {
      setUser(stored);
      api
        .me()
        .then((res) => setUser(res.user))
        .catch(() => {
          clearAuth();
          setUser(null);
        });
    }
  }, []);

  const loadMatchData = useCallback(async (matchId: string) => {
    setLoading(true);
    setLoadError(null);
    setOfflineSavedAt(null);

    try {
      const [listRes, detailRes, chatRes, lbRes] = await Promise.all([
        api.getMatches(),
        api.getMatch(matchId),
        api.getChat(matchId),
        api.getLeaderboard(matchId),
      ]);
      const sinceSeq = Math.max(0, detailRes.scorecard.latestSeq - 260);
      const ballsRes = await api.getBallsSince(matchId, sinceSeq, 300);

      setMatches(listRes.matches);
      setActiveMatch(detailRes.match);
      setScorecard(detailRes.scorecard);
      setLatestSummary(
        detailRes.summaries.length > 0
          ? detailRes.summaries[detailRes.summaries.length - 1]
          : null
      );
      setBalls(ballsRes.balls);
      setChat(chatRes.messages);
      setLeaderboard(lbRes.leaderboard);
      if (typeof detailRes.viewers === 'number') setViewers(detailRes.viewers);
      saveOfflineScorecard(matchId, detailRes.match, detailRes.scorecard);

      return Math.max(detailRes.scorecard.latestSeq, ballsRes.latestSeq);
    } catch {
      const cached = loadOfflineScorecard(matchId);
      if (cached) {
        setActiveMatch(cached.match);
        setScorecard(cached.scorecard);
        setOfflineSavedAt(cached.savedAt);
        setMatches([cached.match]);
      } else {
        setLoadError('Unable to reach the live server. Retrying when back online.');
      }
      return 0;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMyPredictions = useCallback(async (matchId: string, currentUser: User | null) => {
    if (!currentUser) {
      setMyPredictions([]);
      return;
    }
    try {
      const res = await api.getMyPredictions(matchId);
      setMyPredictions(res.predictions);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    wsRef.current?.close();

    loadMatchData(selectedMatchId).then((initialSeq) => {
      if (cancelled) return;
      const client = new MatchSocketClient(selectedMatchId, initialSeq, {
        onStatus: setWsStatus,
        onBall: (ball, nextCard) => {
          setBalls((prev) => {
            if (prev.some((b) => b.seq === ball.seq)) return prev;
            return [...prev.slice(-299), ball];
          });
          if (nextCard) {
            setScorecard(nextCard);
            setActiveMatch((prev) => {
              if (!prev) return prev;
              const updated = { ...prev, status: nextCard.status, cycle: nextCard.cycle };
              saveOfflineScorecard(selectedMatchId, updated, nextCard);
              return updated;
            });
            setMatches((prev) =>
              prev.map((m) =>
                m.id === selectedMatchId
                  ? { ...m, status: nextCard.status, cycle: nextCard.cycle, scorecard: nextCard }
                  : m
              )
            );
          }
          setLastBallFlash(ball);
          setOfflineSavedAt(null);
        },
        onCommentary: (seq, commentary) => {
          setBalls((prev) => prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)));
        },
        onChat: (msg) => {
          setChat((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev.slice(-119), msg];
          });
        },
        onPredictionScored: (payload) => {
          setLeaderboard(payload.leaderboard);
          showToast(`Over ${payload.over} settled · ${payload.actualRuns} runs (${payload.actualBucket})`);
          if (userRef.current) {
            void loadMyPredictions(selectedMatchId, userRef.current);
          }
        },
        onInningsSummary: (summary) => {
          setLatestSummary(summary);
          showToast(`Innings ${summary.innings} summary ready`);
        },
        onMatchReset: (cycle, nextCard) => {
          setBalls([]);
          setScorecard(nextCard);
          setLatestSummary(null);
          setMyPredictions([]);
          setActiveMatch((prev) => (prev ? { ...prev, cycle, status: nextCard.status } : prev));
          showToast(`New match loop #${cycle}`);
        },
        onViewers: setViewers,
      });
      wsRef.current = client;
      client.connect();
    });

    const onOnline = () => {
      setOfflineSavedAt(null);
      wsRef.current?.reconnectNow();
      void loadMatchData(selectedMatchId);
    };
    const onOffline = () => setWsStatus('offline');

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      cancelled = true;
      wsRef.current?.close();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [selectedMatchId, loadMatchData, loadMyPredictions, showToast]);

  useEffect(() => {
    void loadMyPredictions(selectedMatchId, user);
  }, [selectedMatchId, user, loadMyPredictions]);

  async function handleEnablePush() {
    const res = await subscribeToWicketAlerts();
    if (res.ok) setPushEnabled(true);
    showToast(res.message);
  }

  const loadExternalMatches = useCallback(async (forceRefresh = false) => {
    setRefreshingExternal(true);
    try {
      const res = await api.getExternalMatches(forceRefresh);
      setExternalMatches(res.matches);
      setExternalSource(res.source);
      setExternalNote(res.note);
      if (forceRefresh) {
        showToast(
          res.source === 'cricketdata'
            ? 'Live external scores refreshed'
            : 'Showing curated ongoing matches'
        );
      }
    } catch {
      // keep existing external list silently when offline
    } finally {
      setRefreshingExternal(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadExternalMatches(false);
  }, [loadExternalMatches]);

  useEffect(() => {
    if (!selectedExternalId) {
      setExternalDetail(null);
      return;
    }
    const base = externalMatches.find((m) => m.id === selectedExternalId) || null;
    if (base) setExternalDetail(base);
    let cancelled = false;
    api
      .getExternalMatch(selectedExternalId)
      .then((res) => {
        if (!cancelled && res.match) setExternalDetail(res.match);
      })
      .catch(() => {
        // keep base card if scorecard fetch fails
      });
    return () => {
      cancelled = true;
    };
  }, [selectedExternalId, externalMatches]);

  function handleQuickSelect(ref: SelectedMatchRef) {
    if (ref.kind === 'external') {
      setSelectedExternalId(ref.id);
      return;
    }
    setSelectedExternalId(null);
    if (ref.id !== selectedMatchId) {
      setSelectedMatchId(ref.id);
      setBalls([]);
      setLastBallFlash(null);
    }
    setActiveTab('live');
  }

  function handleLogout() {
    clearAuth();
    setUser(null);
    setMyPredictions([]);
    showToast('Signed out');
  }

  const activeExternal = selectedExternalId
    ? externalDetail || externalMatches.find((m) => m.id === selectedExternalId) || null
    : null;

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--page-bg)', color: 'var(--ink)' }}>
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        user={user}
        onOpenAuth={() => setShowAuth(true)}
        onLogout={handleLogout}
        pushEnabled={pushEnabled}
        onEnablePush={() => void handleEnablePush()}
        onShowMatches={() => {
          setSelectedExternalId(null);
          setActiveTab('info');
        }}
      />

      {/* Compact Horizontal Match Switcher right above the scoreboard */}
      <QuickMatchBar
        internalMatches={matches}
        externalMatches={externalMatches}
        externalSource={externalSource}
        externalNote={externalNote}
        selected={
          selectedExternalId
            ? { kind: 'external', id: selectedExternalId }
            : { kind: 'internal', id: selectedMatchId }
        }
        onSelect={handleQuickSelect}
        onRefreshExternal={() => void loadExternalMatches(true)}
        refreshingExternal={refreshingExternal}
      />

      {/* Full-width seamless CREX Hero Scoreboard Band + Integrated Tabs */}
      {!activeExternal && (
        activeMatch && scorecard ? (
          <CrexHeroBand
            match={activeMatch}
            scorecard={scorecard}
            lastBallFlash={lastBallFlash}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            viewers={viewers}
          />
        ) : (
          <div className="mx-auto mt-5 max-w-[1200px] px-4 sm:px-6">
            <div className="h-44 animate-pulse rounded-2xl" style={{ backgroundColor: 'var(--band-bg)' }} />
          </div>
        )
      )}

      {/* Main Open Spacious Canvas */}
      <main className="mx-auto max-w-[1200px] px-4 py-6 pb-24 sm:px-6 md:pb-6">
        {activeExternal ? (
          <ExternalMatchView
            match={activeExternal}
            source={externalSource}
            note={externalNote}
            loading={refreshingExternal}
            onRefresh={() => void loadExternalMatches(true)}
            onBackToDemo={() => handleQuickSelect({ kind: 'internal', id: 'demo' })}
          />
        ) : (
        <>
        {(wsStatus === 'offline' || offlineSavedAt) && (
          <div
            role="alert"
            className="mb-6 rounded-lg border px-4 py-2.5 text-xs font-medium"
            style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink-secondary)' }}
          >
            Offline mode — showing last saved scorecard
            {offlineSavedAt ? ` (${new Date(offlineSavedAt).toLocaleTimeString()})` : ''}.
          </div>
        )}

        {loadError && !scorecard && (
          <div role="alert" className="mb-6 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]">
            {loadError}
          </div>
        )}

        {user?.role === 'admin' && activeMatch && (
          <AdminPanel
            matchId={selectedMatchId}
            simulating={Boolean(activeMatch.simulating)}
            onActionDone={(sim) => {
              if (sim !== undefined) {
                setActiveMatch((prev) => (prev ? { ...prev, simulating: sim } : prev));
              }
            }}
          />
        )}

        {activeMatch && scorecard && (
          <>
            {activeTab === 'info' && (
              <MatchStrip
                matches={matches}
                externalMatches={externalMatches}
                externalSource={externalSource}
                externalNote={externalNote}
                selectedMatchId={selectedMatchId}
                selectedExternalId={selectedExternalId}
                onSelectMatch={(id) => handleQuickSelect({ kind: 'internal', id })}
                onSelectExternal={(id) => handleQuickSelect({ kind: 'external', id })}
                onRefreshExternal={() => void loadExternalMatches(true)}
                refreshingExternal={refreshingExternal}
              />
            )}

            {activeTab === 'live' && (
              <CrexLiveView
                match={activeMatch}
                scorecard={scorecard}
                balls={balls}
                loading={loading}
                latestSummary={latestSummary}
                onDismissSummary={() => setLatestSummary(null)}
                onGoToPredict={() => setActiveTab('predict')}
                onSelectPlayer={setSelectedPlayer}
              />
            )}

            {activeTab === 'scorecard' && (
              <ScorecardTable scorecard={scorecard} onSelectPlayer={setSelectedPlayer} />
            )}

            {activeTab === 'graphs' && <ManhattanChart match={activeMatch} scorecard={scorecard} />}

            {activeTab === 'predict' && (
              <PredictionsPanel
                matchId={selectedMatchId}
                scorecard={scorecard}
                user={user}
                myPredictions={myPredictions}
                leaderboard={leaderboard}
                onPredictionCreated={(p) => setMyPredictions((prev) => [p, ...prev])}
                onOpenAuth={() => setShowAuth(true)}
              />
            )}

            {activeTab === 'chat' && (
              <ChatPanel
                matchId={selectedMatchId}
                messages={chat}
                user={user}
                onOpenAuth={() => setShowAuth(true)}
              />
            )}

            {activeTab === 'ask' && <AskPanel matchId={selectedMatchId} />}
          </>
        )}
        </>
        )}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="animate-callout fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-2.5 text-xs font-semibold shadow-xl md:bottom-6"
          style={{
            backgroundColor: 'var(--btn-primary-bg)',
            color: 'var(--btn-primary-text)',
          }}
        >
          {toast}
        </div>
      )}

      {/* Sticky Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t backdrop-blur-md md:hidden"
        style={{
          backgroundColor: 'var(--card-bg)',
          borderColor: 'var(--card-border)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {(
          [
            { id: 'live', label: 'Live', Icon: Activity },
            { id: 'scorecard', label: 'Score', Icon: ClipboardList },
            { id: 'predict', label: 'Predict', Icon: Target },
            { id: 'chat', label: 'Chat', Icon: MessageCircle },
            { id: 'ask', label: 'Ask', Icon: Sparkles },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = !activeExternal && activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSelectedExternalId(null);
                setActiveTab(id);
              }}
              className="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition"
              style={{
                color: active ? 'var(--tab-accent)' : 'var(--ink-muted)',
              }}
            >
              <Icon className="h-4 w-4" strokeWidth={active ? 2.4 : 1.9} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {selectedPlayer && (
        <PlayerModal
          playerName={selectedPlayer}
          scorecard={scorecard}
          balls={balls}
          onClose={() => setSelectedPlayer(null)}
        />
      )}

      {showAuth && (
        <AuthModal
          onClose={() => setShowAuth(false)}
          onAuthenticated={(u) => {
            setUser(u);
            showToast(`Signed in as ${u.name}`);
          }}
        />
      )}
    </div>
  );
}
