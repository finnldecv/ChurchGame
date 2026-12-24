# Feature Spec 39 — Real Church and Props Models (Phase 5 leftovers, part 2 of 5)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5), unticked item "Model the church and props in Blender" |
| **Units** | 5.25 Model and bake, 5.26 Export through the pipeline, 5.27 In-game fit and look |
| **Estimate** | ≈ 1–2 weeks of art, ≈ 2–3 days of code and checks |
| **Status** | Not started |
| **Depends on** | Spec 38 (style and palette), Spec 30 (loader, fit check), Spec 33 (pipeline) |
| **Blocks** | Spec 42 |

Phase 5 leftovers: 38 Art direction sign-off, **39 (this)**, 40 Real rigged avatar, 41 Outfit system on the
real avatar, 42 Real-device performance and Phase 5 verification.

## 1. Goal

Replace the grey-box with real models. Spec 30 built the loading code against test fixtures, so nothing has
run on a real Draco/KTX2 file. This spec brings the real courtyard, nave, chapel, garden and prop models
through `gltf-transform`, and proves they fit, look right and stay in budget.

## 2. References

- `context/art-style-guide.md` sections 4 (scale/axes), 5 (class budgets), 6 (naming), 12 (model contract)
- `tools/asset-pipeline/README.md` (install `toktx` first)
- `shared/src/decor.ts`, `game/assets/` (`fitCheck.ts`, `applyLightmap.ts`, `slotMode.ts`)
- Spec 30 "Not checked" list in the tracker

## 3. Scope

### In scope

- Models for four areas and prop types (pew, candle holder, boards, stand, altar, fountain, trees,
  lanterns, planters, flower beds), baked lightmaps for the interior (channel 1)
- Exports into `assets-src/export/<class>/`, `npm run assets:build`, `assets:check`, `assets:fit`
- Licence row for every shipped file
- Tuning decor positions by walking

### Out of scope

- Avatar (40, 41), measurements on phones (42), new props not in Spec 30's list

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Colliders | Unchanged: separate wall colliders from Spec 30; the model is visual only | No server physics, no collider regression |
| Fallback | A bad or missing file still falls back to the grey-box with one warning | Spec 30 behavior |
| Lightmaps | Baked in Blender, channel `uv1`, interior only; no sun shadow on lit meshes | Plan §6 |
| Hand edits | None under `public/assets/**` or `assets-src/**`; the pipeline writes them | `ai-workflow-rules.md` |
| Streaming | Courtyard first (loading screen waits for it), other areas stream | Spec 30 |

## 5. Files changed

```
assets-src/export/**                   # the user's or artist's exports (not hand-edited by Claude)
apps/client/public/assets/**           # written by the pipeline
apps/client/src/game/…                 # only fixes the real files require
shared/src/decor.ts                    # decor positions tuned by walking
context/art-style-guide.md             # licence rows
context/progress-tracker.md
```

## 6. Implementation units

### Unit 5.25 — Model and bake (art)

**Tasks:** model per the guide's units, scale and axes; bake interior lightmaps; name objects per section 6.
**Verify:** each file passes the guide's checklist; per-class triangle and texture limits met in Blender.

### Unit 5.26 — Export through the pipeline

**Tasks**

1. Install `toktx`; export into `assets-src/export/<class>/`.
2. `npm run assets:build`, then `assets:check` and `assets:fit` (area fit, doorway and wall clearance).
3. Commit the generated files and manifest.

**Verify:** 0 violations; the manifest lists every area and prop; a real Draco and KTX2 file loads in the
game with the decoders; one asset with a bad name or oversize fails the check with a clear message.

### Unit 5.27 — In-game fit and look

**Tasks**

1. Walk every area and doorway; sit in a pew model; light candles on the holder model.
2. Tune decor positions and lightmap intensity.
3. Throttled-network streaming: the courtyard appears first, other areas fill in without a pop.

**Verify:** walking is not blocked by decor; candle flames sit on the holder; draw calls and triangles are
recorded per preset (feeds Spec 42); `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check`
pass.

## 7. Invariants that apply

- #8 Budget (draw calls ≤ 150 Balanced, ≤ 80 Super light; triangles ≤ 300k / 100k)
- Instancing for repeated props; dispose what is created; no allocation in `useFrame`
- Every shipped asset has a licence row

## 8. Definition of done

- [ ] Units 5.25–5.27 verified
- [ ] The church draws from real models in all four areas; grey-box is only the fallback
- [ ] All shipped assets have licence rows; no hand-edited generated file
- [ ] Draw calls and triangles per preset recorded for Spec 42
- [ ] Docs updated; proposal to tick the plan item written in the tracker

## 9. Open questions (defaults used)

- Who models (user, artist, asset pack)? Default: the user decides; a pack needs a licence row first.
- Git LFS for shipped assets? Default: plain git until the repo grows.
