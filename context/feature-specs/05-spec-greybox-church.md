# Feature Spec 05 — Grey-box Church & Colliders (Phase 1, part 2 of 5)

| | |
|---|---|
| **Phase** | 1 — Single-player prototype (`docs/project-plan.md` §5) |
| **Units** | 1.3 Grey-box church layout, 1.4 Rapier physics & static colliders |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 04 — Scene foundation & loading |
| **Blocks** | Spec 06 — Character controller & placeholder avatar |

Phase 1 is split into five specs:

1. Spec 04 — Scene foundation & loading: units 1.1–1.2
2. **Spec 05 — Grey-box church & colliders** (this spec): units 1.3–1.4
3. Spec 06 — Character controller & placeholder avatar: units 1.5–1.6
4. Spec 07 — Camera & click-to-move: units 1.7–1.8
5. Spec 08 — Graphics presets & performance: unit 1.9

## 1. Goal

Build the walkable layout of the church grounds from simple shapes, so the
shape of the world is settled before any art exists, and give it physics
colliders so the player can be stopped by walls in the next spec.

Areas (from `docs/project-plan.md` §5 Phase 1 and `project-overview.md`):
**courtyard (spawn), nave, prayer chapel, garden**.

**Done when:** from a free-fly or fixed debug view you can see all four
areas as colored grey-box volumes, a physics debug view shows static
colliders for the floor and every wall, and a dynamic test body dropped in
the scene lands on the floor and stops against walls.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — boundaries, invariants 4 and 8
- `context/code-standards.md` — R3F rules (instancing, no per-frame
  allocation), 3D assets (collision meshes are separate, named `*_collider`),
  File Organization
- `context/ai-workflow-rules.md` — scoping rules (grey-box first)
- `docs/project-plan.md` §2.2 world spaces, §5 Phase 1, §6 performance budget

## 3. Scope

### In scope

- A shared definition of the world layout: area rectangles, spawn point and
  world bounds, in `packages/shared`
- Grey-box meshes for courtyard, nave, chapel and garden, with doorways
  between connected areas
- Rapier physics world with static colliders for floor and walls
- A dev-only physics debug toggle

### Out of scope

- Prayer wall, welcome/notice board, fountain, pews, candle stand, benches
  and any interactable. They are Phase 4. Only leave open floor where the
  plan puts them. Do not model them.
- Fellowship hall and bell tower (post-MVP)
- Final art, textures, models, lightmaps (Phase 5)
- Character controller and player (Spec 06)
- Server-side bounds validation (Phase 2 consumes the shared constants)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Layout data | `WORLD_AREAS`, `SPAWN_POINT` and `WORLD_BOUNDS` live in `packages/shared/src/world.ts` | The server needs bounds and spawn for movement validation in Phase 2 (invariant 4: defined once). |
| Layout source of truth | Axis-aligned rectangles on the XZ plane per area, in meters (1 unit = 1 m, matching Spec 04) | Easy to render, test and validate. No invented geometry beyond rectangles. |
| Area arrangement | Courtyard at the origin (spawn). Nave to its north, chapel on the nave's side, garden to the other side/south. Exact sizes are tunable constants. | The plan names the areas but defines no dimensions. Values are initial and are tuned by walking. |
| Dimensions (initial) | Courtyard ≈ 30×30, nave ≈ 20×40, chapel ≈ 12×12, garden ≈ 40×30, walls 4 m high, doorways 3 m wide | Large enough to feel open, small enough to cross in under ~15 s at walking speed |
| Physics | `@react-three/rapier` (`<Physics>`, `RigidBody type="fixed"`, `CuboidCollider`) | Stack in `architecture.md` |
| Colliders | Separate simplified collider components (cuboids), never trimeshes of the render mesh | Code standards: collider ≠ render mesh. Cheap on mobile. |
| Wall construction | A helper that turns a wall segment list (start, end, with door gaps) into one box mesh + one cuboid collider per solid segment | Walls and their colliders are generated from the same data, so they cannot drift apart |
| Repeated geometry | Walls share one geometry and one material per color. `<Instances>` if wall segments exceed ~20 | Code standards and draw-call budget |
| Debug view | `<Physics debug={showPhysicsDebug}>` driven by a dev-only flag (`import.meta.env.DEV`) and a keyboard toggle | Verification aid that never ships |
| Colors | Per-area grey-box tint constants in `game/scenes/sceneConstants.ts` | Area readability without textures |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ world.ts                       # WORLD_AREAS, SPAWN_POINT, WORLD_BOUNDS, areaAt(x, z)
├─ world.test.ts
└─ index.ts                       # + export * from "./world"
apps/client/
├─ package.json                   # + @react-three/rapier
└─ src/game/
   ├─ physics/
   │  ├─ PhysicsWorld.tsx         # <Physics> wrapper + debug flag
   │  └─ useDevPhysicsDebug.ts    # dev-only toggle (key + store flag)
   └─ scenes/
      ├─ World.tsx                # + renders Church
      ├─ Church.tsx               # composes the four areas
      ├─ areas/
      │  ├─ Courtyard.tsx
      │  ├─ Nave.tsx
      │  ├─ Chapel.tsx
      │  └─ Garden.tsx
      ├─ GreyboxWall.tsx          # wall segment: box mesh + cuboid collider
      ├─ GroundCollider.tsx       # floor/ground fixed collider
      └─ sceneConstants.ts        # + area tints, wall height/thickness
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

---

### Unit 1.3 — Grey-box church layout

**Boundary:** `packages/shared` (layout data), `apps/client/src/game/scenes/`

**Tasks**

1. `packages/shared/src/world.ts`:
   - `WORLD_AREAS`: `as const` object keyed by area id
     (`"courtyard" | "nave" | "chapel" | "garden"`) with
     `{ minX, maxX, minZ, maxZ }` rectangles in meters.
   - `SPAWN_POINT`: `{ x, y, z }` inside the courtyard.
   - `WORLD_BOUNDS`: the outer rectangle containing all areas, plus a
     margin. Used later by the server for out-of-bounds checks.
   - `areaAt(x, z)`: pure function returning the area id containing the
     point, or `null`. Used later by the HUD area name.
   - Export from `index.ts`.
2. `world.test.ts`: spawn is inside the courtyard, areas don't overlap
   except at shared edges, every area is inside `WORLD_BOUNDS`,
   `areaAt` returns the right id for a point in each area and `null` outside.
3. `GreyboxWall.tsx` + a wall-segment builder: given a wall line and a list
   of door gaps, returns the solid segments. Pure function is unit-tested
   (`GreyboxWall` geometry math in a sibling `.test.ts` next to the helper):
   a wall with one 3 m door gap yields two segments whose lengths plus the
   gap equal the original length.
4. Area components (`Courtyard`, `Nave`, `Chapel`, `Garden`): each renders
   - its floor patch (flat box slightly above the ground to avoid
     z-fighting, tinted with that area's color)
   - perimeter walls where the area is enclosed (nave, chapel). Courtyard
     and garden use low boundary walls only where they meet world bounds.
   - doorway gaps: courtyard ↔ nave, nave ↔ chapel, courtyard ↔ garden
   Nave and chapel get simple flat roofs only if they help judge scale.
   Skip them otherwise (visibility from the third-person camera matters).
5. `Church.tsx` composes the four areas using the shared layout constants.
   No area reads another's internals.
6. `World.tsx` renders `<Church />`. Spec 04's shadow settings still apply
   (`castShadow` on walls, `receiveShadow` on floors).
7. Draw-call check: note the draw-call count from `renderer.info.render.calls`
   in `progress-tracker.md`. It must stay far below the 80 (*Super light*)
   draw-call budget (§6 of the plan) with room left for the player, props and
   remote players.

**Verify**

- Temporary debug camera (a drei `<OrbitControls>` used only for this
  unit's check, removed afterwards, or behind the dev flag) shows all four
  areas, readable at a glance by tint.
- Doorways line up between connected areas. Walls have no gaps other than
  doors and no overlap artifacts.
- `npm test` passes, including the shared world tests.
- `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 1.4 — Rapier physics & static colliders

**Boundary:** `apps/client/src/game/physics/`, `game/scenes/`

**Tasks**

1. Add `@react-three/rapier` to `apps/client` (record the pinned version).
2. `PhysicsWorld.tsx`: named export wrapping children in `<Physics>`, inside
   a `<Suspense>` (Rapier loads WASM asynchronously, which the loading
   screen must wait for through `useProgress`/Suspense, not flash past).
   Gravity set once as a constant. `debug` is bound to the dev-only store
   flag.
3. `GroundCollider.tsx`: a fixed cuboid under the ground plane sized to
   `WORLD_BOUNDS`. Players cannot fall off the world, since the bounds are
   enclosed by the outer walls of the areas or an invisible boundary wall
   (add invisible fixed cuboids along `WORLD_BOUNDS`).
4. `GreyboxWall.tsx`: each solid segment is a `RigidBody type="fixed"` with
   a `CuboidCollider` matching the segment. The mesh and collider come from
   the same dimensions.
5. `useDevPhysicsDebug.ts`: when `import.meta.env.DEV`, pressing the
   backquote key (`` ` ``) toggles the Rapier debug renderer. In production
   builds this code path is absent (guarded by the env flag).
6. Temporary verification body: drop a dynamic `RigidBody` sphere above the
   courtyard and one aimed at a wall, confirm they land and stop, then
   remove the temporary code before finishing the unit. No dead code.
7. Put `PhysicsWorld` around `Church` in `GameCanvas`/`World`. Colliders are
   fixed bodies only, so there is no per-frame physics cost for the scene.

**Verify**

- Debug view (`` ` ``) shows a collider for the floor and every wall segment,
  with gaps at the doorways.
- A dropped test sphere rests on the floor and rolls to a stop against a
  wall. It never falls through a doorway threshold or the ground.
- The loading screen stays up until Rapier is initialised (throttle the
  network in DevTools to confirm).
- In a production build (`npm run build` then `npm run preview`) the debug
  toggle does nothing.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#4 Shared constants:** layout, spawn and bounds exist only in
  `packages/shared/src/world.ts`. The client reads them. Nothing duplicates
  the numbers.
- **#5 Networking boundary:** no network calls from `game/`.
- **#8 Budget:** no assets shipped. Grey-box meshes only. Draw calls stay
  inside the budget.

Code standards to watch: colliders are separate from render meshes. Shared
geometries and materials are reused across wall segments.
No allocation in render bodies per frame.

## 8. Definition of done

- [ ] Units 1.3 and 1.4 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No leftover temporary debug code (orbit camera, test spheres)
- [ ] `context/architecture.md` updated if the shared `world.ts` module
      changes the documented layout of `packages/shared`
- [ ] `context/progress-tracker.md` updated: completed units, initial area
      dimensions, draw-call count, pinned Rapier version
