# Feature Spec 46 — Taller Church (Phase 5 art)

|                |                                                              |
| -------------- | ------------------------------------------------------------ |
| **Phase**      | 5 — Art, polish & mobile (`docs/project-plan.md` §5)         |
| **Units**      | 5.45 Heights and grey-box, 5.46 Kit models and walk          |
| **Estimate**   | ≈ 1–2 days                                                   |
| **Status**     | Approved 2026-12-24                                              |
| **Depends on** | Spec 45 (church from the kits)                               |
| **Blocks**     | Spec 47 (roof), Spec 42                                      |

## 1. Goal

Make the nave, the chapel and the church front **8 m** tall (today 4 m), so the building reads as a
church next to the 1.4 m player. The floor plan does not change.

**Done when:** all church walls are 8 m in the models, the grey-box and the colliders, every doorway
works, and the budgets hold.

## 2. Non-goals

- The roof (Spec 47)
- A wider or longer floor plan, a bell tower, galleries, an upper floor
- New religious imagery of any kind (guide §9)

## 3. Approaches

| Approach                        | Trade-off                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------- |
| **Two 4 m tiers (chosen)**      | Kit pieces keep their proportions; the lower tier is as today. More triangles |
| Stretch each piece to 8 m       | Least work, but the round windows and wood posts look pulled                 |
| Lower tier plus a plain upper   | Fewest added triangles, but the upper half looks blank                       |

The 8 m height is the user's choice (2026-12-24). The two-tier method is the assistant's proposal.

## 4. Technical decisions

| Decision           | Choice                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------- |
| Constant           | New `CHURCH_WALL_HEIGHT = 8` in `sceneConstants.ts`; `WALL_HEIGHT` stays 4 for everything else          |
| Which walls        | Nave, chapel, and the church front between `nave.minX` and `nave.maxX`                                  |
| Courtyard wings    | The front wall outside the nave (x ±10 to ±15) stays 4 m, so it does not read as part of the building   |
| Lower tier         | Unchanged: same panels, same windows, arches from 2.6 m                                                 |
| Upper tier         | The same bay rhythm again from 4 m to 8 m, so windows line up above each other                          |
| Above doorways     | Plain upper panels close the gap over each 3 m opening; the opening below stays fully clear             |
| Plain walls        | Where the lower tier has no windows (behind the candle stand, nave–chapel wall), the upper has none too |
| Pillars            | 8.2 m                                                                                                   |
| Front gable        | Moves to the top of the 8 m wall; Spec 47 replaces it                                                   |
| Light shafts, dust | Unchanged (they start at the lower windows)                                                             |

## 5. Camera

The camera already pulls in front of walls. Its highest point is about 10.5 m (70°, 10 m zoom), so
today it looks over the walls from almost anywhere. With 8 m walls, a player within about 2.5 m of a
wall gets a closer view even at the steepest angle. This is accepted; no camera setting changes.

## 6. Files changed

```
apps/client/src/game/scenes/sceneConstants.ts   # CHURCH_WALL_HEIGHT
apps/client/src/game/scenes/churchWalls.ts      # tiers, panels over doors
apps/client/src/game/scenes/areas/{Nave,Chapel,Courtyard}.tsx  # collider and grey-box heights
apps/client/src/game/scenes/outdoorWalls.ts     # split the front line: church part and wings
tools/asset-pipeline/kits/recipes/church.ts     # upper tier, pillars, gable
tools/asset-pipeline/kits/church.test.ts
assets-src/export/**, apps/client/public/assets/**   # written by the pipeline
context/art-style-guide.md, context/architecture.md, context/progress-tracker.md
```

No shared, server, message or layout change.

## 7. Implementation units

### Unit 5.45 — Heights and grey-box

**Tasks:** add the constant; split the front line; colliders and grey-box at the new heights; tests.

**Verify:** with the area models blocked, the grey-box is 8 m, the wings are 4 m, and all doorways
are passable both ways.

### Unit 5.46 — Kit models and walk

**Tasks:** upper tier in the recipes; pipeline run; update `church.test.ts`.

**Verify:** walk every doorway and pew row on all three presets, day and evening. Check that the
taller walls do not make the nave floor too dark with shadows, and that the camera near a wall never
sees through it. Record draw calls, triangles and area file sizes.

## 8. Invariants that apply

- Shared layout is the source of truth for positions; colliders and models read the same wall data
- Budgets: whole visible church ≤ 60k triangles; ≤ 80 draw calls and ≤ 100k triangles on
  _Super light_; area ≤ 1.5 MB

## 9. Definition of done

- [ ] Units 5.45–5.46 verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check`, `assets:fit` pass
- [ ] The user has walked the church and accepted the height
- [ ] Docs updated (this replaces the 4 m wall height in Spec 45 §5)

## 10. Open questions (defaults used)

- Upper windows: same round arched windows, or smaller ones? Default: the same.
- If the evening or shadowed interior gets too dark, is light tuning allowed? Default: yes, in
  `lightingMoods.ts` only.
