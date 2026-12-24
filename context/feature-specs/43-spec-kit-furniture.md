# Feature Spec 43 — Furniture from the Asset Kits (Phase 5 art, part 1 of 3)

|                |                                                                                             |
| -------------- | ------------------------------------------------------------------------------------------- |
| **Phase**      | 5 — Art, polish & mobile (`docs/project-plan.md` §5), item "Model the church and props"     |
| **Units**      | 5.36 Kit converter, 5.37 Pew and bench, 5.38 Candle stand and the two boards                |
| **Estimate**   | ≈ 3–4 days                                                                                  |
| **Status**     | Draft, waiting for the user's approval                                                      |
| **Depends on** | Spec 30 (model loader, fit check), Spec 33 (pipeline), Spec 38 (style and palette)          |
| **Blocks**     | Specs 44 and 45 (both use the converter), Spec 42                                           |

Art from kits is split into three specs: **43 (this)** furniture, 44 park (courtyard and garden),
45 church building. Together they replace the art unit of Spec 39 (5.25); Spec 39's export and
in-game checks (5.26, 5.27) still apply and are repeated here.

## 1. Goal

Replace the grey-box pews, benches, candle stand, welcome board and prayer wall with models built
from the user's CC0 Kenney kits, without changing the layout, the colliders or any behavior.

**Why:** the user added the kits to replace the placeholder shapes.

**Done when:** the five prop types draw from models, a seated avatar sits on the seat, lit candles
stand on the stand, both boards still open, and `assets:check` passes.

## 2. References

- `context/art-style-guide.md` §2 palette, §3–§6 materials, scale, budgets, names, §8 licences, §9, §12
- `tools/asset-pipeline/README.md`, `apps/client/src/game/assets/fitCheck.ts`
- `packages/shared/src/furniture.ts`, `game/interactables/furnitureParts.ts`, `candleLayout.ts`
- Source packs (outside the repo): `D:\Code\art-packs\furnitures\kenney_furniture-kit`,
  `…\town\kenney_fantasy-town-kit_2.0`, `…\park\kenney_nature-kit` (all CC0 per their `License.txt`)

## 3. Scope

### In scope

- A converter script that turns kit pieces into game-ready source files
- `prop-pew`, `prop-bench`, `prop-candle-stand`, `prop-welcome-board`, `prop-prayer-wall`
- Licence rows; the pipeline run and its committed output

### Out of scope

- Decor and areas (44, 45), new furniture types (chairs, rugs, bookcases), avatar (40, 41)
- Any change to `shared` layout numbers, colliders, messages or the server

## 4. Approaches

| Approach                                                 | Trade-off                                                                                          | Verdict    |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------- |
| A. Script assembles kit pieces into one model per asset  | Repeatable, tunable by editing numbers, no Blender; shapes are limited to what the kits offer       | **Picked** |
| B. Assemble and bake by hand in Blender                  | Best look and lightmaps; needs Blender and manual work for every change                            | Rejected   |
| C. Load kit files in the game and compose them in React  | No build step; several materials per model, many draw calls, breaks the Spec 30 one-file contract  | Rejected   |

## 5. Technical decisions

| Decision   | Choice                                                                                                                                                                  | Why                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Converter  | `tools/asset-pipeline/kits/`, run as `npm run assets:kits`, using the already pinned `@gltf-transform` and `sharp`                                                        | No new dependency                                                            |
| Recipes    | One data file per asset: source pieces, position, rotation, scale, color map                                                                                              | Tuning is a number change                                                    |
| Sources    | Only the used `.glb` files (and the town kit's colormap) plus each `License.txt` are copied into `assets-src/kits/<pack>/`                                                | A fresh clone can rebuild; the script never reads outside the repo           |
| Output     | `assets-src/export/prop/*.glb`, written only by the converter                                                                                                             | `assets-src/**` stays free of hand edits                                     |
| Color      | Each source color (material factor, or colormap sampled at the UV for town pieces) is mapped to a `PALETTE` swatch and written as linear vertex color. No textures        | One material per file; no `toktx` needed                                     |
| Material   | One lit material, roughness ≥ 0.7, metalness 0. The kits' `KHR_materials_unlit` is removed                                                                               | Unlit models ignore day, evening and shadows                                 |
| Merging    | All pieces of an asset become one mesh                                                                                                                                    | One instanced draw call per prop type                                        |
| Scale      | Kit pieces are about half size and often pivot at a corner: the recipe scales and recenters them to the footprint, pivot at the floor center, front to +Z                 | `fitCheck` allows 10 cm                                                      |
| Determinism | Same inputs give the same bytes                                                                                                                                          | Reviewable diffs                                                             |

### Recipes (starting values, tuned by eye)

| Asset                | Size (w × d, m) | Built from                                                                                  |
| -------------------- | --------------- | ------------------------------------------------------------------------------------------- |
| `prop-pew`           | 3.3 × 0.6       | 3 furniture `bench` pieces side by side, `woodWarm` / `woodDark`                            |
| `prop-bench`         | 1.1 × 0.5       | 1 furniture `bench`                                                                         |
| `prop-candle-stand`  | 3.0 × 0.8       | furniture `table` pieces in a row, `stoneAltar`; 12 `goldPale` holders at `candleSlotLocal` |
| `prop-welcome-board` | 2.0 × 0.2       | town `pillar-wood` posts and `planks` panel, front `glassBluePale`                          |
| `prop-prayer-wall`   | 5.0 × 0.4       | town `pillar-stone` posts and `planks` panels, front `roseDust`                             |

Pew and bench contain an empty `seat_surface` node at 0.45 m, and their seat geometry is at that
height. Holder tops match the height `candleLayout.ts` already uses. No board carries text,
symbols or imagery (guide §9).

## 6. Files changed

```
tools/asset-pipeline/kits/          # new: convert.ts, recipes, color mapping, tests
assets-src/kits/**                  # new: copied CC0 pieces and licences
assets-src/export/prop/*.glb        # written by the converter
apps/client/public/assets/**        # written by the pipeline
package.json                        # script assets:kits
tools/asset-pipeline/README.md, context/architecture.md, context/art-style-guide.md (§8), progress-tracker.md
```

## 7. Implementation units

### Unit 5.36 — Kit converter

**Tasks:** read pieces, apply a recipe (transform, color map, merge, pivot), write one `.glb`.
Tests with small fixtures made in memory: color mapping (material and colormap), one mesh and one
material out, no unlit extension, `seat_surface` kept, same bytes twice, an unknown color or a
missing piece fails with its name, paths outside `assets-src/` are refused.

**Verify:** `npm test`, `typecheck`, `lint`.

### Unit 5.37 — Pew and bench

**Tasks:** recipes, `assets:kits`, `assets:build`, `assets:check`, `assets:fit`; licence rows.

**Verify:** sit in a pew and on a garden bench with two browser tabs: both see the avatar on the
seat, not through it. Player stops where it did before. All three graphics presets.

### Unit 5.38 — Candle stand and boards

**Verify:** light candles in two tabs (flames on the holders, glow readable); the prayer wall and
welcome board prompts appear and open; removing a manifest entry brings back the grey-box.

## 8. Invariants that apply

- Shared layout is the source of truth; models fit it
- Shipped files only from the pipeline; every shipped asset has a licence row
- Budgets (guide §5, plan §6). The guide's "≤ 10k triangles for all props visible" is at risk with
  16 pews (about 8k for pews alone): record the real total, and if it is over, ask the user before
  changing the limit or simplifying the models

## 9. Definition of done

- [ ] Units 5.36–5.38 verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check`, `assets:fit` pass
- [ ] No frame-rate drop on _Super light_; draw calls and triangles recorded per preset
- [ ] Docs updated

## 10. Open questions (defaults used)

- Do the boards look right built from planks and posts? Default: yes; judged in game.
- Commit the copied kit pieces? Default: yes (CC0, a few hundred KB).
