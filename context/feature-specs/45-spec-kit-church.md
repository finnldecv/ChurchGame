# Feature Spec 45 — Church Building from the Asset Kits (Phase 5 art, part 3 of 3)

|                |                                                                              |
| -------------- | ---------------------------------------------------------------------------- |
| **Phase**      | 5 — Art, polish & mobile (`docs/project-plan.md` §5)                         |
| **Units**      | 5.42 Nave and altar, 5.43 Chapel, 5.44 Facade and final walk                 |
| **Estimate**   | ≈ 3–5 days                                                                   |
| **Status**     | Draft, waiting for the user's approval                                       |
| **Depends on** | Spec 43 (converter), Spec 44 (courtyard model)                               |
| **Blocks**     | Spec 42                                                                      |

## 1. Goal

Give the nave, the chapel and the church front real walls, windows and floors from the CC0 town
kit: a warm, neutral village chapel on the existing floor plan.

**Done when:** the whole church draws from models in all four areas, every doorway and interactable
works, and the budgets hold.

## 2. Decision this spec changes

`context/art-style-guide.md` §8 says the four area buildings are **modelled in Blender**, and §12
says the nave and chapel carry a baked lightmap. This spec instead **assembles them from kit pieces
with a script, with no lightmap**. Approving the spec approves both changes; the first task records
them in the guide. The result is simpler and more "village" than a Blender church, and the interior
is lit only by the realtime lights. A later Blender model can replace any area file without code
changes.

## 3. References

- Spec 43 §5 (converter), Spec 44 §4 (area composition)
- `context/art-style-guide.md` §2, §5, §9, §12; `context/ui-context.md` (readability over the scene)
- `game/scenes/areas/{Nave,Chapel,Courtyard}.tsx`, `doorways.ts`, `sceneConstants.ts`,
  `game/effects/` (light shafts, candle glow), `shared/src/{world,decor}.ts`

## 4. Scope

### In scope

- `area-nave`, `area-chapel`, the church facade part of `area-courtyard`, `decor-altar`

### Out of scope

- Roofs and ceilings (the church has none; the camera looks in from above), lightmaps
- Crosses, statues, figures, inscriptions, stained-glass imagery, altar furnishings (guide §9)
- Bell tower, lectern, screen (later phases); new furniture; layout or collider changes

## 5. Technical decisions

| Decision   | Choice                                                                                                                              | Why                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Walls      | Town `wall`, `wall-window-glass`, `wall-window-round` on the existing wall lines, 4 m high, total thickness ≤ 0.45 m                | Matches `WALL_HEIGHT` and the fit limit              |
| Rhythm     | A window in every second bay of the long walls; plain panels elsewhere; `pillar-stone` at corners                                   | Reads as a church without any symbol                 |
| Glass      | Flat opaque `glassBlue` in the one material                                                                                         | One material, no transparency sorting                |
| Doorways   | The 3 m openings stay fully open; an arch or lintel only above 2.6 m                                                                | Player is 1.4 m; nothing blocks the door             |
| Ownership  | Shared walls stay with the area that draws them today (courtyard: nave front; nave: chapel wall)                                    | No double walls or gaps                              |
| Floors     | Nave `floorNave`, chapel `floorChapel`; the nave aisle may carry a flat `roseDust` runner, part of the floor detail (≤ 1 cm)        | Keeps the tints players know                         |
| Excluded   | `wall-detail-cross` and `wall-wood-detail-cross`                                                                                    | They can read as crosses                             |
| Lighting   | No lightmap entry in the manifest; walls cast and receive realtime shadows on _Balanced_ and _Beautiful_. Sun or fill tuning only if the walk shows a dark interior | No Blender                        |
| Altar      | `decor-altar`: a plain `stoneAltar` table built from a furniture `table`, 2.8 × 1.2 × 0.95 m, nothing on it                         | Guide §9                                             |

## 6. Files changed

```
context/art-style-guide.md               # §8 buildings from kits, §12 lightmap optional, licence rows
tools/asset-pipeline/kits/recipes/**     # nave, chapel, courtyard facade, altar
assets-src/kits/**, assets-src/export/{area,decor}/*.glb
apps/client/public/assets/**             # written by the pipeline
apps/client/src/game/…                   # only fixes the real files require
context/architecture.md, context/progress-tracker.md
```

## 7. Implementation units

### Unit 5.42 — Nave and altar

**Tasks:** record the guide change; nave and altar recipes; pipeline run.

**Verify:** floor and wall fit; walk the aisle and every pew row; sit; the camera near a wall does
not see through it; name tags and chat bubbles stay readable against the walls.

### Unit 5.43 — Chapel

**Verify:** 12 candles lit in two tabs, glow readable against the new walls (guide §7); the
nave–chapel doorway is clear; light shafts and dust still sit at believable places.

### Unit 5.44 — Facade and final walk

**Verify:** walk all doorways both ways on all three presets, day and evening; record draw calls,
triangles (church visible ≤ 60k) and initial download; a missing or broken area file still shows
the grey-box.

## 8. Invariants that apply

- Shared layout is the source of truth; colliders unchanged
- Religious content is never invented; nothing from guide §9
- Budgets: ≤ 80 draw calls and ≤ 100k triangles on _Super light_; area ≤ 1.5 MB
- Licence row per shipped asset

## 9. Definition of done

- [ ] Units 5.42–5.44 verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check`, `assets:fit` pass
- [ ] The user has walked the church and accepted the look
- [ ] Docs updated; tick for the plan item proposed in the tracker (the plan is not edited)

## 10. Open questions (defaults used)

- Stone walls or the timber (`wall-wood-*`) variants? Default: stone, recoloured `stoneWarmWhite`.
- A gable above the church front? Default: a low one, visual only, judged in game.
