# Feature Spec 30 — Church and Props Models (Phase 5, part 2 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.3 Model contract, loader and fallback, 5.4 Area models, 5.5 Props, decor and baked lighting |
| **Estimate** | ≈ 1 week of code and integration. The modelling time depends on who makes the art. |
| **Status** | Not started |
| **Depends on** | Spec 29 — Art direction (the guide), Spec 33 — Asset pipeline (to ship anything) |
| **Blocks** | Spec 36 — Lighting and particles, Spec 37 — Performance pass |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. **Spec 30 — Church and props models** (this spec): units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

## 1. Goal

The grey-box church is replaced, area by area, with real models from the plan's checklist item
"Model the church and props in Blender. Use baked lighting/lightmaps for the interior." This spec
does **not** model anything: the models come from the user or an artist (Spec 29 says in what
form). This spec builds everything on the code side: how a model is described, loaded, streamed,
shown instead of the grey-box, kept consistent with the shared layout and colliders, and lit with
baked lightmaps. It works with test fixtures before the first real model exists.

**Done when:** with the pipeline output for an area present, that area shows the model instead of
the grey-box, in the same place, with the same colliders, and the courtyard loads first while the
other areas stream in after it. With a model missing or broken, the grey-box shows instead and
the game plays. Pews, benches, the candle stand, boards and the prayer wall are drawn from models
without breaking sit, candles, the prayer wall or the verse board. Interior areas use baked
lightmaps. Draw calls, triangles and download stay inside the plan's §6.

## 2. References

- `context/art-style-guide.md` (Spec 29): classes, limits, axes, naming, the Not-invented list
- `context/architecture.md` — Interactables (layout in `shared`, `Furniture.tsx`), Static assets,
  Invariant 8
- `context/code-standards.md` — React & R3F (drei `useGLTF` and preload, `<Instances>`, dispose),
  3D Assets (`*_collider`, atlases), Data and Storage (binary assets in `public/assets/`)
- `context/ai-workflow-rules.md` — **Protected: `apps/client/public/assets/**` (generated),
  `assets-src/**` (not hand-edited).** Grey-box first. Religious content is never invented.
- `docs/project-plan.md` §2.2 (spaces), §6 (budget: initial ≤ 15 MB, courtyard first, other areas
  streamed), §7, §10
- Spec 05 (areas, walls, colliders), Spec 22 (furniture, instanced mesh), Spec 25 (candle meshes),
  Spec 33 (manifest, decoders)

## 3. Scope

### In scope

- A model contract: file names, node names, pivots, which areas and props exist, extra UV set for
  lightmaps
- `game/assets/`: manifest reader, loaders (Draco and KTX2 from self-hosted decoders), a
  suspense-friendly area loader with the grey-box as fallback
- Area models for the courtyard, nave, chapel and garden, and prop models for pews, benches, the
  candle stand, the welcome board and the prayer wall
- Decor from the plan's text (fountain, trees, lanterns) with colliders where a player could walk
  into them
- Baked lightmaps applied to interior static meshes
- Streaming order and a check that models match the shared layout

### Out of scope

- Modelling, texturing and baking themselves (the artist's work)
- Changing any layout number, seat, slot or reach in `shared` (a model must fit it). A needed
  change is a separate decision in the tracker
- The avatar (Spec 31), particles and time of day (Spec 36)
- A notice board, a lectern or screen for services (Phase 7) and a bell tower (post-launch)
- Server changes. The server does no collision and knows no models

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Source of truth | `shared/world.ts` and `shared/furniture.ts` stay the layout. Models are **visual only** and must fit the footprints. Rapier colliders keep being built from the shared data, not from model meshes. | One layout for client, server and tests (invariant 4). A collider mesh named `*_collider` is accepted from the model only if the user asks for it. |
| Files | One GLB per area (`area-courtyard.glb`, `area-nave.glb`, `area-chapel.glb`, `area-garden.glb`) with its origin at the area center and the floor at y = 0. One GLB per prop type (`prop-pew.glb`, `prop-bench.glb`, `prop-candle-stand.glb`, `prop-welcome-board.glb`, `prop-prayer-wall.glb`) and per decor type. | Areas stream separately. Props are instanced. |
| Manifest | Spec 33 writes `public/assets/manifest.json` (logical name → hashed URL, bytes, triangles, class, lightmap). `game/assets/assetManifest.ts` reads it with zod, **never throws**, and a missing entry means "use the fallback". | Hashed file names cache forever, the manifest is the only entry point. |
| Loaders | `game/assets/loaders.ts` configures drei `useGLTF` with a **self-hosted** Draco decoder path and a `KTX2Loader` (self-hosted transcoder, `detectSupport` with the renderer). The CDN default of the drei and three helpers is **not** used (privacy, offline, reliability). Verify the installed drei API before writing. | Plan §6, invariant 9 spirit: no third-party request at load. |
| Fallback | `AreaModel` renders the model inside its own Suspense and error boundary, with the existing grey-box component as fallback. A model that is loading, missing or fails to decode shows the grey-box and one `console.warn` with the asset name. | The game never breaks on an asset. It also keeps grey-box-first working. |
| Streaming | The courtyard model is part of the initial load. The nave, chapel and garden models start loading after the courtyard is ready and the join is done, one at a time, nearest to the spawn first (nave, garden, chapel). `useGLTF.preload` is called from a small scheduler, not at import. | Plan §6: courtyard first, other areas streamed. |
| Progress | The loading screen's bar counts the courtyard group only. Later areas never block the join. | Fast first load (pillar 3) |
| Props | Each prop type is loaded once and drawn with drei `<Instances>` (or a raw `instancedMesh`, as in Spec 13 and 22) using the positions from `INTERACTABLES` and `SEATS`. Pews (16), benches (7). | Plan §6 instancing, one load per type |
| Draw calls | Props share one 1024² atlas and so one material. The measured cost is recorded; if a prop type costs more than 1 call plus its shadow call, merge static geometry per area (decision in Spec 37). | Budget ≤ 80 Super light |
| Baked lighting | Interior static meshes (nave, chapel) have a second UV set (`uv1`). Spec 33 ships a lightmap texture per area (KTX2). The loader applies it as `material.lightMap` with `lightMap.channel = 1` and the intensity from the manifest. Avatars, candles and moving things stay dynamically lit. Verify the three.js version supports `texture.channel`. | Plan: baked lighting for the interior. Cheap on Super light. |
| Shadows with lightmaps | A mesh with a lightmap does not `receiveShadow` from the sun, so a baked shadow is not darkened twice. Props and the player still cast and receive on Balanced and Beautiful. Tuned by eye. | Avoid double shadowing |
| Decor | Fountain, trees, lanterns, planters and flower beds, as the plan names them. Their positions and footprints live in a new `shared/src/decor.ts`, tested against the furniture clearance rules of Spec 22 (≥ 1 m from doorways, nothing inside an aisle). Colliders are cuboids or cylinders from that data. | Same rule as furniture |
| Altar | A plain altar table in the nave (plan §2.2 "altar"), shape and place from the guide, with a collider. No symbols (Spec 29). | Not invented |
| Fit check | A test script reads each shipped GLB's bounding box and compares it to the layout (an area within 5 cm of `WORLD_AREAS`, a prop within 10 cm of its `halfWidth`/`halfDepth`). It runs as part of the Spec 33 budget check. | A mismatched model fails loudly, not silently |
| Disposal | Models are cached by `useGLTF`. Textures made by hand (lightmap assignment) are not cloned. Anything created manually is disposed on unmount. | Code standards |
| Accessibility | Nothing depends on a model's look. Interactables keep their prompts (Spec 22). | Pillar: simple |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ decor.ts                       # new: decor layout + clearance tests
apps/client/src/game/assets/      # new
├─ assetManifest.ts               # zod reader, never throws (+ tests)
├─ loaders.ts                     # Draco/KTX2 setup, self-hosted
├─ AreaModel.tsx                  # suspense + error boundary + grey-box fallback
├─ assetScheduler.ts              # courtyard first, then others (+ tests)
├─ applyLightmap.ts               # lightMap + channel from the manifest (+ tests)
apps/client/src/game/scenes/
├─ Church.tsx, areas/*.tsx        # render AreaModel with the grey-box as fallback
├─ Decor.tsx                      # instanced decor + colliders
apps/client/src/game/interactables/
└─ Furniture.tsx                  # instanced prop models, grey-box boxes as fallback
tools/asset-pipeline/             # fit check added (Spec 33 owns the folder)
```

## 6. Implementation units

---

### Unit 5.3 — Model contract, loader and fallback

**Boundary:** `apps/client/src/game/assets/`

**Tasks**

1. `assetManifest.ts` (+ tests: valid manifest, missing file, garbage JSON, wrong types, an unknown
   key, never throws).
2. `loaders.ts`: self-hosted decoders. Search the built output for `gstatic` and CDN URLs: none.
3. `AreaModel.tsx` with Suspense, an error boundary and the fallback (+ a test with a throwing
   child).
4. `assetScheduler.ts`: order and one-at-a-time (+ tests with a fake loader).
5. A tiny fixture area GLB made in a test with `@gltf-transform/core` (not hand-edited, not in
   `public/assets/`) to exercise the loader.

**Verify**

- With no manifest: the grey-box shows, one warning, no crash. With a corrupt GLB: same.
- Network panel: no request leaves the origin while loading.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 5.4 — Area models

**Boundary:** `apps/client/src/game/scenes/`

**Tasks**

1. Render each area through `AreaModel`. Keep the grey-box component as the fallback and the
   colliders exactly as Spec 05 built them.
2. The fit check for areas (bounding box against `WORLD_AREAS`).
3. Doorways stay clear: the model's openings match `doorways.ts` (a test over the GLB's collider-free
   gap is not possible, so a screenshot review at each doorway is part of Verify).
4. Streaming order and the loading screen scope (courtyard only).

**Verify**

- Each area, one at a time: remove its manifest entry (grey-box) and restore it (model): same
  position, same walls, the player stops at the same places.
- Walk all doorways: no clipping, nothing blocks a doorway, nothing floats.
- Throttle the network (DevTools, and check the throttle really applied): the courtyard appears,
  the join works, the nave appears later without a hitch in movement.
- Triangles and draw calls on all three presets at the courtyard, the nave and the chapel.

---

### Unit 5.5 — Props, decor and baked lighting

**Boundary:** `shared/src/decor.ts`, `apps/client/src/game/{interactables,scenes,assets}/`

**Tasks**

1. Prop models through instancing (`Furniture.tsx`), positions from `INTERACTABLES`/`SEATS`. The
   seat height and the pew's drawn height agree (`SEAT_SURFACE_HEIGHT`, Spec 23); a model that does
   not match fails the fit check.
2. `decor.ts` + `Decor.tsx` + colliders (+ shared tests for clearance).
3. `applyLightmap.ts` and use it in the nave and the chapel (+ tests: channel, intensity, a mesh
   without `uv1` is skipped with a warning).
4. Check the candle meshes (Spec 25), the glow and the sit and prayer-wall prompts against the new
   props: still reachable, still visible, no z-fighting.

**Verify**

- Sit in a pew with another player: the avatar sits on the seat surface, not through it.
- Light a candle: the flame sits on the holder in the model.
- Super light: no shadows, the interior still looks lit (lightmap). Balanced and Beautiful: no
  doubled shadows.
- Draw calls and triangles recorded per preset at the busiest spot (nave with the props, chapel
  with 12 candles).
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` pass.

## 7. Invariants that apply

- **#4 Shared definitions:** layout and decor in `shared`; no layout numbers copied into a model
  loader.
- **#5 Networking boundary:** loading models is not networking in the game sense, but it fetches
  files: only the asset loaders do it, from the same origin, never from `ui/`.
- **#8 Budget:** Draco and KTX2 only, within the class limits. Recorded numbers.
- **#9 Secrets:** nothing new.

Code standards to watch: `useGLTF` plus preload, instancing for repeated props, dispose manual
textures, no allocation in `useFrame`, named exports, binary assets only under `public/assets/`.

## 8. Definition of done

- [ ] Units 5.3, 5.4 and 5.5 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/architecture.md` updated (asset loading, fallback, streaming, decor, lightmaps)
- [ ] `context/progress-tracker.md` updated (final counts, measured calls and triangles)
- [ ] No file in `public/assets/**` or `assets-src/**` was edited by hand

## 9. Open questions (defaults used)

- Which decor exists (fountain, trees, lanterns, planters)? Default: those the plan names. No
  notice board before Phase 7.
- The altar's form and what stands on it. Default: a plain stone table, nothing on it.
- Keep the grey-box as a permanent fallback, or delete it once every model ships? Default: keep
  it (the game must not break on a failed download).
- Who bakes the lightmaps and with what resolution? Default: one 1024² map per interior area.
- Are model-provided `*_collider` meshes wanted? Default: no, colliders come from `shared`.
