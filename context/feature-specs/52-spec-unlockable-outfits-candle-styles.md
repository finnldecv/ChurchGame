# Feature Spec 52 — Unlockable Outfits and Candle Styles (Phase 6, part 4 of 5)

| | |
|---|---|
| **Phase** | 6 — Accounts & persistence (`docs/project-plan.md` §5) |
| **Units** | 6.8 Unlock rules and server checks, 6.9 Candle style and locked choices in the UI |
| **Estimate** | ≈ 1.5 days (system only; art is separate) |
| **Status** | Not started |
| **Depends on** | Spec 51; Spec 32 and 48 (outfits); Spec 25 (candles) |
| **Blocks** | Spec 53 (verification) |

Phase 6 split: see Spec 49.

## 1. Goal

A badge can unlock an outfit style or a candle style, and the server enforces it.

**The rewards are new models that do not exist yet** (user decision, 2026-12-25). This spec builds
the system with an **empty reward list**. Players see no change until art is added.

**Done when:** with a test reward list, a locked choice is refused by the server and becomes usable
after the badge is earned; with the real (empty) list, the game looks and behaves as before.

The plan's checklist item "Unlockable outfits and candle styles from badges" is **not ticked** until
real rewards ship.

## 2. References

- `context/architecture.md` — Candles, Avatar in the join options, Rigged avatar, Invariants
- `context/art-style-guide.md` — §9, §13 (avatar contract); every asset needs a licence row
- `context/project-overview.md` — "Unlockable outfits and candle styles"
- `docs/project-plan.md` §5 Phase 6, §6

## 3. Scope

### In scope

- Reward list, unlock granting, server checks on join and on lighting a candle
- A `styleId` on candles, with one style: `classic` (today's candle)
- Locked display in the creator and candle modal when rewards exist

### Out of scope

- Any new model, texture or color, and which badge unlocks what
- Locking anything that is free today (all bodies, the three outfit styles, all nine colors)
- Buying anything

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Reward list | `shared/unlocks.ts`: `UNLOCKS: { itemId, kind: "outfitStyle" \| "candleStyle", badgeId }[]`, empty. Anything not listed is free. | Data decides; art arrives later |
| Candle styles | `shared/candles.ts`: `CANDLE_STYLES` holds `classic` only | A seam, not invented content |
| Granting | When a badge is awarded, and again when the profile is read or a join is checked, add the items of the player's badges to `Avatar.unlockedItems` (no duplicates, never removed) | A reward added later reaches people who already have the badge |
| Test seam | Services take the list as an argument | The shipped list stays empty |
| Join check | A locked `outfitStyle` is refused with `invalid_avatar` (the client already resets to the default). Free items need no database. If the database is down a locked item counts as locked. | Invariant 6; reuses Spec 20 behaviour |
| Lighting | `lightCandle` gains optional `styleId` (missing = `classic`; unknown = refused by the schema). Locked → `candleResult { ok: false, reason: "locked" }`. | One message, extended |
| Storage and state | `Candle.styleId` column (default `classic`, new migration) and `Candle.styleId` in room state | Others must see the style |
| Unknown style on a client | Draw `classic` | Newer server, older client |
| UI | A choice appears only when there is more than one. A locked one is shown disabled with "Earn: <badge label>". With today's lists the creator and candle modal are unchanged. | No empty controls |

**When real art arrives** (a later spec): a new outfit needs its mesh in the avatar GLB
(`outfit_4`…, art guide §13, `avatarContract.ts`, triangle budget); a candle style needs its look
in `CandleGlow`/the furniture models; then add the `UNLOCKS` entries, `npm run assets:avatar`,
`assets:build`, `assets:check`, and a licence row.

## 5. Files created or changed by this spec

```
packages/shared/src/{unlocks.ts (+ test), candles.ts, avatar.ts}
apps/server/
├─ prisma/schema.prisma, migrations/<ts>_add_candle_style/
└─ src/services/unlockService.ts (+ test), candleService.ts, candleStore.ts
   rooms/ChurchRoom.ts, rooms/schema/Candle.ts
apps/client/src/{net,stores}/, ui/modals/{CandleModal,AvatarCreatorModal}.tsx
```

## 6. Implementation units

---

### Unit 6.8 — Unlock rules and server checks

**Boundary:** `packages/shared/`, `apps/server/`

**Tasks:** shared lists; migration and verify; `unlockService` (+ tests); join check and candle
check with room tests using a test list (locked, unlocked, database down, older client with no
`styleId`).

**Verify:** existing candles load as `classic`; all tests pass with the empty list; a modified
client asking for a locked item is refused.

---

### Unit 6.9 — Candle style and locked choices in the UI

**Boundary:** `apps/client/src/`

**Tasks:** send `styleId`, mirror it into the store; the choice controls (hidden with one option);
`locked` message in `candleText.ts`; profile lists unlocked item labels.

**Verify:** with a temporary local test list, the locked and unlocked states work by keyboard and
at 375 px; remove the test list; the creator and candle modal look as before; no new draw calls.

## 7. Invariants that apply

- **#1** `styleId` validated by zod before logic
- **#4** lists only in `shared`
- **#6** the server decides what is unlocked
- **#7** candle privacy is unchanged
- **#8** no new asset, budgets unchanged

## 8. Definition of done

- [ ] Units 6.8–6.9 complete and verified; no test reward left in shipped code
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check` pass
- [ ] `context/architecture.md` (unlocks, `styleId`, `locked`), `ui-context.md`,
      `progress-tracker.md` (rewards waiting for art)

## 9. Open questions

- **Which outfit and candle styles, unlocked by which badge, and who makes the models, under which
  licence?** No default: nothing ships until the user answers.
- Should any of these rewards be for signed-in accounts only? Default: no.
