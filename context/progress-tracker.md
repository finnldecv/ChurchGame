# Progress Tracker

Update this file after every meaningful implementation
change.

## Current Phase

- Phase 0 — Foundations: Complete (specs 01–03 in `context/feature-specs/`:
  `01-spec-monorepo-tooling.md`, `02-spec-client-server-shells.md`,
  `03-spec-connection-ci.md`). Remote CI not yet run.
- Phase 1 — Single-player prototype: in progress. Specs 04 (units 1.1–1.2),
  05 (units 1.3–1.4), 06 (units 1.5–1.6) and 07 (units 1.7–1.8) implemented.
  Spec 08 remains.
  (phases are defined in `docs/project-plan.md` §5)

## Current Goal

- Phase 1, Spec 08: graphics presets and performance (unit 1.9).

## Completed

- Project plan written (`docs/project-plan.md`).
- Context files filled in from the project plan.
- **Phase 0 — Foundations** (specs 01–03), all units verified:
  - Spec 01: 0.1 repo and workspace skeleton, `packages/shared` constants
  - Spec 01: 0.2 ESLint, Prettier, Vitest
  - Spec 02: 0.3 client shell (Vite + React + Tailwind v4 theme tokens)
  - Spec 02: 0.4 server shell (Express `/health`, empty `ChurchRoom`, room tests)
  - Spec 03: 0.5 client ↔ server connection (`joined room` logged, StrictMode-safe,
    Retry on failure, second tab joins the same room at `(2/50)`)
  - Spec 03: 0.6 GitHub Actions CI workflow
  - `typecheck`, `lint`, `format:check`, `test` (7 tests) and `build` pass
    from a clean `npm ci`.

- **Phase 1 — Spec 04 Scene foundation & loading**, both units verified in the
  browser (sky, sun, ground, loading screen fade, status pill, no errors):
  - 1.1 R3F canvas, lighting, sky, ground (`game/GameCanvas.tsx`,
    `game/scenes/World.tsx`, `game/scenes/sceneConstants.ts`,
    `stores/sceneStore.ts`); `ConnectionStatus` is now a top-left HUD pill
  - 1.2 Loading screen (`ui/LoadingScreen.tsx`, `ui/loadingTips.ts`,
    `ui/loadingState.ts` + 4 tests)
  - `typecheck`, `lint`, `format:check`, `test` (11 tests) and `build` pass.
  - Client bundle: 388 kB gzip JS (1,390 kB raw), 5.3 kB gzip CSS. No assets
    added; fonts as before.
  - Not manually checked: 375 px layout of the loading screen, server-stopped
    scene, shadow look with a test box.

- **Phase 1 — Spec 05 Grey-box church & colliders**, both units implemented:
  - 1.3 `packages/shared/src/world.ts` (`WORLD_AREAS`, `SPAWN_POINT`,
    `WORLD_BOUNDS`, `areaAt` + 6 tests). Client: `Church`, four `areas/*`,
    `GreyboxWall`, `AreaFloor`, `wallSegments.ts` (+4 tests), `doorways.ts`.
  - 1.4 `@react-three/rapier` **2.2.0** (rapier3d-compat 0.12.0),
    `physics/PhysicsWorld.tsx`, `physics/useDevPhysicsDebug.ts`,
    `scenes/GroundCollider.tsx` (floor + invisible boundary walls).
  - Initial dimensions (m, x/z, north = -Z): courtyard 30×30 centered on the
    origin (spawn at 0,0,0); nave 20×40 north of it (z -55..-15); chapel 12×12
    east of the nave (x 10..22, z -40..-28); garden 40×30 south (z 15..45).
    Walls 4 m high (courtyard north facade, nave, chapel); low walls 1.2 m for
    courtyard sides/south and garden; 0.4 m thick; doorways 3 m wide
    (courtyard↔nave, nave↔chapel, courtyard↔garden). World bounds = areas + 5 m.
  - Draw calls (`renderer.info.render.calls`, shadow pass included): 48 with
    3 temporary test spheres, so about 42 for the scene alone. That is about
    half of the 80 budget. Revisit with `<Instances>` or merged walls if the
    player, props and remote players push it up.
  - Verified in the browser: debug view (`` ` ``) shows floor, boundary and
    every wall collider with gaps at doorways; a dropped sphere rests on the
    floor, one stopped at a wall, one rolled through the nave doorway. No
    console errors. Production bundle contains no debug key code.
  - `typecheck`, `lint`, `format:check`, `test` (21 tests) and `build` pass.
  - Not manually checked: loading screen with throttled network, `npm run
    preview` toggle (checked by absence of the key handler in the bundle).

- **Phase 1 — Spec 06 Character controller & placeholder avatar**, both units
  implemented:
  - 1.5 `ecctrl` 2.0.2 (+ `leva` 0.10.1, its peer dependency), `shared/movement.ts`
    (`WALK_SPEED` 3, `RUN_SPEED` 6, `PLAYER_HEIGHT` 1.4, `PLAYER_RADIUS` 0.3 + 3
    tests), `settings/inputBindings.ts`, `game/player/{Player,useRespawn,spawn}`.
  - 1.6 `PLAYER_ANIMATIONS`/`AnimationName` (idle, walk, run), `deriveAnimation`
    (+ 4 tests, epsilon 0.1 m/s), `stores/playerStore.ts`, `PlayerAvatar`
    (capsule + red nose box, procedural bob/lean).
  - Verified in the browser (Playwright, key holds): spawn, walk, run, passage
    through the nave doorway, stopped at nave walls and corner while running,
    lean visible, 0.2 m step climbed (y 0.90 to 1.10 and back), 20 degree ramp
    climbed, respawn from x = 500 and from y = -50. Temporary ramp, step and
    debug hook removed.
  - `typecheck`, `lint`, `format:check`, `test` (29 tests) and `build` pass.
    Client bundle is now 2,022 kB gzip JS (was 1,241 kB), 5.3 kB gzip CSS.
  - Not manually checked: chapel and garden doorways, store update count while
    walking (guarded by a ref, by construction), the idle/walk/run difference
    by eye in motion (lean checked only in screenshots).

- **Phase 1 — Spec 07 Camera & click-to-move**, both units implemented:
  - 1.7 `settings/cameraSettings.ts`, `game/camera/{CameraRig,cameraMath}` (+ 9
    tests). Drag orbits (pitch 10°–70°), wheel zooms 2–10 m (default 5 m),
    one Rapier ray per frame from the head pulls the camera in front of walls
    (instantly in, eased out).
  - 1.8 `stores/moveTargetStore.ts`, `game/player/clickToMove.ts` (+ 9 tests),
    `game/interactables/GroundClickTarget.tsx`, `game/effects/MoveTargetMarker.tsx`,
    steering in `Player.tsx`, `useRespawn` clears the target.
  - Verified in the browser (Playwright): drag orbits and a drag never sets a
    target; short click walks to the marker and stops, marker disappears; a
    new click replaces the target; a movement key cancels at once; sky and
    wall clicks do nothing; walk through the garden doorway works; a target
    behind a wall stops at the wall and cancels (stuck); camera orbited to the
    far side of the courtyard facade was pulled in and showed the nave
    interior, not the wall. No console errors.
  - `typecheck`, `lint`, `format:check`, `test` (45 tests) and `build` pass.
  - Not manually checked: chapel (smallest room) camera collision, the
    `walk`/`idle` animation by eye during click-to-move (animation uses the
    effective run flag), orbit pitch limits by eye, jitter by eye on a 144 Hz
    display.

## In Progress

- None. Spec 07 is complete.

## Next Up

1. Phase 1 specs are written (`context/feature-specs/`): `04`–`08`. Specs
   04–07 are done. Continue with `08`.
2. Phase 1 — single-player prototype (grey-box church, character controller,
   camera, graphics presets). Its "done when" is in Spec 08.
3. Housekeeping: propose ticking the Phase 0 checkboxes in
   `docs/project-plan.md` (protected file, so not edited).

## Open Questions

- Final game name and branding?
- Denomination: non-denominational/ecumenical, or one tradition (Catholic,
  Protestant…)? This affects church design, rituals and content.
- Languages at launch: English only, Vietnamese only, or both? (Affects the
  profanity word lists and i18n setup.)
- Minimum age, and can guests use free-text chat or only preset phrases?
- Auth provider for Phase 6: Clerk or Supabase Auth?
- Livestream source for services: YouTube embed or self-hosted?
- Monetization: none, donations only, or cosmetic supporter items?
- Will partner churches be involved from the start (testers, moderators,
  content)?

## Architecture Decisions

- **React Three Fiber + Three.js for rendering:** most mature web 3D
  ecosystem, small bundles, and the 2D UI and 3D scene share one React
  codebase. Unity/Godot web exports were rejected for heavier downloads and
  weaker mobile-browser support.
- **Colyseus for multiplayer:** room-based model fits "one church instance =
  one room", with built-in state sync, matchmaking and reconnection, all in
  TypeScript.
- **Client-authoritative movement with server sanity checks:** this is a
  non-competitive social game, so this keeps server cost low and movement
  responsive. Seats, candles, chat, roles and bans stay server-authoritative.
- **Room capacity 50, auto-created instances:** keeps bandwidth and
  rendering cost within the performance budget on low-end phones.
- **npm workspaces monorepo with `packages/shared`:** message types, zod
  schemas and constants are defined once and used by both client and server.
- **PostgreSQL + Prisma:** relational data (users, requests, acks, reports)
  with typed queries and migrations.
- **Phase 0 tooling decisions (versions are those locked in `package-lock.json`):**
  - Node 24 LTS pinned in `.nvmrc` and `engines` (`>=24`); dev machine runs
    Node 26, which also works.
  - **TypeScript 6.0, not 7:** `typescript-eslint` supports `<6.1` only.
    Revisit when it supports TS 7.
  - **ESLint 10 with the core `no-restricted-exports` rule** (bans default
    exports) instead of `eslint-plugin-import`, which does not support ESLint
    10. Lint is `typescript-eslint` recommended, not type-aware.
  - **`@colyseus/sdk` instead of `colyseus.js`:** `colyseus.js` stops at
    0.16. `@colyseus/sdk` is the client for Colyseus 0.18. Invariant 5 (only
    `net/` imports the client SDK) applies to it.
  - **`@colyseus/core` + `@colyseus/ws-transport` + `@colyseus/schema`
    instead of the `colyseus` meta-package**, which pulls uWebSockets.js from
    a git URL. The spec allowed this package set.
  - `.prettierignore` also excludes `docs/` and `context/` (prose, and
    `docs/project-plan.md` is protected). Spec listed only `dist`,
    `coverage`, `package-lock.json`.
  - `vitest.config.ts` uses inline `projects` (no per-workspace config
    files). `parseNetConfig` is exported from `net/config.ts` so tests can
    pass different envs.
  - `index.html` has an inline empty favicon to avoid a console 404.
  - Spec decisions kept: npm workspaces, shared package as TS source, `tsx`
    + `tsup` for the server, Tailwind v4 `@theme`, self-hosted Nunito/Lora,
    `concurrently` for `dev`.
- **Phase 1 / Spec 04 decisions (pinned in `package-lock.json`):**
  - `three` 0.187, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9,
    `@types/three` 0.187 (R3F 9 / drei 10 support React 19).
  - Canvas uses `shadows="percentage"` because three removed
    `PCFSoftShadowMap` (R3F's default `shadows` warns).
  - Visibility rule extracted to `ui/loadingState.ts` (`isLoadingVisible`) for
    testing. The loading screen unmounts on `transitionend` after a 250 ms fade.
  - HUD container lives inside `ConnectionStatus` (not `App`) so the pill
    owns its `pointer-events` handling.
  - Connected label uses inverse text instead of the success green for
    contrast on the translucent pill over the bright sky.
  - Known console warning: `THREE.Clock deprecated`, emitted by R3F internals.
    Not fixable in app code. Revisit on R3F upgrade.
- **Phase 1 / Spec 05 decisions:**
  - `@react-three/rapier` 2.2.0 pinned in `package-lock.json`. Its WASM is
    inlined, so the client bundle grew from 388 kB to 1,241 kB gzip JS.
    Revisit when budgeting the initial download (Phase 5), e.g. lazy-load
    physics or the WASM.
  - `PhysicsWorld` (with its own `<Suspense>`) wraps `World` and `ReadySignal`
    in `GameCanvas`, not only `Church`. The old outer Suspense is removed.
    Reason: `ReadySignal` must mount only after Rapier initialises, or the
    loading screen fades before physics is ready.
  - Shared walls are drawn once: the courtyard owns the north facade (nave
    doorway) and south wall (garden doorway); the nave owns the chapel
    doorway. Walls running along x extend by half a thickness at open ends to
    close corner notches; colliders use the same dimensions.
  - Doorway centers are derived from `WORLD_AREAS` in `scenes/doorways.ts`;
    `WORLD_BOUNDS` is derived from the areas plus a 5 m margin. Nothing
    duplicates numbers (invariant 4).
  - Floors are visual boxes 4 cm thick. The walkable surface is the ground
    collider (top at y = 0).
  - No roofs (visibility from the third-person camera).
  - 18 wall segments, under the ~20 threshold, so plain meshes with one shared
    geometry and one material per color, no `<Instances>`.
  - Debug flag lives in `sceneStore` (`physicsDebug`), toggled with
    backquote in dev only.
- **Phase 1 / Spec 06 decisions (deviations from the spec text):**
  - `ecctrl` **2.0.2**, a rewrite of the v1 API the spec assumed. It has no
    built-in follow camera, no keyboard reading and no stair setting. So:
    - `Player` reads drei `useKeyboardControls().getState` each frame and
      forwards it with `handle.setMovement` (one reused object).
    - Action names are ecctrl's `forward/backward/leftward/rightward/run`
      (spec said left/right). Run is hold-to-run (`enableToggleRun={false}`).
      Jump is never sent.
    - Temporary camera is `EcctrlCameraControls` (`ecctrl/camera`) with
      `moveTo` on the player each frame. Spec 07 replaces it. The camera is
      not yet fixed behind the player (it can end up high above); Spec 07.
    - Stairs: no setting. ecctrl's floating capsule (`floatHeight` 0.2 default)
      steps over 0.2 m. Defaults left untouched. Revisit for taller steps.
  - Position and velocity come from `handle.currPos` / `currLinVel` (reused
    vectors) instead of `body.translation()` / `linvel()`, which allocate.
  - Spawn y is `SPAWN_POINT.y + PLAYER_HEIGHT / 2` (`game/player/spawn.ts`);
    the capsule settles to y 0.9 at rest. Out-of-bounds fall limit is 10 m
    below `SPAWN_POINT.y`.
  - `leva` is installed only because ecctrl lists it as a peer dependency.
  - The bundle grew by about 780 kB gzip. Check what ecctrl pulls in when
    budgeting the download (Phase 5).
- **Phase 1 / Spec 07 decisions:**
  - **Custom camera rig, not ecctrl's `EcctrlCameraControls`.** That is a
    `camera-controls` wrapper whose collision uses three.js mesh raycasts. It
    cannot use the Spec 05 Rapier colliders or `resolveCollisionDistance`, and
    its input and smoothing would need overriding anyway. `CameraRig` replaces
    it, so only one camera system is active. Ecctrl still reads the default
    camera's direction for camera-relative movement.
  - Click-to-move feeds ecctrl's `joystick` input (camera-space x/y), not key
    flags, so a world-space direction can be followed exactly. Run is forced
    off while walking to a target.
  - Walls do not block R3F pointer events (objects without handlers are
    skipped), so `GroundClickTarget` also casts a Rapier ray and ignores the
    click if a collider is nearer than the ground point. Clicking the player's
    own capsule is therefore ignored too.
  - Stuck detection measures progress toward the target, not raw movement, so
    sliding along a wall still cancels. Window 0.6 s, minimum progress 0.5 m
    (`STUCK_CHECK_SECONDS`, `STUCK_MIN_DISTANCE` in `clickToMove.ts`).
  - Final tuning: arrival radius 0.25 m, drag threshold 5 px, orbit 0.005
    rad/px, zoom 0.01 m per wheel unit, focus 0.4 m above capsule center,
    follow damping 25, zoom damping 10, recovery damping 4, collision offset
    0.3 m, min collision distance 0.6 m. Focus point is damped, so the camera
    follows slightly behind the physics body to hide step jitter.
  - Touch is not handled (Phase 5): the rig listens to mouse-style pointer
    events only.
- **Guest-first identity:** guests get a signed token so they can play in one
  click. A later upgrade to a full account keeps their data.

## Session Notes

- `docs/project-plan.md` is the source of truth for phases, the performance
  budget, the safety plan and risks. The `context/` files are the working
  specs derived from it.
- **Security gap (accepted for Phase 0):** `ChurchRoom` has no `onAuth` yet
  (`TODO(phase-2)`). Guest tokens arrive in Phase 2. **Do not deploy the
  server publicly until then.**
- CI (`.github/workflows/ci.yml`) has not run remotely: no GitHub remote
  exists and nothing is committed yet. The repo was `git init`ed; committing
  and pushing happen only when the user asks.
- No `.env` files exist. Defaults in the config modules cover local dev; copy
  `.env.example` if you need to override.
- `npm install` blocks some install scripts (`esbuild`, `msgpackr-extract`).
  Everything works without them (prebuilt binaries / optional native speedup).
