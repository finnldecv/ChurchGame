# Feature Spec 07 — Camera & Click-to-Move (Phase 1, part 4 of 5)

| | |
|---|---|
| **Phase** | 1 — Single-player prototype (`docs/project-plan.md` §5) |
| **Units** | 1.7 Third-person camera, 1.8 Click-to-move |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 06 — Character controller & placeholder avatar |
| **Blocks** | Spec 08 — Graphics presets & performance |

Phase 1 is split into five specs:

1. Spec 04 — Scene foundation & loading: units 1.1–1.2
2. Spec 05 — Grey-box church & colliders: units 1.3–1.4
3. Spec 06 — Character controller & placeholder avatar: units 1.5–1.6
4. **Spec 07 — Camera & click-to-move** (this spec): units 1.7–1.8
5. Spec 08 — Graphics presets & performance: unit 1.9

## 1. Goal

Finish the "feels good to move in" part of Phase 1: a third-person camera the
player controls with the mouse (orbit and zoom) that never ends up inside a
wall, and the ability to click the ground to walk there.

**Done when:** dragging the mouse orbits the camera around the player, the
wheel zooms within limits, the camera never clips through walls (it moves in
front of them instead), clicking a spot on the ground walks the player there,
and any keyboard movement cancels a click-to-move walk.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — boundaries, invariants 4 and 5
- `context/code-standards.md` — R3F rules (refs, `getState()` in
  `useFrame`, no allocation per frame), Styling (pointer-events), Zustand
- `context/ui-context.md` — tokens, motion (150–250 ms ease-out)
- `context/ai-workflow-rules.md` — scoping and the "before moving on" list
- `docs/project-plan.md` §2.3 (MVP controls), §5 Phase 1

## 3. Scope

### In scope

- Third-person follow camera: mouse-drag orbit, wheel zoom with limits,
  smooth follow, collision with walls
- Click (or tap) on the ground to walk to that point
- Destination marker, arrival detection, cancel on keyboard input
- Pure, unit-tested logic for orbit limits and arrival

### Out of scope

- Pathfinding around obstacles. Click-to-move walks toward the target in a
  straight line and stops when blocked (see §4). Navigation meshes are not in
  the plan.
- Touch camera rotation and the virtual joystick (Phase 5). Mouse/keyboard
  only. Do not build touch-specific code now.
- Camera control while seated or emoting (Phases 3–4)
- Rebinding UI, sensitivity settings UI (later settings work)
- Any server communication (Phase 2)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Camera implementation | First try ecctrl's built-in follow camera (orbit, zoom, collision options). Use a custom `useFrame` camera rig only if it cannot meet this spec. Record the outcome in `progress-tracker.md`. | Least code to own. Fall back only when needed. |
| Orbit input | Pointer-drag on the canvas rotates yaw and pitch. Pitch is clamped (initial range ≈ 10°–70°). | Controls from `project-overview.md`: "mouse drag to rotate the camera" |
| Zoom | Mouse wheel changes distance, clamped to `CAMERA_MIN_DISTANCE` and `CAMERA_MAX_DISTANCE` (initial ≈ 2 m and ≈ 10 m) | The plan names zoom. Limits are tunable. |
| Camera constants | Distances, pitch limits, smoothing in `settings/cameraSettings.ts` | Not game data shared with the server. Client-only and tunable. |
| Camera collision | Raycast from the player's head toward the desired camera position against the static colliders (Rapier raycast, `solid` hit). If blocked, place the camera at the hit point offset toward the player. Smooth the distance back out after release. | The plan requires "collision with walls". Cast against the same colliders built in Spec 05. |
| Drag vs click | A pointer interaction counts as a **drag** if it moves more than a small pixel threshold (named constant) between pointer down and up. Otherwise it is a **click**. | Prevents click-to-move firing while orbiting |
| Click-to-move target | Raycast from the pointer to the ground and floor meshes. The hit point must be inside `WORLD_BOUNDS` (shared). | Clicks on walls or sky do nothing |
| Click-to-move movement | Each frame, steer the controller toward the target by feeding it a movement direction (as if a key were held), at walking speed. Stop within `ARRIVAL_RADIUS`. | Reuses the Spec 06 controller, so speeds and collisions stay identical |
| Stuck detection | If the player moved less than a small distance over a short interval while heading to the target (blocked by a wall), cancel the walk | Without pathfinding, this stops endless pushing into walls |
| Cancel rules | Any movement key press cancels. A new click replaces the target. | Predictable. Keyboard always wins. |
| State | `moveTargetStore` (Zustand) holds `target: {x, z} | null`, updated on click, arrival and cancel only (discrete events, not per frame). The per-frame steering reads it with `getState()`. | Code standards: no `set` in `useFrame` for continuous data |
| Marker | A small flat ring/disc at the target, visible until arrival, using `--accent-candle`-like scene color constants from `sceneConstants.ts` | Visual feedback. Scene colors are game data, not UI tokens. |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created or changed by this spec

```
apps/client/src/
├─ settings/cameraSettings.ts         # distances, pitch limits, smoothing, drag threshold
├─ stores/moveTargetStore.ts          # { target, setTarget, clearTarget }
└─ game/
   ├─ camera/
   │  ├─ CameraRig.tsx                # orbit + zoom + collision (or configured ecctrl camera)
   │  ├─ cameraMath.ts                # clampPitch, clampDistance, resolveCollisionDistance
   │  └─ cameraMath.test.ts
   ├─ player/
   │  ├─ Player.tsx                   # + click-to-move steering
   │  ├─ clickToMove.ts               # direction toward target, arrival, stuck detection (pure)
   │  └─ clickToMove.test.ts
   ├─ interactables/
   │  └─ GroundClickTarget.tsx        # pointer handlers on ground/floors, drag-vs-click
   └─ effects/
      └─ MoveTargetMarker.tsx
(and: game/scenes/sceneConstants.ts gets the marker color/size)
```

`game/interactables/` is the folder named in the code standards. This is the
first pointer-interaction component, so it sets the pattern that later
interactables (candles, pews, boards) share.

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

---

### Unit 1.7 — Third-person camera (orbit, zoom, wall collision)

**Boundary:** `apps/client/src/game/camera/`, `apps/client/src/settings/`

**Tasks**

1. `settings/cameraSettings.ts`: named constants for min/max distance,
   default distance, min/max pitch, orbit sensitivity, zoom speed, follow
   smoothing and the collision pull-in offset.
2. `game/camera/cameraMath.ts`: pure functions
   - `clampPitch(pitch)` and `clampDistance(distance)`
   - `resolveCollisionDistance(desired, hitDistance | null, offset)`:
     returns the desired distance if nothing is hit, otherwise the hit
     distance minus the offset, never below a minimum
   `cameraMath.test.ts` covers clamping at and beyond both limits and
   collision resolution with and without a hit.
3. Orbit and zoom:
   - Pointer down + move on the canvas rotates yaw and pitch (`pointermove`
     with the primary button held). Releasing stops the drag.
   - Wheel changes the target distance. The camera distance eases toward the
     target (smoothing) instead of jumping.
   - Use refs for yaw/pitch/distance, mutated in `useFrame`. Do not
     `setState` or Zustand-set per frame. Reuse module-level
     `Vector3`/`Quaternion` instances.
   - Prevent the browser's default scroll/zoom for the wheel and drag on the
     canvas only.
4. Collision:
   - Each frame (or at a fixed lower rate if needed for budget), cast a ray
     from the player's head toward the desired camera position against the
     Rapier world, excluding the player's own body.
   - Use `resolveCollisionDistance` to set the final distance. The camera
     eases back out smoothly after the obstruction clears.
5. Look direction: ecctrl movement is camera-relative. Confirm W moves away
   from the camera after orbiting, and that rotating the camera while
   standing still does not move the player.
6. Replace or configure the default ecctrl follow camera from Spec 06 so
   only one camera system is active. If ecctrl's own camera satisfies tasks
   2–5, configure it with the `cameraSettings` constants and skip a custom
   rig (record this in `progress-tracker.md`). Do not leave both enabled.

**Verify**

- Dragging orbits smoothly in both axes. The pitch stops at its limits and
  never flips the camera.
- Wheel zoom stops at the min and max distance.
- Walk into the nave, then orbit and zoom out against a wall: the camera
  never passes through the wall. It slides in toward the player and
  eases back out when clear. Do the same inside the chapel (the smallest
  room).
- After orbiting 180°, pressing W moves the player toward where the camera
  is looking.
- No jitter on the player while following. No per-frame allocations (code
  review against the standards).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 1.8 — Click-to-move

**Boundary:** `apps/client/src/game/interactables/`, `game/player/`,
`game/effects/`, `apps/client/src/stores/`

**Tasks**

1. `stores/moveTargetStore.ts` (Zustand): `target: { x: number; z: number } | null`,
   `setTarget`, `clearTarget`. Read it in components with selectors. Read it
   in `useFrame` with `getState()`.
2. `game/player/clickToMove.ts`: pure functions
   - `directionToTarget(position, target)` returning a normalized planar
     direction and the remaining distance, written to a reusable output
     object (no per-call allocation)
   - `hasArrived(remainingDistance)` using the named `ARRIVAL_RADIUS`
   - `isStuck(movedDistance, elapsed)` using named stuck thresholds
   `clickToMove.test.ts` covers direction/distance, arrival at and beyond
   the radius, and stuck detection with and without progress.
3. `game/interactables/GroundClickTarget.tsx`: attaches pointer handlers to
   the ground and floor meshes (or one invisible catch-plane at `y = 0`).
   - On pointer down, store position and time. On pointer up, treat it as a
     click only when the pointer moved less than the drag threshold.
   - The hit point must be inside `WORLD_BOUNDS` (shared). Otherwise
     ignore it.
   - On a valid click call `setTarget`.
   - It must not intercept clicks meant for UI: UI containers use
     `pointer-events: none` except interactive elements (code standards),
     so UI buttons never reach the canvas.
4. `Player.tsx` steering: when `target` is set and no movement key is
   pressed, compute the direction each frame and feed it to the controller
   as a movement input at walk speed, facing the direction of travel. The
   animation state from Spec 06 follows from the resulting velocity, so
   walking by click shows `walk`.
5. Cancel and finish rules:
   - Any movement key pressed → `clearTarget`.
   - `hasArrived` → `clearTarget`.
   - `isStuck` → `clearTarget`.
   - New valid click → replaces the target.
   - Respawn (Spec 06) also clears the target.
6. `game/effects/MoveTargetMarker.tsx`: a flat ring at the target, shown
   only while a target exists. Shared geometry and material, disposed on
   unmount. A gentle fade or scale pulse using refs (no state in
   `useFrame`).
7. Dev check: a short dev-only log line for "target set / arrived / stuck /
   cancelled" is fine for verification but must be removed (or kept behind
   `import.meta.env.DEV`) before finishing.

**Verify**

- Click a point in the courtyard: the marker appears, the player walks there
  and stops at the marker, which disappears.
- Click a spot inside the nave through the door: the player walks
  straight there. If the straight line crosses a wall, the player stops at
  the wall and the walk cancels (stuck), without jitter or an endless push.
- Pressing any movement key during a click-to-move walk cancels it
  immediately and hands control back to the keyboard.
- Dragging to orbit never triggers a click-to-move. A short click does.
- Clicking the sky, or outside `WORLD_BOUNDS`, does nothing.
- Animation shows `walk` during click-to-move and returns to `idle` on
  arrival.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#4 Shared constants:** `WORLD_BOUNDS` and speeds come from
  `packages/shared`. Camera and arrival tuning values are client-only and
  live in `settings/` or `game/`.
- **#5 Networking boundary:** no network calls. Pointer and camera code only
  touches stores and the 3D scene.
- **#8 Budget:** the camera raycast and click handlers add no assets. The raycast
  cost is bounded to once per frame at most.

Code standards to watch: refs for per-frame values, `getState()` inside
`useFrame`, no allocation in `useFrame`, dispose the marker's geometry and
material on unmount, and one shared interaction pattern for pointer-driven
features.

## 8. Definition of done

- [ ] Units 1.7 and 1.8 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] Only one camera system is active, with no leftover dev logs
- [ ] `context/progress-tracker.md` updated: completed units, whether ecctrl's
      camera or a custom rig was used and why, final tuning values
