# Feature Spec 18 — Report a Player (Phase 3, part 4 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.7 Prisma + PostgreSQL setup with a `Report` table (migration only), 3.8 `report` message, report service and report modal |
| **Estimate** | ≈ 3 days |
| **Status** | Implemented |
| **Depends on** | Spec 17 — Mute & block |
| **Blocks** | Spec 19 — Emote wheel (only through shared files, not through behavior) |

Phase 3 is split into seven specs:

1. Spec 15 — Moderation v1: unit 3.1
2. Spec 16 — Chat & speech bubbles: units 3.2–3.4
3. Spec 17 — Mute & block: units 3.5–3.6
4. **Spec 18 — Report a player (and the first Prisma setup)** (this spec): units 3.7–3.8
5. Spec 19 — Emote wheel: units 3.9–3.10
6. Spec 20 — Avatar creator: units 3.11–3.12
7. Spec 21 — Avatar persistence & phase verification: units 3.13–3.14

## 1. Goal

Let a player report someone for bad behavior. The server stores the report in
PostgreSQL with an excerpt of the recent chat, so a moderator can judge it
later (the moderator panel is Phase 7).

**Done when:** one player reports another from the People panel, and a `Report`
row exists in the database with the reporter, the target, the reason and the
last chat messages. Reporting the same player again right away, reporting
yourself, or reporting too often is refused with a clear message.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Storage Model (PostgreSQL via Prisma holds
  `Report`), Invariants 1, 2, 5, 6 and 9, Auth and Access Model (a guest has
  **no database row** until Phase 6)
- `context/code-standards.md` — Data and Storage (all schema changes through
  Prisma migrations, UTC timestamps), Colyseus (persist through services,
  never from room handlers), Testing
- `context/ai-workflow-rules.md` — "Split a Prisma schema migration and the
  gameplay feature that uses it (migrate first, verify, then build the
  feature)". Protected files: existing migrations are never edited.
- `context/project-overview.md` — "Report a player (stored with a chat
  excerpt)"
- `docs/project-plan.md` §4.4 (data model draft: `Report`), §5 Phase 3, §8, §9

## 3. Scope

### In scope

- Prisma, a local PostgreSQL (Docker Compose), the first migration with the
  `Report` model only
- A CI job step that runs the migration and the database test
- A `ReportStore` interface with a Prisma implementation and an in-memory
  fake, so room tests do not need a database
- A short in-memory chat history in the room (used for the excerpt)
- The `report` message, a server → client `reportResult`, and a report modal
- Rate limits and duplicate handling

### Out of scope

- The other tables from plan §4.4 (`User`, `Avatar`, `Candle`, `PrayerRequest`,
  `PrayerAck`, `DailyVerse`). Phase 4 and Phase 6 add them. Phase 4's "Prisma +
  PostgreSQL set up" item is **partly pulled forward** by this spec. Propose a
  matching change to the plan (see Definition of done).
- Seed data (Phase 4)
- A moderator UI, notifications, status changes, bans, mutes (Phase 7)
- Free-text details from the reporter (it would be user text needing
  moderation, and the plan's `Report` has only a reason)
- Reporting from a chat line or by clicking an avatar (People panel only)
- Reporting players who already left
- Auto-block after reporting (a later nicety)
- Production database hosting (Phase 8)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| ORM | Prisma with PostgreSQL. Pin the version in `package-lock.json` and record it. **Check how the pinned major version wants its client set up** (driver adapter, `prisma.config.ts`, generator output) before coding, and follow the current docs, not memory. | Plan and architecture decide Prisma. Its setup has changed between majors. |
| Location | `apps/server/prisma/schema.prisma`, `apps/server/prisma/migrations/`, client in `apps/server/src/services/db.ts` (lazy, one instance). | Architecture: `apps/server/prisma/` |
| Local database | `docker-compose.yml` at the repo root with one `postgres` service, a named volume and a dev-only password. `.env.example` has `DATABASE_URL`. No real secret is committed. | One command for a database. `.env*` files are never committed. |
| Config | `DATABASE_URL` is optional in development and **required** when `NODE_ENV=production` (validated in `config.ts`, like the guest secret). | The game stays playable without Docker. Reports then fail clearly. |
| Without a database | A `report` returns `reportResult { ok: false, reason: "unavailable" }` and the server logs one warning at startup. Nothing else is affected. | Chat and movement must not depend on the database |
| Report model | `Report`: `id` (uuid), `reporterGuestId` (string), `targetGuestId` (string), `targetName` (name at the time), `reason` (string enum), `chatExcerpt` (JSON, nullable), `roomId`, `hall` (int), `status` (`open`, `reviewed`, `dismissed`, default `open`), `createdAt` (UTC, default now). Indexes on `(targetGuestId)` and `(status, createdAt)`. | Plan §4.4 draft, adapted: see next row |
| Deviation from the plan draft | The draft has `reporterId` and `targetUserId` pointing at `User`. Guests have no `User` row until Phase 6 (Spec 10), so these are plain **guest id strings** with **no foreign key**. Phase 6 adds a migration that links them to `User`. `targetName`, `roomId` and `hall` are added so a moderator can find the context. Record the deviation in the tracker. | The `User` table does not exist yet |
| Reasons | `harassment`, `inappropriate_language`, `spam`, `inappropriate_name`, `other`. Defined once in `shared` as an `as const` array, and the same list is stored as a plain string column (a Prisma enum would force a migration for each new reason). Validated with zod on write. | Initial list, simple to extend |
| Chat history | `services/chatHistory.ts`: a ring buffer of the last `CHAT_HISTORY_SIZE` = 50 delivered messages per room: `{ senderId, senderKey, name, text, at }`. In memory only, cleared when the room disposes. Stores the **filtered text as delivered**, never the raw text. | Privacy: we keep no more than what players saw. Moderators judge what was shown. |
| Excerpt | The last `REPORT_EXCERPT_MESSAGES` = 10 history entries newer than `REPORT_EXCERPT_WINDOW_SECONDS` = 300, **any sender** (context matters), as `{ name, text, at, isTarget }`. Empty array if there is none. | Initial values, named constants in `shared` |
| `isTarget` | Matches by `userKey` so a target who changed session id is still flagged. | A rejoin must not hide evidence |
| Message | `MESSAGE.report` (client → server) `{ targetId, reason }` where `targetId` is a session id. Server → client `MESSAGE.reportResult` `{ ok, reason? }`, with `reason` in `unavailable`, `not_found`, `self`, `rate_limited`, `duplicate`. | One new client → server type. A fixed vocabulary, as in chat. |
| Resolving ids | The server turns `targetId` into `guestId` from its own `client.auth`, **never** from client input. | Server authority. A client cannot report an invented id. |
| Limits | Per reporter: 3 reports per 10 minutes (limiter `limitPerSecond` 3/600, burst 3). The same reporter and target again within 10 minutes → `duplicate` (reply `ok: true`-like wording in the UI so it does not read as an error, but nothing is written). Reporting yourself, including your other tab (same `guestId`), → `self`. | Stops report spam and pile-ons |
| Storage path | `services/reportService.ts` builds the record and calls a `ReportStore`. The room handler only validates, rate limits, calls the service and replies. | Code standards: persist through services |
| Idempotent failure | If the database write fails, reply `unavailable`, log the error class and session id (no text), and do not retry in a loop. | Simple and safe |
| UI | `ReportModal` (Radix Dialog, `rounded-3xl`, max-w ~420 px): "Report {name}", radio list of reasons with text labels, Submit and Cancel, success toast "Thanks. Your report was sent." Reached from a new "Report" item in each People panel row. After success the modal closes. | Reuses Spec 17 pieces |
| Privacy text | The modal says in one line that a few recent chat messages are included. | The player should know what is sent |
| Logging | The server logs report counts and reasons by session id. Never names or text. | Privacy |
| Tests need a DB? | Room and service tests use the in-memory `ReportStore`. One Prisma integration test runs only when `DATABASE_URL` is set, and always in CI (service container). | Fast local tests, real coverage in CI |

## 5. Files created or changed by this spec

```
docker-compose.yml                       # postgres for local development
packages/shared/src/
├─ messages.ts                           # + report, reportResult + schemas
├─ report.ts                             # REPORT_REASONS, labels keys, excerpt constants (+ tests)
└─ constants.ts                          # + CHAT_HISTORY_SIZE, REPORT_* limits
apps/server/
├─ prisma/schema.prisma                  # Report only
├─ prisma/migrations/<timestamp>_init_report/   # created by Prisma, never hand-edited
├─ .env.example                          # + DATABASE_URL
├─ package.json                          # prisma scripts (generate, migrate)
└─ src/
   ├─ config.ts                          # + DATABASE_URL
   ├─ services/db.ts                     # lazy PrismaClient
   ├─ services/chatHistory.ts            # ring buffer (+ tests)
   ├─ services/reportStore.ts            # interface, Prisma store, in-memory store
   ├─ services/reportStore.prisma.test.ts   # runs only with DATABASE_URL
   ├─ services/reportService.ts          # build the record, limits, duplicates (+ tests)
   └─ rooms/ChurchRoom.ts                # report handler, history append in chat flow
apps/server/src/rooms/ChurchRoom.report.test.ts
apps/client/src/
├─ net/reportSender.ts                   # sendReport; connection.ts receives reportResult
├─ stores/reportStore.ts                 # last result for the modal
└─ ui/
   ├─ hud/PeoplePanel.tsx                # + Report action
   └─ modals/ReportModal.tsx
.github/workflows/ci.yml                 # + postgres service, prisma generate, migrate deploy
```

## 6. Implementation units

---

### Unit 3.7 — Prisma, PostgreSQL and the `Report` migration

**Boundary:** repo root, `apps/server/prisma/`, `apps/server/src/{config.ts,services/db.ts}`,
`.github/workflows/ci.yml`

This unit has **no gameplay**. It exists to migrate and verify first, as the
workflow rules require.

**Tasks**

1. Install Prisma at the current stable version. Read its docs for the pinned
   major version, then write the schema with the `Report` model only.
2. `docker-compose.yml` and `DATABASE_URL` in `.env.example`. Document the one
   command to start the database and the one to migrate in the tracker's
   Session Notes. Never commit a real secret.
3. Create the first migration with `prisma migrate dev`. Do not edit it by hand
   afterwards. A later change is a new migration.
4. `services/db.ts`: a lazily created client, `null` when `DATABASE_URL` is not
   set, closed on server shutdown. `config.ts` validates `DATABASE_URL`
   (required in production).
5. The server starts and runs `/health` and rooms with no `DATABASE_URL`. With
   an unreachable URL it logs a clear warning, not a crash loop.
6. CI: add a `postgres` service container, run `prisma generate` and
   `prisma migrate deploy`, and run the Prisma integration test against it.
   Make sure `npm run build` (tsup) still bundles or externalizes the client
   correctly and a clean `npm ci` works.
7. `reportStore.prisma.test.ts`: insert and read back one report, check the
   defaults (`status` open, `createdAt` set), clean up. Skips without the URL.

**Verify**

- `docker compose up -d`, `prisma migrate dev` applies the migration, and
  `prisma studio` (or `psql`) shows an empty `Report` table with the expected
  columns and indexes.
- `npm run dev` with no database: the game works. With the database: the
  server connects.
- `npm test` passes locally with and without the database. The CI workflow file
  is valid (lint it, run what can run locally).
- `npm run typecheck`, `npm run lint` and `npm run build` pass from a clean
  `npm ci`.

---

### Unit 3.8 — `report` message, service and modal

**Boundary:** `packages/shared/`, `apps/server/src/{rooms,services}/`,
`apps/client/src/{net,stores,ui}/`

Follow the networked order: shared → server + tests → client `net/` → UI.

**Tasks**

1. Shared: `REPORT_REASONS`, `reportMessageSchema`, `reportResultSchema`,
   limits and excerpt constants (+ tests).
2. `chatHistory.ts` (+ tests: capacity, order, newest-first reads, window cut).
   The chat flow appends each delivered message to it.
3. `reportService.ts` (+ tests with the in-memory store and an injected clock):
   excerpt building (window, count, `isTarget`), `self`, `not_found`,
   `rate_limited`, `duplicate`, success writes one record with `status`
   open, store failure → `unavailable`.
4. `ChurchRoom` `report` handler, thin: zod → rate limit → service → reply with
   `reportResult` to the sender only. Forget per-client state on leave.
5. Room tests: a valid report writes one record with the right guest ids (not
   session ids), the target's name at that time and an excerpt of the last
   messages (masked text as delivered), a rejoined target is still matched by
   `userKey`, a second report on the same target is `duplicate`, 4 reports on 4
   different targets in a row → the fourth is `rate_limited`, a report on an
   unknown id is `not_found`, on yourself (also from a second tab of the same
   guest) is `self`, an invalid reason is dropped, no database → `unavailable`.
6. Client `net/reportSender.ts` and the `reportResult` receiver, a small
   `reportStore` with `pending` and the result.
7. `ReportModal` and the People panel "Report" item: reason list (one option
   selected by default? **No**: nothing preselected, Submit disabled until a
   choice), Submit shows "Sending…", success toast, closes. Each failure reason
   has one fixed friendly message. Focus returns to the row's menu button.
   Names render as text.

**Verify**

- Two tabs, A and B (and a third C chatting). B and C send a few messages. A
  opens People → B → Report → picks "Harassment" → Submit. The toast appears.
- In the database exactly one row: A's guest id, B's guest id, `targetName`,
  reason, `status` open, a `chatExcerpt` JSON array with the recent messages
  (B's flagged), no raw offensive text (masked as shown to players).
- Report B again: "already reported" style message, still one row. Report
  yourself: not possible in the UI (no row for yourself) and refused if forced
  from a script.
- Stop the database and report: the modal says the service is unavailable, the
  rest of the game keeps working, nothing crashes.
- 375 px: the modal is a full-screen sheet, the radios are 44 px.
- Keyboard: open, choose with arrows, Submit with Enter, Esc cancels.
- Logs contain reasons and session ids only.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** the `report` payload is zod-validated and rate limited
  before any logic runs. Reasons come from the shared list.
- **#2 Moderation before storage:** the only user text stored is the chat
  excerpt, and it is the already filtered text. There is no free-text field.
- **#3 No HTML from user text:** names and excerpts are only shown as text. The
  excerpt is not displayed in Phase 3 at all.
- **#4 Shared definitions:** reasons, limits and message names in `shared`.
- **#5 Networking boundary:** only `net/` sends `report`. The modal reads a
  store and calls `net/`.
- **#6 Server authority:** the server resolves ids and builds the excerpt. The
  client sends a session id and a reason only.
- **#9 Secrets:** the database URL is server config. Check the client bundle
  does not contain it or any Prisma code.

Code standards to watch: services hold the logic, handlers stay thin, UTC
timestamps, migrations created and never edited, named exports.

## 8. Definition of done

- [ ] Units 3.7 and 3.8 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass from a clean `npm ci`, and CI runs
      the migration and the database test (record "remote CI not yet run" if
      there is still no remote)
- [ ] No architecture invariant violated (§7)
- [ ] `context/architecture.md` updated: `report` and `reportResult`, the
      `Report` table and its deviation (guest id strings, no foreign key), chat
      history ring buffer, `DATABASE_URL`
- [ ] `context/ui-context.md` updated: Report modal
- [ ] `context/progress-tracker.md` updated: Prisma version, the commands to
      start and migrate, decisions, and a **proposal to move "Prisma +
      PostgreSQL set up" from Phase 4 to Phase 3 in `docs/project-plan.md`**
      (protected file, do not edit it)
