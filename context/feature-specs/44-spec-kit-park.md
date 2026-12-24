# Feature Spec 44 — Park from the Asset Kits: Courtyard and Garden (Phase 5 art, part 2 of 3)

|                |                                                                              |
| -------------- | ---------------------------------------------------------------------------- |
| **Phase**      | 5 — Art, polish & mobile (`docs/project-plan.md` §5)                         |
| **Units**      | 5.39 Decor, 5.40 Garden area, 5.41 Courtyard area                            |
| **Estimate**   | ≈ 3–4 days                                                                   |
| **Status**     | Draft, waiting for the user's approval                                       |
| **Depends on** | Spec 43 (converter, color and material rules), Spec 30 (loader, fit check)   |
| **Blocks**     | Spec 45 (the courtyard model gets the church facade there), Spec 42          |

## 1. Goal

Turn the two outdoor areas from grey-box into a park: ground, low boundaries, fountain, trees,
lanterns, planters and flower beds from the CC0 kits, in the same places.

"Park" means the courtyard and the garden.

**Done when:** both areas and the five outdoor decor kinds draw from models, walking is blocked
exactly where it was before, and the budgets hold.

## 2. References

- Spec 43 §5 (converter decisions; they apply here unchanged)
- `context/art-style-guide.md` §2, §5, §9, §12
- `packages/shared/src/world.ts`, `decor.ts`; `game/scenes/areas/`, `doorways.ts`, `sceneConstants.ts`
- Packs: `park\kenney_nature-kit`, `town\kenney_fantasy-town-kit_2.0` under `D:\Code\art-packs`

## 3. Scope

### In scope

- `decor-fountain`, `decor-tree`, `decor-lantern`, `decor-planter`, `decor-flower-bed`
- `area-garden` and `area-courtyard` (floor, paths, low walls, flat ground detail)
- Tuning decor positions in `shared/decor.ts` if walking shows a problem, with its tests

### Out of scope

- The church facade and doorway arch (45), the altar (45), furniture (43)
- New colliders, new walkable objects, roofs, water animation, wind, the big ground plane outside
  the areas

## 4. Technical decisions

| Decision          | Choice                                                                                                                                | Why                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| One decor per kind | All trees use one model, placed by the existing instancing                                                                            | The loader is per kind; one draw call                     |
| Area composition  | The converter builds each area as two meshes: `floor` and the rest. Origin at the area center, floor at y = 0                         | Fit check needs `floor`; two draw calls per area          |
| Boundaries        | Town `hedge-large` along the garden's and courtyard's low walls, 1.2 m high and no thicker than 0.45 m, on the existing wall lines    | The collider stays where the eye expects a wall           |
| Doorways          | 3 m gaps stay fully open                                                                                                              | Same doorways as `doorways.ts`                            |
| Ground detail     | Anything inside the walkable area with no collider is flat (≤ 5 cm): paths, grass patches. Taller plants only against walls or in beds | Nothing to walk through                                   |
| Shared edges      | The courtyard draws the courtyard–garden boundary; the garden closes only the strips beside it, as today                              | No double geometry                                        |
| Randomness        | Any scatter uses fixed positions in the recipe                                                                                        | Same bytes every run                                      |
| Loading           | `area-courtyard` is in the initial download; the garden streams                                                                       | Spec 30                                                   |

### Recipes (starting values, tuned by eye)

| Asset              | Footprint / height (m) | Built from                                                |
| ------------------ | ---------------------- | --------------------------------------------------------- |
| `decor-fountain`   | radius 1.4 / ≤ 0.9     | town `fountain-round-detail`                              |
| `decor-tree`       | trunk 0.35 / ≈ 3.2     | nature `tree_default` (or `tree_oak`)                     |
| `decor-lantern`    | post 0.15 / ≈ 2.2      | town `lantern`                                            |
| `decor-planter`    | 1.0 × 0.8 / ≈ 0.6      | nature `pot_large` scaled to the box, `plant_bush`        |
| `decor-flower-bed` | 4.0 × 1.6 / ≈ 0.35     | town `planks` border, nature `flower_*` and `grass`       |
| `area-courtyard`   | 30 × 30                | floor `stonePath`, nature `path_stone*`, hedges           |
| `area-garden`      | 40 × 30                | floor `grassLight`, nature `path_stone*`, `grass`, hedges |

Lantern glass may be emissive (guide §3); no other decor is. Not used: nature `statue_*`, `tent_*`,
`campfire_*`, `cactus_*`, and anything that reads as a symbol.

## 5. Files changed

```
tools/asset-pipeline/kits/recipes/**     # decor and the two outdoor areas
assets-src/kits/**, assets-src/export/{area,decor}/*.glb
apps/client/public/assets/**             # written by the pipeline
packages/shared/src/decor.ts             # only if a position needs tuning
context/art-style-guide.md (§8 rows), context/progress-tracker.md
```

## 6. Implementation units

### Unit 5.39 — Decor

**Verify:** `assets:check`, `assets:fit` (planter and flower bed match their footprints); walk
around every item: the player stops at the same distance as with the grey-box; all presets.

### Unit 5.40 — Garden area

**Verify:** floor fits within 5 cm; all six garden benches are reachable and seatable; no flicker
between floor, paths and ground plane; the camera does not pass through the hedges.

### Unit 5.41 — Courtyard area

**Verify:** spawn, the three doorway directions, the prayer wall and welcome board prompts, and
click-to-move on paths all work. With a throttled network (confirm the throttle applies) the
courtyard appears before the join and the garden fills in later.

## 7. Invariants that apply

- Shared layout is the source of truth; colliders never come from a model
- Budgets: area ≤ 60k triangles and ≤ 1.5 MB, decor ≤ 10k and ≤ 300 KB, draw calls ≤ 80 on _Super light_
- Only palette colors (guide §2); a new color needs a row first
- Licence row per shipped asset

## 8. Definition of done

- [ ] Units 5.39–5.41 verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check`, `assets:fit` pass
- [ ] Draw calls, triangles and initial download recorded per preset
- [ ] Docs updated; no hand-edited generated file

## 9. Open questions (defaults used)

- One tree shape for all eight trees? Default: yes. Variety would need a second decor kind in `shared`.
- Hedges or the town `fence` for boundaries? Default: hedges.
