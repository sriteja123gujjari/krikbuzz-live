'use client';

import { useRef, useState } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';
import { api, ApiError } from '@/lib/api';

interface AskPanelProps {
  matchId: string;
}

interface QaItem {
  id: string;
  question: string;
  answer: string;
  refused: boolean;
  source: 'gemini' | 'grounded';
}

const SUGGESTIONS = [
  'Top scorer?',
  'Most wickets?',
  'Current run rate?',
  'Last wicket?',
  'Runs in over 1?',
  'Sixes and fours?',
];

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function AskPanel({ matchId }: AskPanelProps) {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<QaItem[]>([]);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  async function ask(q: string) {
    const trimmed = q.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setQuestion('');
    try {
      const res = await api.askMatch(matchId, trimmed);
      setHistory((prev) => [{ id: `${Date.now()}`, question: trimmed, answer: res.answer, refused: res.refused, source: res.source }, ...prev]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to fetch answer.');
    } finally {
      setLoading(false);
    }
  }

  function toggleVoice() {
    if (listening && recognitionRef.current) { recognitionRef.current.stop(); setListening(false); return; }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) { setError('Voice input requires Chrome or Edge.'); return; }
    const r = new Rec();
    r.lang = 'en-IN';
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (ev) => {
      const t = ev.results?.[0]?.[0]?.transcript || '';
      if (t) { setQuestion(t); void ask(t); }
    };
    r.onerror = () => { setListening(false); setError('Could not capture voice.'); };
    r.onend = () => setListening(false);
    recognitionRef.current = r;
    setError(null);
    setListening(true);
    r.start();
  }

  return (
    <div className="mx-auto flex h-[500px] max-w-2xl flex-col overflow-hidden rounded-xl border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
      <div className="flex items-center justify-between border-b px-5 py-3" style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--line)' }}>
        <span className="text-[15px] font-semibold" style={{ color: 'var(--ink)' }}>Ask the Match</span>
        <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>Verified data only</span>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b px-4 py-2.5" style={{ borderColor: 'var(--line)' }}>
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={loading}
            onClick={() => void ask(s)}
            className="shrink-0 rounded-full border px-3 py-1 text-[11px] font-medium transition hover:opacity-80 disabled:opacity-50"
            style={{ backgroundColor: 'var(--card-subtle)', borderColor: 'var(--card-border)', color: 'var(--ink-secondary)' }}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex-1 divide-y overflow-y-auto" style={{ borderColor: 'var(--line)' }} aria-live="polite">
        {loading && <div className="p-5 text-sm" style={{ color: 'var(--ink-muted)' }}>Checking recorded deliveries…</div>}
        {history.length === 0 && !loading ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center text-sm" style={{ color: 'var(--ink-muted)' }}>
            <p className="font-semibold" style={{ color: 'var(--ink)' }}>Ask anything about this match</p>
            <p className="mt-1 max-w-sm">Answers come strictly from stored ball data. Anything outside the match record is refused.</p>
          </div>
        ) : history.map((item) => (
          <div key={item.id} className="animate-feed-enter px-5 py-4" style={{ borderColor: 'var(--line)' }}>
            <div className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Q: {item.question}</div>
            <p className="mt-1.5 text-[14px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>{item.answer}</p>
            <div className="mt-1.5 font-mono text-[10px] uppercase" style={{ color: 'var(--ink-muted)' }}>
              {item.refused ? 'Refused · not in match data' : `Verified · ${item.source}`}
            </div>
          </div>
        ))}
      </div>

      {error && <div role="alert" className="mx-4 mb-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs text-[#991B1B]">{error}</div>}

      <form onSubmit={(e) => { e.preventDefault(); void ask(question); }} className="flex items-center gap-2 border-t p-3" style={{ borderColor: 'var(--line)', backgroundColor: 'var(--card-subtle)' }}>
        <button
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
          title={listening ? 'Stop voice input' : 'Ask by voice'}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition"
          style={{
            backgroundColor: listening ? '#991B1B' : 'var(--card-bg)',
            borderColor: listening ? '#991B1B' : 'var(--card-border)',
            color: listening ? '#FFFFFF' : 'var(--ink)',
          }}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={listening ? 'Listening…' : 'Who is the top scorer?'}
          className="min-w-0 flex-1 rounded-lg border px-3.5 py-2 text-[13px] outline-none"
          style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)', color: 'var(--ink)' }}
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Ask question"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition hover:opacity-90 disabled:opacity-40"
          style={{ backgroundColor: 'var(--btn-primary-bg)', color: 'var(--btn-primary-text)' }}
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
