# Architecture — Krikbuzz Live

## System Overview

Krikbuzz Live uses a **single-origin architecture** so one HTTPS URL serves the Next.js 15 UI, REST API (`/api/*`), and native WebSocket hub (`/ws`). This avoids CORS and WS proxy complexity during evaluation and keeps latency minimal.

```mermaid
flowchart LR
  Fan["Mobile / Web Client (Next.js 15 + PWA)"]
  SW["Service Worker (Offline Scorecard + Push)"]
  HTTP["Express 5 API (/api/*)"]
  WS["WebSocket Hub (/ws?matchId&since)"]
  Sim["Match Simulator (demo, 2.5s/ball)"]
  Engine["Cricket Engine (Pure Stats)"]
  PubSub["Pub/Sub (In-Memory or Redis G1)"]
  DB[("PostgreSQL / SQLite")]
  AI["Gemini API + Grounded Verifier"]

  Fan --> HTTP
  Fan --> WS
  Fan -. offline .-> SW
  Sim --> Engine
  Sim --> DB
  Sim --> PubSub
  Sim -. async non-blocking .-> AI
  AI -. commentary / summary .-> DB
  AI -. broadcast patch .-> PubSub
  PubSub --> WS
  WS -. replay missed balls .-> DB
  HTTP --> DB
  HTTP --> AI
```

## Reconnect & Replay Protocol (Walkthrough Q1)

**Problem:** A fan on mobile loses network at `seq=14`, misses balls `15, 16, 17`, and reconnects right as live ball `18` is bowled.

**How we guarantee zero missed balls, zero duplicates, and strict ordering:**
1. Every delivery is written to the database with a strictly **monotonically increasing integer `seq`** per match (`UNIQUE(match_id, seq)`). Even when the `demo` match loops to a new `cycle`, `seq` **never resets to 1** — preventing clients from discarding new deliveries as stale.
2. When the client reconnects to `/ws?matchId=demo&since=14`, the hub registers the socket with `replaying = true` and `maxSentSeq = 14`.
3. While the async DB query (`SELECT * FROM balls WHERE match_id = ? AND seq > 14 ORDER BY seq ASC`) runs, any live deliveries broadcast by the hub (like `seq=18`) are appended to that socket's `pendingQueue` instead of being sent out of order.
4. The hub sends every replayed ball (`15, 16, 17`), updating `maxSentSeq` after each.
5. Finally, `replaying` flips to `false` and `pendingQueue` flushes — deduplicating any message with `seq <= maxSentSeq`.

```mermaid
sequenceDiagram
  participant C as Client (lastSeq=14)
  participant H as WS Hub
  participant DB as Database

  C->>H: Connect /ws?matchId=demo&since=14
  Note over H: replaying=true, pendingQueue=[]
  H->>DB: getBallsSince(demo, 14)
  Note over H: Live ball seq=18 arrives -> buffered in pendingQueue
  DB-->>H: [15, 16, 17]
  H-->>C: ball seq=15, 16, 17
  Note over H: replaying=false, flush pendingQueue (seq > 17)
  H-->>C: ball seq=18
```

## Stopping the AI from Inventing Stats (Walkthrough Q2)

Three independent layers enforce factual grounding:
1. **Computed structured context (never raw chat history):** Before answering `"Ask the match"` or generating commentary/innings summaries, `server/src/cricket/engine.ts` computes authoritative numbers (runs, wickets, legal overs, RR, batters, bowlers, fall of wickets, over-by-over totals) directly from persisted deliveries.
2. **Scope guardrail + deterministic fast path:** Out-of-scope queries (weather, jersey numbers, past World Cups, ball speeds, future predictions) and unbowled overs are refused immediately. Common stat queries (top scorer, most wickets, run rate, last wicket, over X, boundaries, extras) return deterministic sentences built verbatim from the computed JSON.
3. **Post-generation numeric verifier:** When Gemini generates a response (commentary, open-ended Q&A, or innings summary), a regex extractor checks that **every numeric token** in the LLM's output exists in the allowed numeric set derived from the input facts JSON. Any response containing an ungrounded number is discarded and replaced with a deterministic fallback or honest refusal.

## Non-Blocking Commentary

AI commentary never sits on the live delivery critical path:
1. Simulator inserts ball → computes scorecard → broadcasts `{ type: "ball", seq, ... }` immediately (`< 50ms`).
2. In parallel (`void generateBallCommentary(...)`), the server generates 1 line of commentary, persists it, and broadcasts `{ type: "commentary", matchId, seq, commentary }`.
3. Clients patch the matching ball row in place.

## Data Model

```mermaid
erDiagram
  USERS ||--o{ PREDICTIONS : places
  USERS ||--o{ CHAT_MESSAGES : sends
  MATCHES ||--o{ BALLS : has
  MATCHES ||--o{ PREDICTIONS : has
  MATCHES ||--o{ CHAT_MESSAGES : has
  MATCHES ||--o{ INNINGS_SUMMARIES : has

  USERS {
    text id PK
    text email UK
    text name
    text password_hash
    text role
    timestamptz created_at
  }
  MATCHES {
    text id PK
    text title
    text status
    int max_overs
    jsonb team_a_json
    jsonb team_b_json
    int cycle
  }
  BALLS {
    bigserial id PK
    text match_id FK
    int seq "UNIQUE(match_id, seq)"
    int cycle
    int innings
    int over_num
    int legal_ball_index
    bool is_legal
    int runs
    int extras
    int total_runs
    bool is_wicket
    text commentary
  }
  PREDICTIONS {
    text id PK
    text match_id FK
    text user_id FK
    int cycle
    int innings
    int over_num "UNIQUE(match_id, cycle, user_id, innings, over_num)"
    text bucket
    int actual_runs
    int points
    bool scored
  }
  CHAT_MESSAGES {
    text id PK
    text match_id FK
    text user_id FK
    text user_name
    text text
    timestamptz created_at
  }
  INNINGS_SUMMARIES {
    text id PK
    text match_id FK
    int cycle
    int innings
    text headline
    jsonb highlights_json
    text source
  }
```

## Key Trade-offs

| Decision | Why | Trade-off |
| --- | --- | --- |
| Single-origin Next.js static export + Express/`ws` | One URL serves UI, `/api/*`, and `/ws`; zero CORS/WS proxy issues for automated grading | No per-request SSR for match pages (acceptable for a real-time client dashboard) |
| Dual DB adapter (`pg` + built-in `node:sqlite`) | Zero native compilation locally, true PostgreSQL in production via `DATABASE_URL` | Maintaining two SQL dialects for repository queries |
| Monotonic `seq` across `demo` loops | Reconnecting WS clients never get stuck ignoring balls after match restart | `balls` table grows over time (bounded in prod via archival job / `since` limit) |
| In-memory rate limiter default | Zero extra dependency for single-node free tier | Resets on restart; multi-instance needs Redis sorted sets (`ZREMRANGEBYSCORE`) |

## What Breaks First at 100,000 Fans? (Walkthrough Q3)

1. **Single-node WebSocket memory & event-loop fan-out (breaks first):** Serializing JSON and calling `ws.send()` 100,000 times on one Node thread stalls the event loop beyond the 1-second SLA and exhausts open file descriptors / RAM (~2–5 GB).
   - **Fix:** Horizontally scale WS gateway nodes behind a load balancer using our **Redis Pub/Sub adapter** (or NATS/Kafka fan-out), pre-serialize each ball JSON string **once**, and shard rooms across nodes (~5–10k sockets per pod).
2. **Reconnect thundering herd against the DB:** If 30k mobile fans reconnect simultaneously after a blip, 30k `getBallsSince` queries crush Postgres.
   - **Fix:** Serve the last ~200 balls of each match from an **in-memory ring buffer / Redis Stream** (only fall back to Postgres for deep history), and add randomized jitter to client reconnect backoff.
3. **In-memory chat rate limiting & DB write bursts:** Single-node `SlidingWindowLimiter` stops being consistent across pods, and leaderboard aggregation (`GROUP BY` on `predictions`) gets expensive.
   - **Fix:** Move rate limiting to Redis (`INCR`/Lua sliding window), maintain live leaderboard scores in a **Redis Sorted Set (`ZINCRBY`)**, and batch-insert chat messages.
4. **LLM API rate limits on commentary/moderation:**
   - **Fix:** Commentary runs **once per ball** (not per fan!), cached and broadcast. Moderation runs fast local rules first and queues/caches Gemini calls with circuit-breaking fallback.
