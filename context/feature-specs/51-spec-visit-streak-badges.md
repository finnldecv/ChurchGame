# Feature Spec 51 — Visit Streak and Badges (Phase 6, part 3 of 5)

| | |
|---|---|
| **Phase** | 6 — Accounts & persistence (`docs/project-plan.md` §5) |
| **Units** | 6.6 Visits and streak, 6.7 Badges |
| **Estimate** | ≈ 2 days |
| **Status** | Not started |
| **Depends on** | Spec 49, Spec 50, Spec 25 (candles) |
| **Blocks** | Spec 52 |

Phase 6 split: see Spec 49.

## 1. Goal

Returning is remembered gently: a visit streak and two badges, shown only to the player.

**Done when:** a player's streak grows by one for each new day they join, and the profile shows
"7 days in a row" after seven days and "Lit 10 candles" after the tenth candle.

## 2. References

- `context/project-overview.md` — design pillar "Peaceful, not competitive": no leaderboards;
  progression is gentle and optional
- `context/architecture.md` — Storage Model (`Visit`), Invariants 1, 4, 6
- `context/code-standards.md` — Data and Storage (UTC)
- `docs/project-plan.md` §4.4, §5 Phase 6

## 3. Scope

### In scope

- `Visit` table, streak calculation
- Exactly two badges (user decision, 2026-12-25), the two the plan names
- Streak and badges in the profile response and modal

### Out of scope

- More badges, points, levels, leaderboards
- Seeing another player's badges or streak
- Rewards (Spec 52)
- Reminders or notifications

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| `Visit` | `userId` (foreign key, cascade), `date` (`@db.Date`, UTC day). Primary key `(userId, date)`. | Plan §4.4; one row per day |
| When | On an accepted join, `createMany skipDuplicates`. A reconnect is not a new visit. | Simple and idempotent |
| Day boundary | UTC, as the daily verse | Consistency (open question) |
| Streak | Pure `streakFor(days, today)` in `shared`: consecutive days ending today, or yesterday if today has no visit yet; else 0. Time is passed in. | Testable without a clock |
| Badge list | In `shared/badges.ts`: `streak-7` "7 days in a row" (streak ≥ 7), `candles-10` "Lit 10 candles" (≥ 10 `Candle` rows of this user). Ids are stable and never reused. | A later badge is one entry |
| `Badge` | `userId`, `badgeId` (string), `earnedAt`. Primary key `(userId, badgeId)`. | Once earned it stays, even if the streak breaks |
| Old candles | Count all of them (rows are never deleted), so earlier candles count | Data already kept |
| Who awards | `badgeService.evaluate(userId)` on the server, after a visit is recorded and after a successful candle. Also safe to run again. Never blocks the join or the candle. | Invariant 6 |
| Guests | Earn like anyone (they have rows); an upgrade keeps them | Spec 49 |
| Delivery | `GET /api/profile` gains `streak` (number) and `badges` (`[{ id, earnedAt }]`). No new message. | No new protocol needed |
| Screen | Profile modal: "Days in a row: N" and the earned badges with a Lucide icon and label. Unearned badges are not listed. Empty state "No badges yet." No pop-up when earned. | Gentle; nothing invented |

## 5. Files created or changed by this spec

```
packages/shared/src/{badges,streak}.ts (+ tests), profile.ts
apps/server/
├─ prisma/schema.prisma, migrations/<ts>_add_visits_badges/
└─ src/services/{progressStore,badgeService}.ts (+ tests)
   rooms/ChurchRoom.ts, api/profile.ts
apps/client/src/ui/modals/ProfileModal.tsx
```

## 6. Implementation units

---

### Unit 6.6 — Visits and streak

**Boundary:** `packages/shared/`, `apps/server/`, then the modal

**Tasks:** `streakFor` and tests (empty, gap, month and year ends, today missing, duplicates);
migration; record on join; `streak` in the profile; show it.

**Verify:** two joins on one day make one row; with an injected clock, seven days give 7 and a gap
gives 1; the join works with no database.

---

### Unit 6.7 — Badges

**Boundary:** `packages/shared/`, `apps/server/`, then the modal

**Tasks:** badge list; `badgeService` (+ tests: 6 vs 7 days, 9 vs 10 candles, repeat calls, a
failing store); hooks after visit and candle; profile field; modal.

**Verify**

- With seeded test rows, the next visit or candle gives each badge once.
- A broken streak keeps the earned badge.
- A second browser on the same account shows the same streak and badges.
- A failing badge write leaves joining and lighting working.

## 7. Invariants that apply

- **#1** no new input from the client
- **#4** badge ids, labels and thresholds only in `shared`
- **#6** only the server records visits and awards badges

## 8. Definition of done

- [ ] Units 6.6–6.7 complete and verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check` pass
- [ ] `context/architecture.md`, `ui-context.md`, `progress-tracker.md` updated;
      `project-overview.md` names the two badges

## 9. Open questions (defaults used)

- Day boundary: UTC, or the player's local day? Default: UTC (Vietnam changes day at 07:00).
- Should the player be told when a badge is earned? Default: no, it appears in the profile.
- Do more badges follow? Default: no.
