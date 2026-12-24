'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { LeaderboardEntry, MatchScorecard, Prediction, PredictionBucket, User } from '@/lib/types';

interface PredictionsPanelProps {
  matchId: string;
  scorecard: MatchScorecard;
  user: User | null;
  myPredictions: Prediction[];
  leaderboard: LeaderboardEntry[];
  onPredictionCreated: (pred: Prediction) => void;
  onOpenAuth: () => void;
}

const BUCKETS: Array<{ value: PredictionBucket; label: string; sub: string }> = [
  { value: '0-5', label: '0–5', sub: 'Low' },
  { value: '6-10', label: '6–10', sub: 'Medium' },
  { value: '11+', label: '11+', sub: 'High' },
];

export function PredictionsPanel({
  matchId,
  scorecard,
  user,
  myPredictions,
  leaderboard,
  onPredictionCreated,
  onOpenAuth,
}: PredictionsPanelProps) {
  const [submitting, setSubmitting] = useState<PredictionBucket | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const target = scorecard.nextPredictableOver;
  const existingForTarget = target
    ? myPredictions.find((p) => p.innings === target.innings && p.over === target.over)
    : undefined;

  async function handlePredict(bucket: PredictionBucket) {
    if (!user) { onOpenAuth(); return; }
    if (!target) return;
    setSubmitting(bucket);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.submitPrediction(matchId, target.innings, target.over, bucket);
      onPredictionCreated(res.prediction);
      setSuccess(`Saved ${bucket} runs for Innings ${target.innings}, Over ${target.over}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save prediction.');
    } finally {
      setSubmitting(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-6">
        <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
          <div className="flex items-center justify-between">
            <h3 className="text-[16px] font-semibold" style={{ color: 'var(--ink)' }}>Predict Next Over</h3>
            <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>+10 exact · +3 close</span>
          </div>

          {!target ? (
            <p className="mt-3 text-sm" style={{ color: 'var(--ink-muted)' }}>
              No open over right now — wait for the next innings or match loop.
            </p>
          ) : (
            <>
              <div className="mt-2 flex items-center justify-between text-[13px]">
                <span style={{ color: 'var(--ink-secondary)' }}>Innings {target.innings}, Over {target.over}</span>
                <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>Locks on ball 1</span>
              </div>

              {existingForTarget ? (
                <div className="mt-4 rounded-lg border px-4 py-3 text-sm font-medium" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--ink)', color: 'var(--ink)' }}>
                  Your pick: <strong className="font-mono">{existingForTarget.bucket}</strong> runs (locked)
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-3 gap-3">
                  {BUCKETS.map((b) => (
                    <button
                      key={b.value}
                      type="button"
                      disabled={submitting !== null}
                      onClick={() => void handlePredict(b.value)}
                      className="rounded-lg border py-4 text-center transition hover:opacity-80 active:scale-[0.98] disabled:opacity-50"
                      style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink)' }}
                    >
                      <div className="font-display text-2xl font-bold tabular-nums">{submitting === b.value ? '…' : b.label}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: 'var(--ink-muted)' }}>{b.sub}</div>
                    </button>
                  ))}
                </div>
              )}

              {!user && (
                <p className="mt-3 text-xs" style={{ color: 'var(--ink-muted)' }}>
                  <button type="button" onClick={onOpenAuth} className="font-semibold underline" style={{ color: 'var(--ink)' }}>
                    Sign in
                  </button>{' '}
                  to lock picks and join the leaderboard.
                </p>
              )}
            </>
          )}

          {error && <p role="alert" className="mt-3 text-xs font-medium text-[#991B1B]">{error}</p>}
          {success && <p role="status" className="mt-3 text-xs font-medium" style={{ color: 'var(--ink)' }}>{success}</p>}
        </div>

        {user && myPredictions.length > 0 && (
          <div className="rounded-xl border p-5" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
            <h3 className="mb-3 text-[14px] font-semibold" style={{ color: 'var(--ink)' }}>Your Picks</h3>
            <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
              {myPredictions.slice(0, 8).map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2 text-[13px]" style={{ borderColor: 'var(--line)' }}>
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    Inn {p.innings} · Ov {p.over} <strong className="ml-1 font-mono" style={{ color: 'var(--ink)' }}>{p.bucket}</strong>
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums" style={{ color: p.scored ? 'var(--ink)' : 'var(--ink-muted)' }}>
                    {p.scored ? `${p.actualRuns}r · +${p.points}` : 'Pending'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="lg:col-span-6">
        <div className="overflow-hidden rounded-xl border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
          <div className="flex items-center justify-between border-b px-5 py-3" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}>
            <span className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>Leaderboard</span>
            <span className="font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>{leaderboard.length} fans</span>
          </div>
          {leaderboard.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
              No predictions scored yet.
            </p>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--line)' }}>
              {leaderboard.slice(0, 12).map((entry) => {
                const isMe = user?.id === entry.userId;
                return (
                  <div
                    key={entry.userId}
                    className="flex items-center justify-between px-5 py-3 text-[13px]"
                    style={{
                      backgroundColor: isMe ? 'var(--card-subtle)' : 'transparent',
                      borderColor: 'var(--line)',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-5 font-mono text-xs font-bold" style={{ color: 'var(--ink-muted)' }}>
                        {entry.rank}
                      </span>
                      <span className="font-semibold" style={{ color: 'var(--ink)' }}>
                        {entry.name} {isMe && <span className="ml-1 text-[11px] font-normal" style={{ color: 'var(--ink-muted)' }}>(you)</span>}
                      </span>
                    </div>
                    <span className="font-mono font-bold tabular-nums" style={{ color: 'var(--ink)' }}>
                      {entry.points} pts
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
