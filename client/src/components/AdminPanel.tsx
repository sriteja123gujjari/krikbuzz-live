'use client';

import { useState } from 'react';
import { api, ApiError } from '@/lib/api';

interface AdminPanelProps {
  matchId: string;
  simulating: boolean;
  onActionDone: (simulating?: boolean) => void;
}

const OUTCOMES = ['0', '1', '2', '3', '4', '6', 'W', 'Wd', 'Nb'];

export function AdminPanel({ matchId, simulating, onActionDone }: AdminPanelProps) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function run(body: { action: 'ball' | 'start' | 'pause' | 'reset'; outcome?: string }) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      await api.simulate(matchId, body);
      if (body.action === 'start') { setMsg('Simulator running.'); onActionDone(true); }
      else if (body.action === 'pause') { setMsg('Simulator paused.'); onActionDone(false); }
      else if (body.action === 'reset') { setMsg('New match cycle started.'); onActionDone(); }
      else { setMsg(`Bowled${body.outcome ? ` ${body.outcome}` : ' next ball'}.`); onActionDone(); }
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mb-6 rounded-xl border p-4" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)' }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-bold uppercase tracking-[0.06em]" style={{ color: 'var(--ink)' }}>
            Admin Controls
          </span>
          <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
            {simulating ? 'Auto running' : 'Paused'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => void run({ action: simulating ? 'pause' : 'start' })} className="rounded-md px-3 py-1 text-[11px] font-semibold" style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)' }}>
            {simulating ? 'Pause' : 'Start'}
          </button>
          <button type="button" disabled={busy} onClick={() => void run({ action: 'ball' })} className="rounded-md border px-3 py-1 text-[11px] font-semibold" style={{ borderColor: 'var(--card-border)', color: 'var(--ink)' }}>
            Next Ball
          </button>
          <button type="button" disabled={busy} onClick={() => void run({ action: 'reset' })} className="rounded-md border px-3 py-1 text-[11px] font-semibold" style={{ borderColor: 'var(--card-border)', color: 'var(--ink-secondary)' }}>
            Reset Cycle
          </button>
          {OUTCOMES.map((o) => (
            <button key={o} type="button" disabled={busy} onClick={() => void run({ action: 'ball', outcome: o })} className="min-w-7 rounded border px-1.5 py-1 font-mono text-[11px] font-bold" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)', color: 'var(--ink)' }}>
              {o}
            </button>
          ))}
        </div>
      </div>
      {msg && <p className="mt-2 font-mono text-[11px]" style={{ color: 'var(--ink-secondary)' }}>{msg}</p>}
      {err && <p className="mt-2 font-mono text-[11px] text-[#991B1B]">{err}</p>}
    </div>
  );
}
