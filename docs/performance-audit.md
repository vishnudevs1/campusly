# Server read-path performance audit

Root-cause pass over the API/data layer. Everything below was measured on the
seeded dataset described at the bottom; numbers are `EXPLAIN (ANALYZE, BUFFERS)`
execution time in milliseconds from `scripts/perf-bench.mjs`.

## What was a band-aid

| Band-aid | File | What it papered over | Real cause |
| --- | --- | --- | --- |
| `globalThis` TTL cache (`cacheGet` / `cacheSet`) for `/api/feed` (15 s), `/api/events` and `/api/events/feed` (120 s), `/api/news/feed` (15 s), `/api/chat/[id]` (5 s), plus `rememberJson` (written, never read) | `src/lib/cache.ts` | Every read of these routes ran a 5-round-trip transaction per statement and chat ran eleven sequential statements. | `src/lib/db.ts` did `begin` + two `set_config` + query + `commit` as five awaits; chat loaded the room, reactions, typing, read watermark, pinned, quoted replies, meta, moderator status and slowmode one await at a time. The cache hid that latency for the first caller only and was wrong across instances (Redis-less in-process map). |
| In-flight dedupe maps (`feedLoad`, `eventsListLoad`, `eventsFeedLoad`, `chatLoad`) | same route files | Concurrent identical requests all paid the same slow path | Same slow path. Removed with the cache. |
| Hard-coded `limit 20` with no cursor on `GET /api/events` and `GET /api/news` | `src/app/api/events/route.ts`, `src/app/api/news/route.ts` | No pagination existed, so a cap kept payloads small | Missing keyset pagination (the feeds already had it). Added `limit`/`cursor` returning `next`. |
| `AbortSignal.timeout` on outbound fetches | `src/lib/ssrf.ts`, `src/lib/link-safety.ts`, `src/lib/klipy.ts` | Nothing — these are real network calls to third parties | **Kept.** A timeout on an external HTTP call is not papering over a slow query. |
| Client `fetch("/api/jobs/drain")` after reading a chat with a pending link check | `src/components/ChatPanel.tsx` | Link checks were only drained by the 15 s instrumentation timer | **Kept** (it triggers the queue immediately; the server also drains via `after()`). See the planner note below for the real cost inside `drainJobs`. |
| RLS moderator lookup per message | `migrations/008_moderation.sql` policy | Not a band-aid but a hidden cost: the moderator branch of `messages_select` scanned all conversations as a one-time subplan on every messages query (3.5 ms at 1k conversations) | Policy resolved the moderator via `exists (select 1 from conversations c where c.id = messages.conversation_id and app_moderates(c.circle_id))`; replaced with a primary-key lookup (`app_moderates_conversation`). |
| `src/lib/planner.ts` `fireDueReminders` load-all then N+1 | `src/lib/planner.ts` | The 15 s job drain issued two statements per planner item, forever (50k items → 100k statements per tick) | Candidate selection was done in JS after `select ... from planner_items` with no `where`. Moved the due + already-sent check into the query. |

## What was fixed

1. **Round trips per statement** (`src/lib/db.ts`). `begin` and both `set_config`
   calls are now one message; `commit` unchanged. 5 statement round trips → 3.
   Session-actor resolution for unscoped `sql()` calls is memoised per request in
   the existing async-local actor store instead of re-querying `sessions` for
   every statement (a page with 8 `sql()` calls did 8 session lookups).
2. **Chat read path** (`src/app/api/chat/[id]/route.ts`,
   `src/lib/conversation-access.ts`). One query (`loadConversationRoom`) answers
   access, slowmodes, moderator status, typing names and the read watermark; one
   query returns the page of messages with reactions and quoted replies folded in
   as correlated `json_agg`/`json_build_object`. Eleven awaited statements
   (55 round trips) became two (6 round trips). The double access check (once in
   `GET`, once inside `loadChat`) is gone.
3. **Search** (`migrations/030_perf_query_indexes.sql`, `031_public_search.sql`,
   `src/app/api/search/route.ts`). `ilike '%q%'` could not use any index: LIKE is
   not a leakproof operator, so under the RLS policies PostgreSQL forbids it as an
   index qual and every search scanned the whole corpus. Public rows now live in
   an RLS-free `public_search` projection (triggers keep it in sync from notes,
   snippets and events, only `visibility='everyone'`/approved rows) with trigram
   GIN indexes. 641 ms → 0.46 ms on 150k notes.
4. **Indexes for the actual query shapes** (`migrations/030_perf_query_indexes.sql`):
   partial public-feed indexes for notes/events/news, `(conversation_id, last_read_at)`
   for the chat read watermark (range scan of 30k members → index scan).
5. **Events/news list pagination** — keyset `(starts_at, id)` / `(created_at, id)`
   with `next` cursors instead of a hard cap.
6. **Session hydration** (`src/lib/session.ts`). `userFromToken` queried `sessions`
   then `users`, and the moderator/faculty allowlists were two more queries; now
   one joined query returns the user with both flags.
7. **Planner reminder tick** (`src/lib/planner.ts`) — see the audit table.
8. **Removed** `src/lib/cache.ts` and all its call sites.

## Before / after (EXPLAIN ANALYZE, ms)

| Query | Before | After | Why |
| --- | --- | --- | --- |
| feed (`/api/feed`) | 2.55 | 1.53 | partial public-feed index, no visibility filter |
| events feed (`/api/events/feed`) | 0.67 | 0.74 | plan unchanged, index now partial |
| events list (`/api/events`) | 0.66 | 0.40 | keyset pagination |
| news list / news feed | 0.59 / 0.66 | 0.62 / 0.63 | partial index |
| chat messages page | 10.65 | 0.56 | RLS policy lookup from `conversations` PK |
| chat messages + reactions + quotes | 10.65 + 0.07 + ~0.1 | 1.86 | three statements → one |
| chat read watermark | 7.43–10.31 | 0.11 | `conversation_members (conversation_id, last_read_at)` |
| search notes (`%deadline%`) | 641.38 | 0.46 | trigram GIN on `public_search` |
| search snippets | seq scan | 0.18 | trigram GIN |
| search events | 72.57 | 0.13 | trigram GIN |

### Endpoint latency (production build, 1.5 ms one-way simulated DB latency)

| Endpoint | Before (cold) | Before (in-process cache hit) | After |
| --- | --- | --- | --- |
| `GET /api/feed` | 22–28 ms | 1.6 ms | 17 ms |
| `GET /api/news/feed` | 18 ms | 3 ms | 23 ms* |
| `GET /api/chat/lounge-build` | 80–190 ms | n/a (cache never hit under load) | 58 ms |
| auth chain before any handler (`/api/calendar/month` 401) | 52 ms | — | 32 ms |

\* news feed went up 5 ms because the 15 s in-process cache was removed; the cold
path is the same 3 statements and is now the only path.

Statements per request (Postgres `log_statement=all`): feed 5 → 3, chat ~65 →
15 (11 awaited queries + 2 session queries at 5 statements each → 5 queries at
3 statements each), `/api/calendar/month` auth chain 15 → 9, search 30 → 18
(session + three parallel trigram queries).

## What was kept

- `AbortSignal.timeout` in `ssrf.ts` (6 s), `link-safety.ts` (8 s), `klipy.ts` (8 s):
  genuine third-party HTTP calls must not hang a worker.
- `pageLimit` caps (default 20, max 40): pagination bound, not a latency crutch.
- `cache-control: public, s-maxage=…` headers on public HTML/share routes: HTTP
  caching contract, not an in-process shortcut.
- ChatPanel's `/api/jobs/drain` nudge for pending link checks.

## Dataset

PostgreSQL 16, 20k users, 150k notes, 30k snippets, 8k events, 10k news,
1k conversations with one lounge of 400k messages and 30k members, 300k
reactions, 100k RSVPs. Queries run as a non-superuser role with the app's
`app.user_id`/`app.role` settings so the RLS policies apply, exactly as in
production. `scripts/perf-bench.mjs` replays the endpoint SQL in
`scripts/perf-queries.json`.
