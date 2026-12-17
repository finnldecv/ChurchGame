# Feature Spec 24 — Database Tables and Seed Data (Phase 4, part 3 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.5 Migration for the Phase 4 tables, 4.6 Seed script, verse data format and test helpers |
| **Estimate** | ≈ 1.5 days |
| **Status** | Not started |
| **Depends on** | Spec 18 — Report a player (Prisma 7, Docker Compose, `Report`, CI service container) |
| **Blocks** | Spec 25 — Candle stand, Spec 26 — Prayer wall, Spec 27 — Daily verse |

Phase 4 is split into seven specs:

1. Spec 22 — Interaction system: units 4.1–4.2
2. Spec 23 — Sit: units 4.3–4.4
3. **Spec 24 — Database tables and seed data** (this spec): units 4.5–4.6
4. Spec 25 — Candle stand: units 4.7–4.9
5. Spec 26 — Prayer wall: units 4.10–4.12
6. Spec 27 — Daily verse: units 4.13–4.14
7. Spec 28 — Ambient audio and Phase 4 verification: units 4.15–4.17

The plan's item "Prisma + PostgreSQL set up, with migrations and seed data" was **partly done
in Spec 18** (Prisma, Docker, CI, the `Report` table). This spec does the rest: the tables the
Phase 4 features need, and the seed mechanism. It has **no gameplay**, as the workflow rules
require ("migrate first, verify, then build the feature").

## 1. Goal

The database holds everything Phase 4 persists, with a repeatable way to fill it with seed
data, so each feature spec can start from a migrated, verified schema.

**Done when:** on a fresh database `prisma migrate deploy` creates the new tables, `prisma db
seed` fills the verse table (twice in a row, with no duplicates), the Prisma integration tests
pass locally and in CI, and the server still starts and plays with no database at all.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Storage Model (PostgreSQL via Prisma: `Candle` with `expiresAt`,
  `PrayerRequest` with moderation status and `prayedCount`, `PrayerAck` unique per user and
  request, `DailyVerse`; guests have **no `User` row until Phase 6**), Invariants 2, 7 and 9
- `context/code-standards.md` — Data and Storage (all schema changes through Prisma migrations,
  UTC timestamps, `expiresAt` for time-limited data, **seed data in `prisma/seed.ts`**), Testing
- `context/ai-workflow-rules.md` — migrate first, verify, then build the feature. Protected:
  `apps/server/prisma/migrations/**` is never edited, a new migration is created instead.
  **Religious content is never invented**: verses come from the user.
- `docs/project-plan.md` §4.4 (data model draft), §5 Phase 4
- Spec 18 §4 (the precedent for guest id strings with no foreign key, `ReportStore`, the lazy
  client in `services/db.ts`, CI with a postgres service)

## 3. Scope

### In scope

- Models `Candle`, `PrayerRequest`, `PrayerAck` and `DailyVerse` in `schema.prisma`, one new
  migration
- `prisma/seed.ts`, the `db:seed` script, `prisma.config.ts` seed hook, a CI step
- A verse data file format, validated with zod, and development-only placeholder rows
- A small shared test helper for Prisma integration tests
- Documenting the commands

### Out of scope

- Any service, route or message that uses the tables (Specs 25, 26 and 27)
- The `User`, `Avatar`, `Event` and `Visit` tables (Phase 6 and Phase 7)
- Real verse content. **The user provides it.** See the open questions
- Production hosting, backups and running migrations on deploy (Phase 8)
- Moderator tooling for any of these tables (Phase 7)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| One migration | `add_phase4_tables`, created with `prisma migrate dev`, never edited by hand afterwards. A later change is a new migration. | Workflow rules. Four small tables that go together. |
| Owners | `Candle.ownerGuestId` and `PrayerRequest.authorGuestId`, `PrayerAck.guestId`: plain **guest id strings with no foreign key to `User`**, as `Report` does. Phase 6 adds a migration that links them. | Guests have no `User` row (Spec 10). The same deviation as Spec 18, recorded again. |
| `Candle` | `id` (uuid), `ownerGuestId`, `ownerName` (display name when lit), `slotId` (string from `shared/furniture.ts`), `intention` (text, nullable: the **filtered** text), `isPublic` (boolean, default `false`), `litAt` and `expiresAt` (UTC, `timestamptz(3)`). Indexes: `(expiresAt)`, `(slotId, expiresAt)`, `(ownerGuestId, expiresAt)`. | Plan §4.4, adapted. Private by default (invariant 7). Expired rows are not deleted by the feature, the active set is `expiresAt > now`. |
| No uniqueness on `slotId` | A slot is reused after a candle expires, so there is no unique constraint. The candle service guarantees one active candle per slot (single process, Spec 25) and records that a multi-process setup needs a database rule. | Prisma has no partial unique index, and a raw-SQL migration is not worth it yet |
| `PrayerRequest` | `id` (uuid), `authorGuestId`, `text` (the **filtered** text), `status` (string: `pending`, `approved`, `rejected`; default `pending`), `prayedCount` (int, default 0), `createdAt`, `updatedAt` (UTC). Indexes: `(status, createdAt)`, `(authorGuestId, createdAt)`. | Plan §4.4. No author name column: requests are shown without one (open question, Spec 26). |
| `PrayerAck` | `requestId` (foreign key to `PrayerRequest`, **on delete cascade**), `guestId`, `createdAt`. Primary key `(requestId, guestId)`. Index `(guestId)`. | Unique per guest and request, as the architecture says. Deleting a request removes its acks. |
| `DailyVerse` | `id` (uuid), `language` (string, e.g. `en`), `position` (int, from 0), `reference` (string), `text` (string). Unique `(language, position)`. | **Deviation from the plan draft**, which has a `date` column. The plan also says "a seeded list, rotating by date", which a list with positions serves. A scheduled-date override is a Phase 7 migration if wanted. Recorded in the tracker. |
| Status values | Kept as plain strings validated by zod from `shared`, not Prisma enums (the same reasoning as report reasons: a new value must not need a migration). Lists defined in Spec 26. | Consistency with `Report.status` |
| Text safety | The columns hold **already filtered** text only (invariant 2). Nothing in this spec writes to them. | Services in later specs do the filtering |
| Seed mechanism | `apps/server/prisma/seed.ts`, wired through `prisma.config.ts` (Prisma 7: `migrations.seed`) and `npm run db:seed -w @church/server`. Idempotent: it upserts verses on `(language, position)`, so running it twice changes nothing. It removes no rows. | Standards: seed data in `prisma/seed.ts` |
| Verse data | `apps/server/prisma/seed-data/verses.json`, **provided by the user**: `[{ language, verses: [{ reference, text }] }]`, validated with zod in `seed.ts` (non-empty, reference and text lengths, no duplicate references per language). Not invented here. | Never invent religious content. Translation and licence are open questions. |
| Development placeholders | When `verses.json` does not exist and `NODE_ENV` is not `production`, the seed writes a few **obviously fake** rows (`reference` "TEST 0:1", text "Placeholder for development. Not scripture."). `NODE_ENV=production` without a real file **fails the seed with a clear message**. | The feature can be built and checked before the content arrives, and a placeholder can never reach production |
| Without a database | Nothing changes: the server runs and plays with no `DATABASE_URL` (Spec 18). The new features return `unavailable` in their own specs. | Chat and movement never depend on the database |
| Test helper | `services/testDb.ts` (test only, not exported from any production path): a helper that opens the client when `DATABASE_URL` is set and removes **only the rows a test created** (by a per-run id prefix or by returned ids), so parallel test files never delete each other's data. Tests skip without the URL, and always run in CI. | Vitest runs files in parallel on one database |
| CI | The existing job already has postgres, `db:generate` and `db:deploy`. Add `db:seed` after `db:deploy`, with a small fixture `verses.json` path through an env var so CI never needs the real file. | Seed code is tested in CI |

## 5. Files created or changed by this spec

```
apps/server/
├─ prisma/schema.prisma                      # + Candle, PrayerRequest, PrayerAck, DailyVerse
├─ prisma/migrations/<timestamp>_add_phase4_tables/   # created by Prisma, never hand-edited
├─ prisma/seed.ts                            # idempotent verse seed
├─ prisma/seed-data/                         # verses.json comes from the user (not created by this spec)
├─ prisma.config.ts                          # + seed command
├─ package.json                              # + db:seed
├─ .env.example                              # + SEED_VERSES_FILE (optional)
└─ src/
   ├─ services/testDb.ts                     # test helper
   ├─ services/seedVerses.ts                 # pure: parse and validate the data file (+ tests)
   └─ services/phase4Tables.prisma.test.ts   # runs only with DATABASE_URL
.github/workflows/ci.yml                     # + db:seed step
```

## 6. Implementation units

---

### Unit 4.5 — Migration for the Phase 4 tables

**Boundary:** `apps/server/prisma/`, `apps/server/src/services/testDb.ts`

**Tasks**

1. Add the four models with comments in the style of `Report` (why there is no foreign key to
   `User`, what each status string means, that text is filtered).
2. Run `npm run db:migrate -w @church/server -- --name add_phase4_tables`. Read the generated
   SQL once. Check the column types, `timestamptz`, the cascade and the indexes. Do not edit it.
3. `testDb.ts` and `phase4Tables.prisma.test.ts` (skips without the URL): insert and read back
   one row per table, check the defaults (`isPublic` false, `status` pending, `prayedCount` 0,
   timestamps set), a duplicate `PrayerAck` is refused by the primary key, deleting a request
   removes its acks, a duplicate `(language, position)` is refused.
4. Regenerate the client. `typecheck` and `build` still run `prisma generate` first.

**Verify**

- Fresh database: `docker compose up -d`, then `prisma migrate deploy`: all four tables with
  the expected columns and indexes (check with `psql`). An existing database with `Report` data
  migrates forward without touching it.
- `npm run dev` without a database: the game works. With it: the server connects.
- `npm test` passes with and without the database.
- `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.6 — Seed script, verse data format and test helpers

**Boundary:** `apps/server/prisma/`, `apps/server/src/services/`, `.github/workflows/ci.yml`

**Tasks**

1. `seedVerses.ts` (+ tests: a valid file passes, an empty list, a missing field, a too-long
   text, a duplicate reference in one language and a bad language code fail with a readable
   message, the loader never throws on bad JSON).
2. `seed.ts`: read the file (the path from `SEED_VERSES_FILE` or the default), use the
   placeholders only outside production, upsert on `(language, position)`, log counts only (no
   verse text), exit non-zero on a bad file or on production without a real file.
3. Wire the command in `prisma.config.ts` and `package.json`. Document in the tracker's Session
   Notes: start the database, migrate, seed (the three commands).
4. CI: seed with a fixture file after the migration and assert the row count in a test.
5. Add the question of the verse source to the tracker (see below) and ask the user for the
   file. Do not write verses yourself.

**Verify**

- `db:seed` on an empty database inserts the placeholder rows. Running it again changes nothing
  (row count the same).
- With `NODE_ENV=production` and no file, it fails with the clear message and writes nothing.
- A file with one bad entry fails as a whole and writes nothing.
- With a real `verses.json` from the user (when it exists), all rows appear in `position` order.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass. The CI file is
  valid (lint it, run what can run locally).

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#2 Moderation before storage:** no code in this spec writes user text. The columns are
  documented as holding filtered text only.
- **#7 Private intentions:** `isPublic` defaults to `false`.
- **#9 Secrets:** `DATABASE_URL` stays server only. Check that the client bundle has no Prisma
  code, as in Spec 18.

Code standards to watch: migrations created and never edited, UTC timestamps, `expiresAt` for
candles, seed data in `prisma/seed.ts`, no user text in logs.

## 8. Definition of done

- [ ] Units 4.5 and 4.6 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass, and CI runs the migration, the seed and the
      database tests (record "remote CI not yet run" if there is still no remote)
- [ ] No architecture invariant violated (§7)
- [ ] `context/architecture.md` updated: the Phase 4 tables and their deviations (guest id
      strings with no foreign key, `DailyVerse` positions instead of a date, strings instead of
      enums, one active candle per slot kept by the service)
- [ ] `context/progress-tracker.md` updated: the commands, the migration name, the open
      questions (verse source, translation, licence, languages), and a note that the placeholder
      verses must never reach production
- [ ] Proposal for `docs/project-plan.md` (protected, do not edit it): §4.4 `DailyVerse` has
      `position` instead of `date`
