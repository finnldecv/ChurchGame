# Feature Spec 38 — Art Direction Sign-off (Phase 5 leftovers, part 1 of 5)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5), unticked item "Final art direction" |
| **Units** | 5.23 Style decisions, 5.24 Palette and contrast applied |
| **Estimate** | ≈ 1–2 days, mostly the user's time |
| **Status** | Unit 5.23 decided (2026-12-22); unit 5.24 (palette walk, applying contrast fixes) not started |
| **Depends on** | Spec 29 (guide and palette written), Spec 36 (evening colors) |
| **Blocks** | Specs 39, 40, 41 (they need the final style and palette) |

Phase 5 leftovers are split into five specs: **38 (this)**, 39 Real church and props models, 40 Real rigged
avatar, 41 Outfit system on the real avatar, 42 Real-device performance and Phase 5 verification.

## 1. Goal

Turn the Spec 29 defaults into decisions. `context/art-style-guide.md` and `game/scenes/palette.ts` exist,
but the user has not read the guide or answered its "default, open" points, and four contrast fixes are
only proposals. This spec ends with a style the artist can model against and a palette that was judged by
eye in the running game.

## 2. References

- `context/art-style-guide.md` (all sections, esp. 2 palette, 7 lighting, 10 checklist, 11 contrast)
- `context/ui-context.md` — theme tokens
- `context/progress-tracker.md` — Spec 29 "Not checked by hand", Phase 5 open questions
- `game/scenes/palette.ts`, `ui/contrast.test.ts`

## 3. Scope

### In scope

- The user's answers to every "default, open" point in the guide
- Walking the four areas on all three presets to judge and tune the palette
- Applying or rejecting the four contrast proposals (`--text-muted`, HUD pill alpha, `--border-focus`)
- Final evening colors (Spec 36 open item)

### Out of scope

- Modeling (Spec 39), avatar (40, 41), measurements (42)
- New UI components or new features

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Source of truth | The guide table and `palette.ts` change together in one commit | They must not drift |
| Open points | Each answer is written into the guide and removed from the tracker's open list | One place |
| Contrast | Apply a proposal by emptying its entry in `PROPOSED_FIXES`; a rejected one gets a recorded reason and an AA exception note | The test pins the set |
| Evening | Final colors from art direction, still a manual per-device setting | Spec 36 decision stands |

## 5. Files changed

```
context/art-style-guide.md             # answers, final palette, licence table intact
context/ui-context.md                  # token changes
apps/client/src/game/scenes/palette.ts # tuned swatches
apps/client/src/ui/theme.css           # applied contrast fixes
apps/client/src/ui/contrast.test.ts    # PROPOSED_FIXES updated
context/progress-tracker.md
```

## 6. Implementation units

### Unit 5.23 — Style decisions

**Tasks**

1. The user reads the guide and answers every "default, open" point.
2. Update the guide; mark each answered point final.
3. List anything the artist still needs (reference images, silhouette rules) as guide sections, not code.

**Verify:** the guide has no "default, open" left, or each remaining one has a named owner.

### Unit 5.24 — Palette and contrast applied

**Tasks**

1. Walk courtyard, nave, chapel and garden on *Super light*, *Balanced*, *Beautiful*, day and evening.
   Check: warm and consistent, doorways readable, candle glow visible on chapel colors.
2. Tune swatches in `palette.ts` and the guide table together.
3. Decide the four contrast proposals and apply them.
4. Tokens only: no new hex outside `theme.css` and `palette.ts`.

**Verify:** `contrast.test.ts` passes with the agreed `PROPOSED_FIXES`; draw calls and triangles unchanged
(color-only change); `typecheck`, `lint`, `format:check`, `test`, `build` pass.

## 7. Invariants that apply

- Styling uses theme tokens, no hardcoded hex (`code-standards.md`)
- No new material or geometry (budget, invariant #8)

## 8. Definition of done

- [ ] Units 5.23 and 5.24 verified as described
- [ ] Guide has no open style question without an owner
- [ ] All four contrast proposals decided and recorded
- [ ] Docs updated; `docs/project-plan.md` untouched (propose ticking "Final art direction" in the tracker)

## 9. Decisions recorded (2026-12-22) and open questions

Decided by the user (written into `context/art-style-guide.md`):

- Look: keep the default (soft, warm, chibi low-poly, flat color, no outlines).
- Art source: free packs (CC0 preferred) for props, decor and avatar; Blender for the four area buildings.
- Symbols and denomination: stay neutral (plain shapes, no symbols).
- Contrast: apply all three proposals (`--text-muted` `#6F5F4D`, `--bg-hud` alpha 0.70, `--border-focus`
  `#A87413`). Applied 2026-12-22 (`theme.css`, `ui-context.md`, `PROPOSED_FIXES` emptied).

Still open:

- Palette swatches and evening colors: judged in game (unit 5.24 task 1), owner: the user.
- Who models the buildings in Blender: owner open (the user until an artist is named).
- Which exact packs: chosen in Specs 39–41, each with a licence row.

- Who signs off the art direction if an artist is hired? Default: the user.
- Is evening part of the release? Default: only if it fits the budget (Spec 42).
