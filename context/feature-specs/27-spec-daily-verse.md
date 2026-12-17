# Feature Spec 27 — Daily Verse (Phase 4, part 6 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.13 Verse service and `GET /api/verse/today`, 4.14 Welcome board verse card |
| **Estimate** | ≈ 1.5 days |
| **Status** | Not started |
| **Depends on** | Spec 22 — Interaction system (the welcome board), Spec 24 — Database tables and seed data (`DailyVerse` and the seed) |
| **Blocks** | Spec 28 — Ambient audio and Phase 4 verification |

Phase 4 is split into seven specs:

1. Spec 22 — Interaction system: units 4.1–4.2
2. Spec 23 — Sit: units 4.3–4.4
3. Spec 24 — Database tables and seed data: units 4.5–4.6
4. Spec 25 — Candle stand: units 4.7–4.9
5. Spec 26 — Prayer wall: units 4.10–4.12
6. **Spec 27 — Daily verse** (this spec): units 4.13–4.14
7. Spec 28 — Ambient audio and Phase 4 verification: units 4.15–4.17

## 1. Goal

The welcome board in the courtyard shows a Bible verse that changes each day. The verse comes
from the seeded list in the database and rotates by date, the same for everyone on the same day.

**Done when:** walking up to the welcome board and pressing the prompt opens a card with
today's verse (reference and text). The verse is the same for two players on the same day and a
different one the next day (checked with an injected clock). With the database stopped the card
shows a neutral "not available" line and the game keeps working.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Daily verse ("shown on the welcome board, rotating by date"),
  Core User Flow step 5
- `context/architecture.md` — Storage Model (`DailyVerse`), Invariants 1, 3, 4, 5 and 9
- `context/code-standards.md` — API Routes (zod, `{ data }` and `{ error }` shapes, rate limit,
  thin routes), Data and Storage (seed data in `prisma/seed.ts`), Testing
- `context/ui-context.md` — Typography ("Daily verse and prayer wall cards use `--font-serif`"),
  Layout (modals), Component Library
- `context/ai-workflow-rules.md` — **Religious content (verses, prayers) is never invented. Use
  only what the specs define or what the user provides.**
- `docs/project-plan.md` §2.2 (courtyard: welcome board), §4.4 (`DailyVerse`), §5 Phase 4
- Spec 24 (the table, the seed and the placeholder rule), Spec 22 (the `welcomeBoard`
  interactable)

## 3. Scope

### In scope

- A pure rotation function and a verse service (with a small per-day cache)
- A public read-only route for today's verse
- The welcome board action and a verse card (serif)

### Out of scope

- **The verse text itself.** The user provides `verses.json` (Spec 24). This spec never writes
  scripture
- Choosing a translation, its licence, or more than one language in the UI (open questions)
- A scheduled verse for a chosen date, and any editing tool (Phase 7: "manage daily verses")
- Putting the verse on the 3D board as a texture, or in the loading screen (Phase 5)
- Notifications, sharing, favourites, a verse history

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Rotation | `verseIndexFor(dayNumber, count) = dayNumber mod count`, where `dayNumber` is whole days since 1970-01-01 in **UTC**. A pure function in `shared/src/verse.ts` (+ tests: wraps, handles `count` of 1, never negative, changes exactly at UTC midnight). | Everyone sees the same verse on the same day, with no state |
| Day boundary | UTC. A player in Vietnam (UTC+7) sees the verse change at 07:00 local time. **Open question** in the tracker. | A server-side rule is simple and consistent. A local-time rule needs the client's zone. |
| Source | The verse is the row of `DailyVerse` for the language with `position = index`, rows ordered by `position`. | Spec 24 table |
| Language | The route takes `?language=` (a short code, validated by zod against `^[a-z]{2}(-[A-Z]{2})?$`). The client sends `DEFAULT_VERSE_LANGUAGE` from `shared` (`"en"`). If the language has no rows the route falls back to the default, then to `NOT_FOUND`. **Open question:** the launch language or languages. | The plan's languages question is unanswered. A parameter costs nothing. |
| Route | `GET /api/verse/today` returns `{ data: { date, language, reference, text } }`. **No authentication** (public, read-only data), rate limited per IP (60 per minute). Errors: `400 VALIDATION_ERROR`, `404 NOT_FOUND` (no verses for the language), `429 RATE_LIMITED`, `503 UNAVAILABLE` (no database). The path is a constant in `shared`. | Code standards: validated, limited, consistent shapes. Anyone can read a verse. |
| Cache | The service keeps the list for a language in memory and the chosen verse per (language, UTC date), for the day. It refreshes when the date changes, and the whole list at most every 10 minutes so a re-seed shows up without a restart. A failed load keeps serving the last good copy. | Almost no database traffic |
| Clock | All time comes from an injected `now`. | Testable day changes |
| Placeholders | In development the table may hold only the Spec 24 placeholders ("TEST 0:1 … Not scripture."). The card shows them as they are. They never reach production because the seed refuses to run there without a real file. | Never invent scripture |
| Interaction | The `welcomeBoard` action opens the verse card. Its verb: "Read the verse". | Spec 22 |
| Card | `VerseCard` (the shared `Modal`, `rounded-3xl`, max-w ~420 px, full-screen sheet under 640 px): a small label "Today's verse" (sans), the text in `--font-serif`, large, the reference below it, a Close button. Loading shows a skeleton line. The text is plain text. Failure shows one fixed line, "Today's verse isn't available right now.", and Close. | `ui-context.md` typography. Calm and short. |
| Client fetching | `net/verseApi.ts` fetches once per page load per day and keeps the result in `stores/verseStore.ts` (with the date, so a page left open overnight refetches). The card opens instantly from the store when it has today's verse. | One request a day per player |
| Pre-fetch | The client may fetch on join, not on page load, so the board opens at once. No retry loop: one retry on the next open. | Simple |
| Logging | Counts and codes only, never verse text. | Habit from earlier specs, and it keeps logs short |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ verse.ts                      # VERSE_PATH, DEFAULT_VERSE_LANGUAGE, verseIndexFor, response schema (+ tests)
└─ index.ts
apps/server/src/
├─ api/verse.ts                  # GET /api/verse/today (+ route tests)
├─ app.ts                        # mount the router
├─ services/verseStore.ts        # interface, Prisma store, in-memory store
├─ services/verseStore.prisma.test.ts    # runs only with DATABASE_URL
├─ services/verseService.ts      # list cache, today's verse, fallback (+ tests)
└─ services/verses.ts            # the app-wide instance
apps/client/src/
├─ net/verseApi.ts               # fetch today's verse
├─ stores/verseStore.ts          # verse, date, status (+ tests)
└─ ui/
   ├─ hud/interactionActions.ts  # register the welcomeBoard action
   └─ modals/VerseCard.tsx
```

## 6. Implementation units

---

### Unit 4.13 — Verse service and `GET /api/verse/today`

**Boundary:** `packages/shared/`, `apps/server/src/{api,services}/`

**Tasks**

1. Shared: `verse.ts` (+ tests as in §4, and the response schema).
2. `verseStore.ts` (interface, in-memory, Prisma) and its Prisma test (rows come back ordered by
   `position`).
3. `verseService.ts` (+ tests with an injected clock): the verse for a day, the same one all day,
   the next one the next UTC day, the wrap at the end of the list, one verse in the list, the
   language fallback, an empty list is `not_found`, a failed load keeps the last good copy, the
   10-minute refresh picks up a new row, the log line has no text.
4. Route and per-IP limiter (+ route tests: 200, 400 for a bad language, 404, 429, 503).

**Verify**

- Seed the placeholder rows (Spec 24). `curl` the route: a row comes back. With the clock moved a
  day in a test, the next position comes back. A second call the same day hits the cache (one
  database read, checked in a service test).
- No database: `503`, and `npm run dev` still plays.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.14 — Welcome board verse card

**Boundary:** `apps/client/src/{net,stores,ui}/`

**Tasks**

1. `net/verseApi.ts` (zod-parsed response) and `verseStore` (+ tests: a fresh fetch, reuse on the
   same date, a refetch when the date changes, errors keep an older verse of today, loading and
   failure states).
2. `VerseCard` as in §4, registered as blocking while open (Spec 22). Focus moves to the Close
   button, `Esc` closes, focus returns.
3. Register the `welcomeBoard` action with Spec 22.
4. Pre-fetch after a successful join.
5. At 375 px the card fits without scrolling for a verse of up to about 400 characters.

**Verify**

- Walk to the welcome board in the courtyard. The prompt "Read the verse" shows, `E` opens the
  card with the reference and text, `Esc` closes it.
- Two tabs show the same verse. Change the day in a dev setup (a test clock or a changed date in
  the placeholder list order) and see the next one after a reload.
- Stop the database: the fixed "isn't available" line, the rest of the game works.
- A verse that contains `<` and `&` shows literally.
- 375 px layout, keyboard only, no new console errors.
- With a real `verses.json` from the user, read three consecutive days' verses for sense (a
  human check, no content is written by this spec).

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** the query is validated with zod and the route is rate limited.
- **#3 No HTML from user text:** verse text is rendered as text.
- **#4 Shared definitions:** the path, the default language and the rotation rule in `shared`.
- **#5 Networking boundary:** only `net/` calls the API.
- **#9 Secrets:** nothing new in the client bundle.

Code standards to watch: thin route, injected clock, one writer of the cache, named exports. Not
a code standard but a rule of this project: no scripture written by the assistant.

## 8. Definition of done

- [ ] Units 4.13 and 4.14 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] The real verse list is requested from the user, and the tracker says whether it has arrived
- [ ] `context/architecture.md` updated: the route, the UTC rotation rule, the cache
- [ ] `context/ui-context.md` updated: the verse card
- [ ] `context/progress-tracker.md` updated with decisions and open questions (translation and
      licence, languages, UTC versus local day, how many verses are needed before launch)
