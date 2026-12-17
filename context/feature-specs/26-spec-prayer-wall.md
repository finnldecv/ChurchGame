# Feature Spec 26 — Prayer Wall (Phase 4, part 5 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.10 Post and browse prayer requests (REST, moderation, limits), 4.11 "I prayed for this", counter and delete own, 4.12 Prayer wall UI |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 22 — Interaction system (the wall), Spec 24 — Database tables and seed data (`PrayerRequest`, `PrayerAck`) |
| **Blocks** | Spec 28 — Ambient audio and Phase 4 verification (the phase "done when") |

Phase 4 is split into seven specs:

1. Spec 22 — Interaction system: units 4.1–4.2
2. Spec 23 — Sit: units 4.3–4.4
3. Spec 24 — Database tables and seed data: units 4.5–4.6
4. Spec 25 — Candle stand: units 4.7–4.9
5. **Spec 26 — Prayer wall** (this spec): units 4.10–4.12
6. Spec 27 — Daily verse: units 4.13–4.14
7. Spec 28 — Ambient audio and Phase 4 verification: units 4.15–4.17

## 1. Goal

A player posts a prayer request on the prayer wall. Other players read it and press "I prayed
for this". The author sees how many people prayed. Text is checked before it is stored, and a
request the filter flags is held back instead of shown.

**Done when:** A posts a request and sees it on the wall. B opens the wall, sees it and presses
"I prayed for this"; the count becomes 1 for both of them after a refresh. B pressing it again
changes nothing. A cannot pray for their own request. A request with a filtered word is not
shown to B, and A sees it marked as waiting for review. A deletes their own request and it is
gone for everyone. Posting too often is refused with a clear message.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Prayer wall ("post a request (filtered/moderated) and 'I
  prayed for this' with a counter shown to the author"), Core User Flow step 7, Goals 4 and 5,
  Success Criteria 5
- `context/architecture.md` — Auth and Access Model (guest token, **no database row for a
  guest**, "Users can only modify their own data: delete their own … prayer requests"), Storage
  Model (`PrayerRequest` with moderation status and `prayedCount`, `PrayerAck` unique per
  request), Invariants 1, 2, 3, 4 and 9
- `context/code-standards.md` — **API Routes** (zod first, auth and ownership before any
  mutation, `{ data }` and `{ error: { code, message } }`, rate limit every write, thin routes
  and logic in `services/`), Data and Storage (never log user text), Testing
- `context/ui-context.md` — Layout (modals up to ~720 px for the prayer wall), Typography
  (prayer wall cards use `--font-serif`), Component Library, Border Radius
- `context/ai-workflow-rules.md` — "Server room logic and REST API / database changes for
  different features" split. Religious content is never invented.
- `docs/project-plan.md` §3 (Express serves the prayer wall REST endpoints), §4.4, §5 Phase 4,
  §8 ("Filter + moderation queue before they go public. Authors can delete their own."),
  §2.3 ("counter + notification to the author")
- Spec 10 (guest token), Spec 15 (`filterText`), Spec 18 (service and store pattern, limits),
  Spec 22 (the `prayerWall` interactable)

## 3. Scope

### In scope

- `shared`: paths, constants, status and error lists, request and response schemas
- A `PrayerStore` (Prisma and in-memory) and a `prayerService`: post, list, pray, delete
- Express routes under `/api/prayer-requests`, authenticated by the guest token
- Moderation at post time: flagged text is stored masked with the status `pending`
- The wall modal: compose, browse, pray, delete own, refresh, load more

### Out of scope

- A moderator queue, approving or rejecting requests, and notifying anyone (Phase 7). Until then
  a flagged request stays `pending`. The `rejected` status exists but nothing sets it yet
- A live notification to the author when someone prays (the MVP list mentions one). The author
  sees the new count when they open or refresh the wall. **Open question** in the tracker
- Realtime updates of the wall (no Colyseus message, no polling in Phase 4)
- Editing a request, replies, reactions other than "prayed", categories, search
- Anonymous versus named posting as a user choice. Requests are shown **without an author name**
  (see §4) and that is an open question
- Expiry or archiving of old requests (open question)
- Accounts: the author is a guest id until Phase 6

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Transport | REST, not a Colyseus message. Routes: `GET /api/prayer-requests`, `POST /api/prayer-requests`, `POST /api/prayer-requests/:id/pray`, `DELETE /api/prayer-requests/:id`. Paths are constants in `shared`. | Plan §3 and architecture: "Express REST API: prayer wall". The wall needs no room state. |
| Auth | `Authorization: Bearer <guest token>`, verified with the Spec 10 verifier by a small `requireGuest` middleware that sets `req.guestId`. A missing or bad token is `401 UNAUTHORIZED`. A `TODO(phase-6)` marks the ban check. | Same identity as the room |
| Response shape | Success `{ data }`, failure `{ error: { code, message } }` with the right HTTP status, as `/api/guest` does. Messages are fixed friendly text, never user input. | Code standards |
| Error codes | `UNAUTHORIZED` 401, `VALIDATION_ERROR` 400, `RATE_LIMITED` 429, `NOT_FOUND` 404, `OWN_REQUEST` 409, `UNAVAILABLE` 503 (no database). Added to `API_ERROR_CODE`. | One vocabulary |
| Constants | In `shared/src/prayerWall.ts`: `PRAYER_REQUEST_MIN_LENGTH` 3, `PRAYER_REQUEST_MAX_LENGTH` 300 (code points, after trimming), `PRAYER_POSTS_PER_GUEST` 3 per `PRAYER_POST_WINDOW_HOURS` 24 (counted in the **database**, so a restart does not reset it), `PRAYER_WRITES_PER_MINUTE_PER_IP` 30, `PRAYER_PAGE_SIZE` 20. | Initial values, named, tunable |
| Statuses | `PRAYER_REQUEST_STATUSES = ["pending", "approved", "rejected"] as const`. | Plan §4.4 |
| Moderation | The text is trimmed, whitespace collapsed, checked for length, then run through `filterText`. **The stored text is always the filtered text.** If `filterText` reports `flagged`, the status is `pending`, otherwise `approved`. Nothing is refused for a flagged word (the same "mask, never refuse" rule as chat). | Plan §4.5 and §8: filter plus a queue. Phase 4 has no moderator UI, so held requests wait for Phase 7. Invariant 2. |
| Visibility | Everyone sees `approved` requests. The author also sees their own `pending` ones, marked. `rejected` ones are visible to nobody in Phase 4. | A held request must not be public |
| Author name | **Not stored and not shown.** The wall shows the text, the count and the age. The author sees "Yours". **Open question** in the tracker: show the display name, or let the author choose anonymous? | The plan's `PrayerRequest` has no name field, privacy pillar ("minimal data stored"), and a prayer request can be sensitive. Safer default. |
| Listing | Newest first. Cursor paging with an opaque cursor (`createdAt` and `id`), `limit` at most `PRAYER_PAGE_SIZE`. Each item: `{ id, text, createdAt, prayedCount, prayedByMe, mine, status? }`, where `status` appears **only on the viewer's own items**. | A stable order, no offset drift while others post |
| Praying | `POST /:id/pray`: the request must be `approved` (others') and not the caller's own (`OWN_REQUEST`). In one database transaction: insert the `PrayerAck` and increment `prayedCount`. A second press by the same guest (the primary key refuses it) returns success with `added: false` and the same count. A pending, rejected or unknown request is `NOT_FOUND`. | Unique per guest and request. Plan: "others press". |
| Counter safety | `prayedCount` is changed only inside that transaction (increment, never a read-then-write). A test runs many guests at once and compares the counter with the number of acks. | Concurrency |
| Deleting | `DELETE /:id`: only the author (matched by `authorGuestId`), otherwise `NOT_FOUND` so existence is not revealed. The database cascade removes the acks. | Architecture and plan §8 |
| Rate limits | Per IP: `PRAYER_WRITES_PER_MINUTE_PER_IP` over all write routes (token bucket, `429 RATE_LIMITED`). Per guest: posting at most 1 per 10 s, and the daily count above. Pray and delete: 1 per second, burst 5, per guest. Guests are cheap to create, so the per-IP rule is the real brake. | Code standards: rate limit every write. A stronger defence is Phase 8. |
| Service | `services/prayerService.ts` builds records and applies the rules. `services/prayerStore.ts` has the interface, the Prisma store and the in-memory store. Routes in `api/prayerWall.ts` only validate, authenticate, call the service and shape the response. | Thin routes |
| Without a database | Every route returns `503 UNAVAILABLE`. The game works. | As Spec 18 |
| Logging | Ids, counts and status only. Never the text. | Code standards |
| CORS | The existing `cors({ origin })` must allow the `Authorization` header and `DELETE`. Verify with a real browser preflight and fix only if it fails. | A known trap |
| Client REST | `net/prayerApi.ts` uses the shared `request` helper from `net/api.ts` (exported for it), zod-parses every response, sends the stored guest token. The only code that calls the API. | Invariant 5 |
| UI | `PrayerWallModal` (the shared `Modal`, `rounded-3xl`, max-w ~720 px, full-screen sheet under 640 px): a compose box on top (16 px textarea, a counter from 250 characters, "Post request" disabled when empty or too short, "Posting…"), a short note "Your request is shown without your name.", then the list as cards (`rounded-2xl`, `--font-serif` text, the count as "N prayed", a "I prayed for this" button, 44 px). Your own cards say "Yours", show "Waiting for review" when `pending`, and have Delete (inline confirm, as Block does). Others' cards that you already prayed for show the button as pressed (`aria-pressed`) and disabled. A Refresh button and "Load more". Loading, empty and error states each have fixed text. | Plan, `ui-context.md` |
| Text safety | Request text is rendered as text nodes only, preserving line breaks with CSS (`white-space: pre-wrap`). | Invariant 3 |
| Refresh | Fetched when the modal opens and on Refresh. No timer. | Simple |
| Interaction | The `prayerWall` action opens the modal. The modal registers as blocking (Spec 22). | One interaction system |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ prayerWall.ts                 # paths, constants, statuses, request/response schemas (+ tests)
├─ api.ts                        # + error codes
└─ index.ts
apps/server/src/
├─ api/requireGuest.ts           # bearer token middleware (+ tests)
├─ api/prayerWall.ts             # the four routes (+ route tests)
├─ app.ts                        # mount the router, per-IP limiter
├─ services/prayerStore.ts       # interface, Prisma store, in-memory store
├─ services/prayerStore.prisma.test.ts   # runs only with DATABASE_URL
├─ services/prayerService.ts     # post, list, pray, delete, limits (+ tests)
└─ services/prayerWall.ts        # the app-wide instance
apps/client/src/
├─ net/
│  ├─ api.ts                     # export the request helper
│  └─ prayerApi.ts               # list, post, pray, delete
├─ stores/prayerWallStore.ts     # items, paging, status, compose state (+ tests)
└─ ui/
   ├─ hud/interactionActions.ts  # register the prayerWall action
   └─ modals/
      ├─ PrayerWallModal.tsx
      ├─ PrayerRequestCard.tsx
      └─ prayerText.ts           # fixed messages for each error code (+ tests)
```

## 6. Implementation units

---

### Unit 4.10 — Post and browse prayer requests

**Boundary:** `packages/shared/`, `apps/server/src/{api,services}/`

REST and database work only. No client yet.

**Tasks**

1. Shared: `prayerWall.ts` and the error codes (+ tests: a valid post, too short, too long,
   whitespace only, extra fields refused, the list response and item schemas, `status` allowed
   only as an optional field).
2. `prayerStore.ts`: the interface (`create`, `list`, `countSince`, later `addAck` and `delete`),
   the in-memory store and the Prisma store (+ the Prisma test: create, list order and cursor,
   `countSince`).
3. `prayerService.ts` (+ tests with the in-memory store and an injected clock): post stores the
   filtered text and sets `approved` or `pending`, the daily limit, the per-guest interval, list
   shows approved items and the viewer's own pending ones and nothing else, `mine` and `status`
   only on own items, paging is stable when new items arrive between pages, a store failure is
   `unavailable`, the filter runs before the store sees the text.
4. `requireGuest.ts` (+ tests: missing, malformed, tampered, expired and valid tokens).
5. Routes `GET` and `POST` with zod, the per-IP limiter and the response shapes (+ route tests in
   the style of `guest.test.ts`: 200, 400, 401, 429, 503). `app.ts` mounts them.
6. Check a real browser preflight for `Authorization` (see CORS).

**Verify**

- With the database and two guest tokens, using `curl`: post, list as the author and as another
  guest, a flagged word is masked and held (author sees `pending`, the other guest does not see
  it), the fourth post in a day is `429`, a bad token is `401`.
- No database: `503` and the game still works.
- Logs hold no request text.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.11 — "I prayed for this", counter and delete own

**Boundary:** `apps/server/src/{api,services}/`

**Tasks**

1. Store: `addAck` (transaction: insert the ack, increment `prayedCount`, return the new count
   and whether it was added) and `delete` (author only). Prisma and in-memory versions.
2. Service (+ tests): pray succeeds once, the second press is `added: false` with the same count,
   own request is `OWN_REQUEST`, pending, rejected and unknown are `NOT_FOUND`, `prayedByMe` shows
   in the list, delete by the author works and removes acks, delete by another guest is
   `NOT_FOUND`, **50 guests praying at once** give a count of 50 and exactly 50 acks, the same
   guest pressing 20 times at once gives 1.
3. Routes `POST /:id/pray` and `DELETE /:id` (+ route tests for every code), with the per-guest
   limiter.
4. Prisma test: the transaction, the primary key refusing a second ack, the cascade on delete.

**Verify**

- With `curl` and three guest tokens: A posts, B prays (count 1), B again (still 1,
  `added: false`), A prays for own (`409`), C prays (count 2), A lists and sees 2, A deletes and
  the item is gone for B and C, B deleting A's request is `404`.
- `npm test` (with the database), `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.12 — Prayer wall UI

**Boundary:** `apps/client/src/{net,stores,ui}/`, one prop in `game/` only if the wall needs a
visible label (it does not)

**Tasks**

1. `net/prayerApi.ts` with zod-parsed responses and typed errors that map to the error codes.
2. `prayerWallStore` (+ tests: load, append a page, add after posting, mark prayed, remove after
   deleting, error states, no duplicates when a refresh overlaps a post).
3. `prayerText.ts` (+ tests): one fixed friendly line per error code and for the network failure.
4. `PrayerWallModal` and `PrayerRequestCard` as in §4. Focus goes to the compose box and returns
   to where the player was. `Esc` closes. The wall registers as blocking.
5. Register the `prayerWall` action with Spec 22.
6. At 375 px the modal is a full-screen sheet with no horizontal scroll, the textarea is 16 px,
   all buttons are 44 px.

**Verify**

- Two profiles, A and B, walking to the wall (or a temporary Interact for the check). A posts: it
  appears at the top with "Yours". B opens the wall: it is there, with no name. B presses "I
  prayed for this": the button shows pressed, the count reads 1. A refreshes and sees 1. B
  refreshes and the button is still pressed after a reload of the page.
- A posts text with a filtered word: A sees it masked and "Waiting for review", B never sees it.
  Text such as `<b>x</b>` shows literally on both.
- A deletes (confirm first): gone for both after a refresh. Posting four times quickly: the
  friendly "slow down" line. No database: the "unavailable" line, the game keeps working.
- Keyboard only: Tab through the compose box, Post, each card's button and Delete, `Esc` closes.
- 375 px layout. Server restart: the requests and counts are still there.
- No new console errors.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** every route validates with the shared zod schema and is rate limited before
  logic. Authentication and ownership come before any mutation.
- **#2 Moderation before storage:** the text is filtered before it is stored. Flagged text is
  held, not published.
- **#3 No HTML from user text:** request text is rendered as text.
- **#4 Shared definitions:** paths, limits, statuses and error codes in `shared`.
- **#5 Networking boundary:** only `net/` calls the API. The modal reads a store and calls `net/`.
- **#9 Secrets:** nothing new in the client bundle.

Code standards to watch: thin routes with logic in services, the `{ data }` and
`{ error: { code, message } }` shapes, no user text in logs, named exports.

## 8. Definition of done

- [ ] Units 4.10, 4.11 and 4.12 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass, and the Prisma test runs in CI
- [ ] No architecture invariant violated (§7)
- [ ] `context/architecture.md` updated: the four routes, the guest bearer auth, the moderation
      status rule, who sees what, the limits
- [ ] `context/ui-context.md` updated: the prayer wall modal and its cards
- [ ] `context/progress-tracker.md` updated with decisions and the open questions (author name
      shown or not, a live notification for the author, retention and archiving, where the
      moderator queue appears before Phase 7, whether guests may post at all given the plan's
      age and chat questions)
