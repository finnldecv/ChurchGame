# Feature Spec 06 — Character Controller & Placeholder Avatar (Phase 1, part 3 of 5)

| | |
|---|---|
| **Phase** | 1 — Single-player prototype (`docs/project-plan.md` §5) |
| **Units** | 1.5 Character controller (ecctrl), 1.6 Placeholder avatar & animation states |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 05 — Grey-box church & colliders |
| **Blocks** | Spec 07 — Camera & click-to-move |

Phase 1 is split into five specs:

1. Spec 04 — Scene foundation & loading: units 1.1–1.2
2. Spec 05 — Grey-box church & colliders: units 1.3–1.4
3. **Spec 06 — Character controller & placeholder avatar** (this spec):
   units 1.5–1.6
4. Spec 07 — Camera & click-to-move: units 1.7–1.8
5. Spec 08 — Graphics presets & performance: unit 1.9

## 1. Goal

A player capsule spawns in the courtyard and walks and runs with the
keyboard, stopped by walls, with a placeholder avatar whose animation state
(idle / walk / run) follows its movement.

**Done when:** you spawn at `SPAWN_POINT`, move with WASD/arrow keys, hold
Shift to run, cannot pass through walls, can walk through every doorway to
all four areas, and the avatar visibly switches between idle, walk and run.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — boundaries (`game/`, `stores/`, `settings/`),
  invariants 4 and 5
- `context/code-standards.md` — R3F rules (no `set` in `useFrame`, refs for
  per-frame data, no allocation in `useFrame`), Zustand, File Organization
- `context/ui-context.md` — tokens if any HUD hint is added
- `context/ai-workflow-rules.md` — scoping and the "before moving on" list
- `docs/project-plan.md` §2.3 (MVP controls), §5 Phase 1, §4.3 (animation
  names), §6 budget

## 3. Scope

### In scope

- `ecctrl` character controller on a Rapier body: walk, run, no jump,
  slopes, stairs
- Keyboard input: WASD and arrow keys, Shift to run
- Spawn at `SPAWN_POINT` and respawn there if the player leaves
  `WORLD_BOUNDS`
- Placeholder capsule avatar with idle/walk/run states, driven by velocity
- An `AnimationName` type in `packages/shared` for the states used so far

### Out of scope

- Camera orbit, zoom and wall collision (Spec 07). This spec uses the
  default ecctrl follow camera as-is, so there is something to see.
- Click-to-move (Spec 07)
- Touch controls and virtual joystick (Phase 5)
- Jumping (the plan says jump-free movement)
- Emotes, sit, pray, kneel, wave, bow animations (Phases 3–4). Do not add
  their names to the shared type until they are implemented. No dead code.
- Rigged models, outfits, name tags (Phases 2, 3, 5)
- Sending movement to the server (Phase 2)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Controller | `ecctrl` (`<Ecctrl>`) with `jump` disabled | Stack in `architecture.md`. It provides slopes, stairs and a ready follow camera. |
| Keyboard map | `KeyboardControls` from drei with an action map defined in `settings/inputBindings.ts` (forward, backward, left, right, run) | `settings/` owns input bindings (`architecture.md`). Rebinding UI is later. |
| Speeds | `WALK_SPEED` and `RUN_SPEED` in `packages/shared/src/movement.ts` (initial ≈ 3 and ≈ 6 m/s, tunable) | The server uses the same numbers in Phase 2 to reject impossible speeds (invariant 4). |
| Capsule size | `PLAYER_HEIGHT` and `PLAYER_RADIUS` in `packages/shared/src/movement.ts` (initial ≈ 1.4 m and 0.3 m, chibi proportions) | Shared with the future avatar and server checks |
| Animation names | `PLAYER_ANIMATIONS = ["idle", "walk", "run"] as const` and `AnimationName` in `packages/shared/src/movement.ts`, extended in later phases | `architecture.md`: animation names are shared. The full list from the plan arrives when each is built. |
| Animation state source | A pure function `deriveAnimation(speed, isRunning)` in `game/player/`, unit-tested | Testable without rendering. Same function can later feed the network message. |
| Placeholder animation | Procedural on the capsule group (vertical bob and slight lean scaled by state). No rig and no `.glb` yet. | Grey-box first. Real animation is Phase 5. |
| Local player state | A `playerStore` (Zustand) holds the current `AnimationName` only, updated on **change** (not every frame). Position stays in refs. | One store per concern. No per-frame `set`. |
| Out-of-bounds recovery | If the player body leaves `WORLD_BOUNDS` or falls below a minimum Y, teleport to `SPAWN_POINT` and zero velocity | Safety net for physics edge cases |
| Slopes and stairs | Grey-box church has none yet. Enable ecctrl's step/slope handling and verify with one temporary ramp and step. | The plan lists slopes and stairs as controller features. They must work before art locks the layout. |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ movement.ts                      # WALK_SPEED, RUN_SPEED, PLAYER_HEIGHT, PLAYER_RADIUS, PLAYER_ANIMATIONS, AnimationName
├─ movement.test.ts
└─ index.ts                         # + export * from "./movement"
apps/client/
├─ package.json                     # + ecctrl
└─ src/
   ├─ settings/inputBindings.ts     # keyboard action map
   ├─ stores/playerStore.ts         # { animation: AnimationName }
   └─ game/player/
      ├─ Player.tsx                 # <Ecctrl> + spawn + respawn + animation output
      ├─ PlayerAvatar.tsx           # placeholder capsule, procedural states
      ├─ deriveAnimation.ts
      ├─ deriveAnimation.test.ts
      └─ useRespawn.ts              # out-of-bounds check
   (and: game/scenes/World.tsx renders <Player />, inside PhysicsWorld)
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

---

### Unit 1.5 — Character controller (ecctrl)

**Boundary:** `packages/shared` (constants), `apps/client/src/game/player/`,
`apps/client/src/settings/`

**Tasks**

1. Add `ecctrl` to `apps/client` (record the pinned version and confirm it
   supports the installed R3F/Rapier versions).
2. `packages/shared/src/movement.ts`: `WALK_SPEED`, `RUN_SPEED`,
   `PLAYER_HEIGHT`, `PLAYER_RADIUS`. Export from `index.ts`.
   `movement.test.ts`: run speed is greater than walk speed, radius is less
   than half the height, and all values are positive.
3. `settings/inputBindings.ts`: the keyboard map
   (forward: W/ArrowUp, backward: S/ArrowDown, left: A/ArrowLeft,
   right: D/ArrowRight, run: Shift). Export the map and an action-name type.
   Wrap the game in drei `<KeyboardControls map={...}>`.
4. `game/player/Player.tsx`: named export `Player`:
   - `<Ecctrl>` configured with the shared capsule size, walk/run speeds,
     jumping disabled and the **fixed** default follow camera enabled for
     now. Spec 07 replaces/configures the camera.
   - Spawn at `SPAWN_POINT` (shared).
   - Holds a ref to the Rapier rigid body, never `setState` per frame.
5. `game/player/useRespawn.ts`: in `useFrame`, read the body's translation
   into a module-level reusable vector (no allocation) and, if it is outside
   `WORLD_BOUNDS` or below the minimum Y, call `setTranslation(SPAWN_POINT)`
   and zero the linear velocity.
6. `World.tsx` renders `<Player />` inside the physics world.
7. Temporary slope/step check: add a ramp and a 0.2 m step in a scratch
   area, confirm the capsule climbs both smoothly, then remove them before
   finishing the unit (no dead code). If ecctrl's stair/slope defaults need
   tuning, record the final values in `progress-tracker.md`.

**Verify**

- Capsule appears at the courtyard spawn. W/A/S/D and the arrow keys move
  it. Holding Shift moves it faster. Releasing returns to walking.
- The player stops against every wall and cannot be pushed through one, even
  when running into a corner.
- You can walk through every doorway: courtyard → nave → chapel and
  courtyard → garden. Doorways are not snagged by the capsule edge.
- Walking off the world bounds, or forcing a fall, respawns at spawn.
- The ramp and step are climbed without jitter.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 1.6 — Placeholder avatar & animation states

**Boundary:** `packages/shared` (animation names), `apps/client/src/game/player/`,
`apps/client/src/stores/`

**Tasks**

1. Add `PLAYER_ANIMATIONS` and `AnimationName` to
   `packages/shared/src/movement.ts` (idle, walk, run only). Add a test that
   the list is non-empty with no duplicates.
2. `game/player/deriveAnimation.ts`: pure
   `deriveAnimation(horizontalSpeed: number, wantsRun: boolean): AnimationName`:
   below a small epsilon → `idle`. Moving and not run → `walk`. Moving and
   run → `run`. The epsilon is a named constant. `deriveAnimation.test.ts`
   covers each branch and the boundary at the epsilon.
3. `stores/playerStore.ts` (Zustand): `animation: AnimationName` and
   `setAnimation`. Components read it with a selector.
4. `Player.tsx`: each frame, read speed from the body's linear velocity
   (reused vector) and the run key state from drei's `useKeyboardControls`
   `getState` subscription (no re-render). Compute `deriveAnimation` and
   call `setAnimation` **only when the value changed** (compare against the
   last value in a ref).
5. `game/player/PlayerAvatar.tsx`: a capsule mesh (shared `PLAYER_RADIUS` /
   `PLAYER_HEIGHT`, one geometry, one material, cast shadows) with a small
   "face direction" marker (e.g. a nose box) so facing is visible.
   Procedural motion in `useFrame` mutating refs only:
   - `idle`: slow, small vertical breathing sway
   - `walk`: faster vertical bob and slight forward lean
   - `run`: faster, larger bob and a stronger lean
   The avatar rotates to face the movement direction (ecctrl handles
   model rotation, so confirm it applies to this mesh).
6. Temporary dev display of the current animation name is allowed only
   behind `import.meta.env.DEV` for verification. Remove it if it is not
   reused by Spec 08's dev overlay.

**Verify**

- Standing still shows the idle sway, walking shows the bob and lean,
  running shows the stronger version. State changes when Shift is pressed
  and released and when stopping.
- The avatar faces the direction of travel.
- The store's `animation` value updates only on state change (check with a
  console counter or React Profiler: no re-renders while walking steadily).
- No object allocations inside `useFrame` (review the diff against the
  code standards).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#4 Shared constants:** speeds, capsule size and animation names exist
  only in `packages/shared`. Never duplicated in the client.
- **#5 Networking boundary:** no network calls from `game/`. Nothing is sent
  to the server yet.
- **#8 Budget:** no assets shipped. The placeholder avatar stays far below
  the 5k-triangle budget (a capsule is under 1k).

Code standards to watch: no `setState`/Zustand `set` in `useFrame`
(except the guarded change-only `setAnimation`, which is a discrete event
and not a per-frame update), no allocation in `useFrame`, one store per
concern.

## 8. Definition of done

- [ ] Units 1.5 and 1.6 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No leftover temporary ramp, step or debug display
- [ ] `context/progress-tracker.md` updated: completed units, pinned `ecctrl`
      version, final speed and slope/step tuning
