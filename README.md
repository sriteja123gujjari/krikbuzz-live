# Krikbuzz Live 🏏

[**Open the live match**](https://krikbuzz-live-sriteja.onrender.com) · [Service health](https://krikbuzz-live-sriteja.onrender.com/api/health) · [![CI](https://github.com/sriteja123gujjari/krikbuzz-live/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sriteja123gujjari/krikbuzz-live/actions/workflows/ci.yml)

Follow a simulated India vs Australia match ball by ball. Check the scorecard, predict the next over, or ask “Who is the top scorer?” in **Ask Match**. The answer comes from the recorded deliveries.

The demo runs on Render Free with Neon PostgreSQL. Allow about a minute for the first request after inactivity. The simulator starts automatically.

**Fan sign-in** — Use **Sign in → Fill** or enter `fan@krikbuzz.live` and `FanPass123!`. The hosted admin password is private.

![Live match with over history, batting figures and commentary](docs/live.webp)

<details>
<summary>Mobile match centre and scorecard</summary>

<img src="docs/mobile.webp" alt="Live match on a phone" width="340"> <img src="docs/scorecard.webp" alt="Batting and bowling scorecard on a phone" width="340">

</details>

[Architecture](ARCHITECTURE.md) · [CI workflow](.github/workflows/ci.yml) · [MIT license](LICENSE)

---

## Feature Status

| Requirement | Status | Details |
| --- | --- | --- |
| **M1** Auth & roles | ✅ Complete | Signup/login with `scrypt` salted hashes, HMAC JWT Bearer tokens, `fan` / `admin` enforced server-side (`role` ignored on signup). |
| **M2** Live feed & scorecard | ✅ Complete | Every delivery persisted with monotonic `seq`; exact runs, wickets, legal-ball-only overs, CRR/RRR, extras, batters, bowlers, fall of wickets. |
| **M3** Realtime & replay | ✅ Complete | Native `ws` hub at `/ws?matchId=<id>&since=<seq>`; ordered replay before buffered live messages; verified with 50 concurrent clients < 1s. |
| **M4** Predictions & leaderboard | ✅ Complete | Predict next over (`0-5`, `6-10`, `11+`), locked at first ball of over, DB unique constraint prevents double picks, scored 10 exact / 3 adjacent. |
| **M5** Fan chat & moderation | ✅ Complete | Realtime chat per match, 5 msgs / 10s sliding-window rate limit (`429`), rule + Gemini moderation blocking abuse (`422`). |
| **M6** AI commentary & Q&A | ✅ Complete | Non-blocking async 1-line commentary; grounded "Ask the match" with numeric verification guardrail & honest refusals. |
| **M7** Product quality | ✅ Complete | Mobile-first dark broadcast UI (Next.js + Tailwind v4), loading/empty/error states, ARIA live regions, keyboard-accessible tabs. |
| **G1** Multi-instance WS scaling | ✅ Ready | Optional Redis pub/sub adapter (`REDIS_URL`), transparently falling back to in-process pub/sub when unset. |
| **G2** AI innings summary | ✅ Complete | Generates headline + 3 grounded highlights when each innings completes. |
| **Bonus** PWA offline scorecard | ✅ Complete | Service worker (`sw.js`) + `manifest.json` + `localStorage` fallback snapshot for offline scorecard viewing. |
| **Bonus** Voice "Ask the match" | ✅ Complete | Web Speech API mic input in Ask panel (`en-IN`). |
| **Bonus** Web Push for wickets | ✅ Complete | VAPID Web Push subscription + notification handler on wicket events. |

---

## Tech Stack

- **Frontend**: Next.js 15 (App Router, `output: 'export'`), React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend**: Node.js 22+, Express 5, TypeScript, native `ws` WebSocket server, Zod validation
- **Storage**: PostgreSQL (`pg`) when `DATABASE_URL` is set (Neon / Supabase / Render); automatic persistent SQLite (`node:sqlite`) locally
- **Realtime Scaling**: Redis pub/sub (`ioredis`) optional adapter via `REDIS_URL`
- **AI**: Google Gemini REST API (`GEMINI_API_KEY`) with strict deterministic grounded fallback & post-generation numeric verification

---

## Quick Start (Local)

Use Node.js 22.14 or newer. The production build serves the Next.js static export, Express API and WebSocket hub from one origin.

```bash
# 1. Install dependencies
npm ci

# 2. Configure environment (optional — works out of the box with SQLite + grounded AI fallback!)
cp .env.example .env

# 3. Run in development (Express/WS on :3000 + Next.js on :3001)
npm run dev
```

Open `http://localhost:3001` (or build & serve everything from ONE port `http://localhost:3000`):

```bash
npm run build
npm start
```

### Tests

GitHub Actions runs type checking, tests, and a production build on every push and pull request.

```bash
# Unit tests (scorecard engine, legal balls, buckets, moderation, grounded AI guardrails)
npm run test:unit

# End-to-end contract test (all required endpoints, RBAC, 409 lock, 422 mod, 429 rate limit,
# WS reconnect replay, and 50 concurrent WebSocket clients receiving a ball within 1 second)
npm run test:contract

# Run all tests
npm test
```

---

## Required API & WebSocket Contract

| Method / Path | Auth | Response / Notes |
| --- | --- | --- |
| `GET /api/health` | Public | `{ "status": "ok", ... }` |
| `POST /api/auth/signup` | Public | `{ email, password, name }` → `201 { token, user }` (always `fan`) |
| `POST /api/auth/login` | Public | `{ email, password }` → `200 { token, user }` |
| `GET /api/matches` | Public | `{ matches: [...] }` (`demo` match always live) |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` every ball with `seq > since` |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Replays missed balls in order, then streams `{ type: "ball", seq, ... }` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`); `409` if locked or duplicate |
| `GET /api/matches/:id/leaderboard` | Public | `{ leaderboard: [...] }` |
| `POST /api/matches/:id/chat` | Bearer | `{ text }`; `429` if >5 msgs/10s; `422` if moderation blocks |
| `POST /api/matches/:id/ask` | Optional | `{ question }` → `{ answer, grounded, refused, sources }` |
| `POST /api/matches/:id/simulate` | Admin | `401` unauth, `403` fan, `200` admin (`action`: `ball`/`start`/`pause`/`reset`) |

---

## Environment Variables (`.env.example`)

- `PORT` (default `3000`)
- `JWT_SECRET` (set a long random value in production)
- `DATABASE_URL` (PostgreSQL URL for production; empty uses persistent SQLite at `./data/krikbuzz.db`)
- `GEMINI_MODEL` (default `gemini-3.5-flash-lite`)
- `GEMINI_API_KEY` (optional; enables Gemini for open-ended "Ask the match" Q&A, plus optional background tasks)
- `GEMINI_BACKGROUND` (default `false`; set to `true` to also use Gemini for ball commentary, innings summaries, and secondary chat moderation)
- `CRICKET_API_KEY` (optional; free key from [CricketData.org](https://cricketdata.org) for live auto-updating real matches via `/api/external/matches`; when unset, falls back to curated Dec 27, 2026 ongoing matches)
- `CRICKET_API_CACHE_MS` (default `180000` — 3-minute cache to stay inside the free tier quota)
- `REDIS_URL` (optional; enables G1 Redis pub/sub multi-instance WS fan-out)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (seeded admin account)
- `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` (optional; generate via `npx web-push generate-vapid-keys`)

---

## Local test accounts

These defaults apply to a new local database. The hosted admin account uses a separate private password. Changing the seed variables does not rotate passwords for existing accounts.

| Role | Email | Password |
| --- | --- | --- |
| **Fan** | `fan@krikbuzz.live` | `FanPass123!` |
| **Admin** | `admin@krikbuzz.live` | `AdminPass123!` (override via `ADMIN_PASSWORD` in prod) |

---

## Deployment and verification

1. Create an empty PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. Deploy the [Dockerfile](Dockerfile) from `main` on [Render](https://render.com) or use the [Render Blueprint](render.yaml). Choose the same region as the database and set the health check to `/api/health`.
3. Set `DATABASE_URL`, a random `JWT_SECRET`, and a private `ADMIN_PASSWORD` before the first start. Set `GEMINI_API_KEY` only if you want to enable Gemini. Leave Redis and VAPID variables unset unless you use those integrations.
4. Verify that health reports `ok` and `postgres`. The demo uses in-memory pub/sub. The health endpoint does not call Gemini. It reports the last provider request as disabled, untried, successful or failed. An individual answer's `source` tells you whether it used Gemini or the built-in rules.
5. To test offline access, open the match online, let it finish loading and disconnect. Reload the page to see the saved scorecard. Reconnect to resume live updates.

## AI Usage Log

- Codex helped update the Gemini client, add failure and recovery tests, fix offline reloads, configure deployment and prepare the screenshots. The hosted demo enables Gemini for open-ended **Ask Match** questions with `GEMINI_BACKGROUND=false` to preserve free-tier quota, and falls back to grounded deterministic answers if unavailable.
- Used AI coding assistance (Antigravity) to scaffold the single-origin Next.js 15 + Express + `ws` architecture, draft unit/contract tests, and design the grounded AI guardrails and documentation.
- Automated tests cover scoring, replay, prediction locking, moderation, numeric verification and Gemini failure handling (`npm test`).
