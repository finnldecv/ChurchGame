# Progress Tracker

Update this file after every meaningful implementation
change.

## Current Phase

- Phase 0 — Foundations: Complete (specs 01–03 in `context/feature-specs/`:
  `01-spec-monorepo-tooling.md`, `02-spec-client-server-shells.md`,
  `03-spec-connection-ci.md`). Remote CI not yet run.
- Phase 2 — Multiplayer core: in progress. Specs 09 (unit 2.1), 10
  (unit 2.2), 11 (unit 2.3), 12 (unit 2.4), 13 (units 2.5–2.6) and 14
  (units 2.7–2.8) implemented. Phase 2 is complete in code; the two-device check is still open.
- Phase 1 — Single-player prototype: in progress. Specs 04 (units 1.1–1.2),
  05 (units 1.3–1.4), 06 (units 1.5–1.6), 07 (units 1.7–1.8) and 08
  (unit 1.9) implemented. Phase 1 is complete in code. The manual performance
  verification on a real laptop and phone is still open (see Next Up).
  (phases are defined in `docs/project-plan.md` §5)

## Current Goal

- Phase 3 (social layer) is in progress. Its seven specs are written (`15-spec-moderation-v1.md` to
  `21-spec-avatar-persistence-phase-verification.md`, units 3.1–3.14). Spec 15 (unit 3.1) is
  implemented. Spec 16 (units 3.2–3.4, chat and speech bubbles) is implemented. Spec 17 (units
  3.5–3.6, mute and block) is implemented. Spec 18 (units 3.7–3.8, report a player and the first
  Prisma setup) is implemented. Spec 19 (units 3.9–3.10, emote wheel) is implemented. Spec 20 (units
  3.11–3.12, avatar creator) is implemented. Spec 21 unit 3.13 (avatar persistence) is implemented. Next: unit 3.14 (phase verification and docs).
- Phase 4 (church interactions) is **in progress: Spec 22 (units 4.1–4.2, interaction system), Spec 23 (units 4.3–4.4,
  sit), Spec 24 (units 4.5–4.6, database tables and seed) and Spec 25 (units 4.7–4.9, candle stand) and Spec 26 (units 4.10–4.12, prayer wall) are implemented** (2026-12-17/18); Spec 27 (units 4.13–4.14, daily verse) and Spec 28 (units 4.15–4.17, ambient audio and the Phase 4 verification) is implemented and the scripted verification has run. Phase 4 is complete in code; the remaining hand checks are listed in the Spec 28 entry. Next: the user decides the Phase 4 open questions, then Phase 5 (Spec 29, art direction and scene palette, is implemented 2026-12-21; Spec 30, church and props models, code side 2026-12-21). Its seven specs are written
  (`22-spec-interaction-system.md` to `28-spec-ambient-audio-phase-verification.md`, units 4.1–4.17,
  one spec per item of the plan's Phase 4 checklist): 22 interaction system, 23 sit, 24 database
  tables and seed, 25 candle stand, 26 prayer wall, 27 daily verse, 28 ambient audio plus the phase
  verification. Build in that order (24 must precede 25–27). Phase 3 unit 3.14 checks are still open.
- Phase 5 (art, polish, mobile): Specs 29 to 32 and Spec 33 (asset pipeline, units 5.11-5.12, 2026-12-21) are implemented; 30 to 32 against test fixtures. The pipeline exists, but there are no source models yet (`assets-src/` is empty), so `public/assets/` holds only the decoders and an empty manifest. Spec 34 (UI design pass, 2026-12-21) is implemented. Spec 35 (mobile controls and responsive UI, 2026-12-21) is implemented in code; no real phone check has run. Spec 36 (lighting and particles, 2026-12-21) is implemented in code, not measured. Spec 37 (performance pass and verification, 2026-12-21) is partly done: the desktop-only checks, the measurement hook, two fixes (creator modal height, a date-dependent test) and the docs; the real-phone, tester and art checks are open (see its entry). Spec 38 (art direction sign-off, 2026-12-22): unit 5.23 decided and the three contrast fixes applied; unit 5.24's in-game palette walk and the evening colors wait for the user's eyes (see its entry).
- Phase 2 "done when" (still open in part): the two-device walk-through (a second computer or a
  phone) of Spec 14 task 7.
- Phase 1 "done when" (still open): run the manual performance checks of Spec 08 on a
  mid-range laptop and a low-end phone, then tick Phase 1.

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

- **Phase 1 — Spec 08 Graphics presets & performance**, unit 1.9 implemented
  in steps A, B and C:
  - A: `settings/{graphicsPresets,detectPreset,graphicsStorage}.ts`,
    `stores/settingsStore.ts` (+ 15 tests).
  - B: `game/useGraphicsSettings.ts`, `GameCanvas` (dpr, antialias key,
    shadows, camera far), `World` (sun shadow size, fog, far follows the
    preset), `effects/PostEffects.tsx` + `effects/BloomPass.tsx` (lazy
    bloom), `debug/DevStats.tsx` (dev only).
  - C: `ui/components/{IconButton,Modal,Tabs}.tsx`, `ui/modals/SettingsModal.tsx`,
    `ui/hud/TopRightButtons.tsx`. Deps added: `@radix-ui/react-dialog`,
    `@radix-ui/react-tabs`, `lucide-react`, `@react-three/postprocessing`,
    `postprocessing`.
  - Verified in the browser (Playwright, headless Chromium, dev build): the
    modal opens from the button, Tab then Enter opens, Esc closes, focus
    returns to the button; each preset applies at once and survives a reload;
    375 px layout is a full-screen sheet with no horizontal scroll; the
    "Auto-detected" note shows until a choice is made. Draw calls / triangles
    at the spawn point (shadow pass included): Super light 21 / 446,
    Balanced 41 / 890, Beautiful 58 / 907. All far inside the budgets (80 /
    100k, 150 / 300k). The bloom chunk (`BloomPass`, 42 kB gzip) is requested
    only on Beautiful, and the production bundle has no `DevStats` code.
    No console errors (the two known warnings remain: `THREE.Clock`, and
    Rapier's "deprecated parameters for the initialization function").
  - `typecheck`, `lint`, `format:check`, `test` (60 tests) and `build` pass.
    Initial download of the production build: 2.05 MB transferred (JS 2,034 kB
    gzip, CSS 6.6 kB gzip).
  - **Not done (manual, needs real hardware):** 60 fps walk-through of all
    four areas for 2 minutes on a mid-range laptop; 30+ fps on Super light on
    a low-end phone or DevTools emulation with 6x CPU throttle; draw calls at
    the busiest spot (only the spawn point was read). Headless Chromium showed
    about 100 fps, which says nothing about real GPUs.
  - Time to first scene was about 4 s on a local preview, but the Chrome
    network throttle gave the same result for Fast and Slow 4G, so the
    throttle was not applied and the "≤ 8 s on throttled 4G" target is **not
    verified**. By arithmetic, 2.05 MB at 1.6 Mbps (Slow 4G) is about 10 s.

- **Phase 2 — Spec 09 Shared protocol & room state**, unit 2.1 implemented:
  - Shared: `constants.ts` (+ `MOVE_SEND_HZ` 12, `INTERPOLATION_DELAY_MS` 100,
    `MAX_SPEED_TOLERANCE` = 1.5 × `RUN_SPEED` = 9 m/s,
    `MOVE_MESSAGES_PER_SECOND_LIMIT` 30), `messages.ts` (`MESSAGE`,
    `moveMessageSchema`, `MoveMessage`), `names.ts` (`displayNameSchema`,
    `normalizeDisplayName`, 2–20 chars), `world.ts` `spawnPositionFor(index)`
    (rings of 0.945 m spacing inside the courtyard, 1 m from its walls, wraps
    past the last slot). `zod` added to `packages/shared` dependencies.
  - Server: `rooms/schema/Player.ts` (`id`, `name`, `x`, `y`, `z`, `rotY`,
    `anim`), `ChurchState.players` (`MapSchema<Player>`), `ChurchRoom`
    adds a `Player` on join (name `"Guest"` placeholder, spawn by current
    player count) and removes it on leave, `services/rateLimiter.ts`
    (token bucket, injected clock; not yet used by a handler).
  - `typecheck`, `lint`, `test` (93 tests) and `build` pass. `format:check`
    only flags three stray `.playwright-mcp/*.yml` files, not source.
  - Dev check done (browser, fresh server on :2568 because :2567 was held by
    an older server): client logs `joined room`, server logs `room created`
    and `client joined (1/50)`. Only the two known warnings.
  - **Open item:** display names get format rules only. The profanity filter
    joins `displayNameSchema` when the moderation service lands (Phase 3,
    invariant 2). A `TODO(phase-3)` marks the spot.

- **Phase 2 — Spec 10 Guest identity & room auth**, unit 2.2 implemented:
  - Shared: `api.ts` (`GUEST_PATH`, `guestResponseSchema`, `apiErrorSchema`,
    `API_ERROR_CODE`, `INVALID_TOKEN_MESSAGE`), `joinOptions.ts`
    (`joinOptionsSchema` `{ token, name }`), constants `GUEST_TOKEN_MAX_AGE_DAYS`
    180, `GUEST_TOKEN_STORAGE_KEY`, `GUEST_TOKEN_REQUESTS_PER_MINUTE` 10,
    `GUEST_TOKEN_MAX_LENGTH` 512.
  - Server: `services/guestToken.ts` (HMAC-SHA256, `timingSafeEqual`, never
    throws), `api/guest.ts` (`POST /api/guest`, 10/min per IP, 429 with
    `RATE_LIMITED`), `config.ts` `GUEST_TOKEN_SECRET` (min 32 chars, required
    in production, fixed dev default otherwise), `ChurchRoom.onAuth` (throws
    `ServerError(401, "invalid_token")`; `guestId` is only in `client.auth`,
    never in `Player`). `TODO(phase-2)` removed; `TODO(phase-6)` marks the ban
    check.
  - Client `net/`: `api.ts` (REST client, `ws`→`http` base URL),
    `guestToken.ts` (zod-validated localStorage helpers), `connection.ts`
    (stored token or fetch one, join with `{ token, name: "Guest" }`, on
    `invalid_token` clear, fetch, retry once; epoch logic untouched).
  - `typecheck`, `lint`, `test` (126 tests) and `build` pass. `format:check`
    only flags the four stray `.playwright-mcp/*.yml` files.
  - Verified (own server on :2580, client on :5199): fresh profile stores the
    token and shows Connected; reload reuses it with no second POST; a token
    with one changed character is replaced and the client joins; SDK join
    with no token and with a garbage token is refused with `invalid_token`
    and no `Player` is created; `NODE_ENV=production` without the secret exits
    with a config error; the client bundle contains no secret. No console
    errors (the two known warnings only).
  - Not checked by hand: the two-tab case (same `guestId`, different session
    ids; by construction, both read the same localStorage token).

- **Phase 2 — Spec 11 Join flow & spawn**, unit 2.3 implemented:
  - Shared: `DISPLAY_NAME_STORAGE_KEY` (`church.displayName`).
  - Server: `onAuth` returns `{ guestId, name }` (normalized name);
    `onJoin` writes `Player.name` from it. Room tests: normalized name stored,
    invalid names (empty, 1 char, 21 chars, `<b>x</b>`, `<img onerror>`) refused
    with no `Player`, spawn equals `spawnPositionFor(count)`.
  - Client `net/`: `displayName.ts` (zod-validated remembered name),
    `ownSpawn.ts` (`readOwnSpawn`, pure), `connection.ts` now exports
    `joinChurch(name)` and `leaveChurch()` (replace `connectToChurch` /
    `disconnectFromChurch`). Join reads the player's own entry from the room
    state (waits on `onStateChange`, 5 s timeout), sets `playerStore.spawn`
    and then `connected`. A half-finished join leaves the room again.
  - UI: `Button`, `TextField`, `Modal` `dismissible` prop, `JoinModal`
    (shown after the loading screen, not dismissible, prefilled name,
    validate on submit and blur, "Joining…", error + Retry), `joinState.ts`.
    `App` no longer connects on load. The HUD pill no longer has a Retry
    button (the modal owns it).
  - 3D: `game/player/useSpawnTeleport.ts` teleports on `playerStore.spawn`,
    resets facing and velocity, clears the move target.
  - **Input gate lives in `Player.tsx`'s frame loop:** while
    `connectionStore.status !== "connected"` it uses an all-false key set and
    clears any move target. The camera rig is untouched, so orbit still works.
  - `typecheck`, `lint`, `test` (144 tests) and `build` pass. `format:check`
    only flags the stray `.playwright-mcp/*.yml` files.
  - Verified in the browser (own server :2581, client :5198, Playwright):
    modal over the scene with focus in the field and no close button;
    `<img src=x onerror=alert(1)>` shows an error and opens no WebSocket
    or guest request; "Mai Anh" joins, modal closes, server logs the join and
    `localStorage` holds the name; reload prefills it; a failed join (CORS
    misconfig) showed the error and Retry; a second tab joins as `(2/50)`;
    375 px: sheet fills the width, no horizontal scroll, input 16 px, button
    44 px. No console errors (the two known warnings only).
  - Not checked by hand: stop-server-then-Retry with a stopped server, spawn
    positions of the two tabs read from the client (different by server test),
    keyboard-only Tab order beyond the autofocused field, walking keys and
    ground clicks being ignored before joining (by construction in the
    frame loop).

- **Phase 2 — Spec 12 Movement sync & server validation**, unit 2.4 implemented:
  - Shared: `MAX_PLAYER_Y` 5, `MIN_PLAYER_Y` -1, `MOVE_MIN_ELAPSED_SECONDS`
    0.05, `MOVE_MAX_ELAPSED_SECONDS` 1, `MESSAGE.positionCorrection` +
    `positionCorrectionSchema`, optional `teleport: true` on `moveMessageSchema`,
    `isInsideWorld(x, y, z)` in `world.ts` (used by server and client).
  - Server: `services/movementValidator.ts` (`validateMove`, pure), `ChurchRoom`
    `move` handler (zod → rate limit → validator → state), per-client last
    accepted pose and time, rejection counter, log line at most 1/s per client.
  - Client: `net/movementSender.ts` (+ 11 tests), `net/localPose.ts` (the only
    thing `game/` imports from `net/` for sending), `connection.ts` creates the
    sender per join and handles `positionCorrection`, `playerStore.correction`,
    `game/player/MovementBroadcaster.tsx`, `useSpawnTeleport` now also applies
    corrections (with `rotY`).
  - **Final values:** send rate `MOVE_SEND_HZ` 12; speed tolerance 9 m/s (unchanged,
    no false rejections seen walking and running through the nave doorway);
    elapsed clamp 0.05 s to 1 s; change epsilons 1.5 cm and 0.02 rad (named in
    `movementSender.ts`).
  - **Decision, min clamp:** a move closer than 0.05 s to the last accepted one is
    dropped silently (no correction) instead of being judged with a 0.05 s
    allowance. Total distance then can never exceed real time × speed; a
    flooding client gains nothing. A normal 12 Hz client (83 ms) is unaffected.
  - **Decision, respawn and spawn:** the sender pauses until the body is within
    1.5 m of the teleport target (2 s timeout), then sends once with
    `teleport: true`. The server honours the flag only when the target is
    inside the courtyard and the world bounds; anything else is judged on
    speed. `useRespawn` calls `notifyLocalTeleport`; the join and
    `positionCorrection` use `sender.expectPose` (the correction unflagged).
  - Pose `y` is the feet height (capsule center minus `PLAYER_HEIGHT / 2`), so
    an idle player on the floor reads about 0.2 (ecctrl float height). Spec 13
    should draw remote avatars with the same offset as the local one.
  - Measured (Playwright, dev build, own server :2590): standing still sends 0
    `move` frames in 2 s; walking sends 36 in 3 s (12 Hz); each frame is 59
    bytes, so about 0.7 KB/s upstream (limit 2 KB/s). A second client (SDK
    script) saw the player's `z`, `rotY` and `anim` (idle/walk/run) follow in
    state. No rejections while walking and running. A `move` sent from the
    console (to 0,0 and to x = 500) left the state unchanged and the tab
    received one correction each. Temporary dev hook removed.
  - `typecheck`, `lint`, `format:check` and `test` (186 tests) pass.
  - Not checked by hand: the visible snap-back of the body on a correction
    (same teleport code as spawn), a respawn from outside the world, the
    10 s alt-tab case (by construction: the accumulator cannot queue sends and
    the server clamps elapsed to 1 s).

- **Phase 2 — Spec 13 Remote players & name tags**, units 2.5 and 2.6 implemented:
  - Client `net/`: `interpolation.ts` (`SnapshotBuffer`, `shortestAngleDelta`, + 12
    tests), `remotePlayers.ts` (mirror of `state.players` via `Callbacks.get(room)`
    `onAdd` / `onChange` / `onRemove`; skips the own session id; plain `Map` of
    buffers; `forEachRemotePose`, `sampleRemotePlayer`, `remoteClock`),
    `connection.ts` starts the mirror after join and stops it on leave.
    `stores/remotePlayersStore.ts` holds `{ id, name }[]` (add / remove / rename).
  - `settings/remoteSettings.ts`: `TELEPORT_DISTANCE` 5 m, `SNAPSHOT_BUFFER_LENGTH` 10,
    `NAME_TAG_MAX_DISTANCE` 20 m, `NAME_TAG_MAX_COUNT` 12, tag re-selection every
    250 ms, `NAME_TAG_HEAD_MARGIN` 0.35 m. Delay is the shared `INTERPOLATION_DELAY_MS`
    (100, unchanged).
  - `game/avatar/{avatarPose,avatarLook}.ts` (+ 6 tests): `MOTION` and bob/lean extracted
    from `PlayerAvatar`, which now uses them (no visible change).
    `game/remote/{RemotePlayers,RemoteNameTags,NameTag}.tsx`, mounted in `World`.
  - **Decision, raw `instancedMesh` instead of drei `<Instances>`:** `<Instances>` drives
    matrices from `<Instance>` children (one component per player). One `useFrame`
    writing matrices into two `instancedMesh`es is cheaper and still 2 draw calls.
    `count` is set to the number drawn each frame, so unused slots need no zeroing.
  - **Decision, teleport snap:** on a jump above 5 m the avatar holds the old pose until
    the render time reaches the new snapshot, then snaps. The animation is that of
    the snapshot the render time has reached.
  - Remote avatars use the feet `y` + `PLAYER_HEIGHT / 2`, same as the local capsule.
    Avatars beyond the preset's draw distance are skipped. Tags use `zIndexRange`
    [5, 0] and a `useFrame` priority of -1, so they follow this frame's position.
  - Verified (Playwright, own server :2600 / client :5200, two tabs): both tabs
    show the other avatar and one own avatar (no ghost); `Nguyễn Văn An` renders with
    diacritics; no tag on the local player; A walking north was seen from B walking
    away with its tag following; tags have `pointer-events: none`. Temporary injection
    of 49 moving fake players, draw calls / triangles with the shadow pass:
    Super light 23 / 11.6k, Balanced 45 / 23.2k, Beautiful 62 / 23.3k (budgets
    80 and 150). 100 fps in headless Chromium (says nothing about real GPUs). Exactly
    12 tags in the DOM, long names end in an ellipsis. Injection removed.
  - `typecheck`, `lint`, `test` (204 tests) and `build` pass. `format:check` only
    flags stray `.playwright-mcp/*.yml` files.
  - Not checked by hand: the visible lag of about 0.1 s and the 12 Hz smoothness by eye
    (only the unit tests cover them; a background tab does not render), a respawn
    snap seen from the other tab, throttling tab A, walking away past 20 m to see
    the tag go, click-to-move under a tag (pointer events are off by construction),
    tags through walls (accepted for Phase 2).

- **Phase 2 — Spec 14 Presence, reconnect & room capacity**, units 2.7 and 2.8 implemented:
  - Shared: `RECONNECT_GRACE_SECONDS` 20.
  - Server: `ChurchRoom` `onDrop` (holds the player with `allowReconnection` for the grace
    window), `onReconnect` (resets the speed-check clock), `onLeave` (removes the player; it also
    runs when the window ends). `rooms/hallNumber.ts` (`lowestFreeHall`, + 6 tests), hall picked
    in `onCreate` with `matchMaker.query`, stored in `state.hall` and room metadata. `config.ts`
    `MAX_PLAYERS_PER_ROOM_OVERRIDE` (dev/test only, startup fails if set with
    `NODE_ENV=production`, checked by hand) and `config.MAX_PLAYERS_PER_ROOM`; `.env.example`
    documents it. Room tests: normal leave, reconnect inside the window keeps the same `Player`
    and position, drop with no return is removed after the window, two simultaneous leaves,
    hall numbers 1/2/reuse, capacity override and overflow into new halls
    (`ChurchRoom.halls.test.ts`, own port and server).
  - Client `net/`: `reconnect.ts` (+ 5 tests, delays 1 s, 2 s, 4 s from the grace window),
    `reconnectToken.ts` (+ 3 tests, sessionStorage), `ownSpawn.ts` (`readOwnPose`, `readHall`),
    `movementSender.pause()`, `connection.ts` (`attach`, `restoreAfterReconnect`,
    `resumeChurch`, `pagehide` leave). `connectionStore` gained `reconnecting`, `hall` and
    `connectionLost`. UI: the pill shows "Connected · Hall N", "Reconnecting…", "Connection lost"
    (as a live region); `JoinModal` stays hidden while reconnecting and the button reads "Rejoin"
    after a lost connection; `Player` accepts input while reconnecting.
  - `typecheck`, `lint`, `test` (232 tests) and `build` pass. `format:check` only flags the stray
    `.playwright-mcp/*.yml` files.
  - **Verified (Playwright, dev build, own server on :2610, capacity 2 for the full case):**
    - Room full: two tabs join Hall 1, the third lands in Hall 2. A freed hall number is reused.
    - Closing a tab removes the avatar for the other tab in 0.13 s (two runs).
    - Network off for about 1.5 s, then on: pill "Reconnecting…" then "Connected · Hall 1"; the
      other tab still saw one avatar for the player (no duplicate). Server log: `dropped` then
      `reconnected` with the same session id.
    - Offline past the retry budget: "Connection lost" and the modal ("Rejoin", name prefilled)
      after 7.4 s; the server removed the avatar for the other tab 20.1 s after the drop; Rejoin
      worked and the avatar appeared again.
    - Server stopped then restarted: "Reconnecting…", then "Connection lost" after 7.1 s; Rejoin
      joined the new room.
    - Resume after reload: with the `pagehide` leave blocked in the test page, a reload came back
      as the same session id (server `dropped` then `reconnected`), no join modal, token rotated.
      A garbage token falls back to the join modal and is cleared.
    - 6 tabs on a normal server (capacity 50): each saw the other 5 by name tag; closing one
      removed it for the rest. Draw calls with 5 remote avatars on Balanced: 45 calls, 2.7k
      triangles, 100 fps in headless Chromium (says nothing about real GPUs). Server process
      about 99 MB resident with 6 idle clients.
    - No console errors beyond Chrome's own "WebSocket connection failed" lines while the network
      was off, and the two known warnings.
  - **Not done (needs hardware or time):** the walk-through on 2 different devices over Wi-Fi;
    smoothness of interpolation by eye; upstream bandwidth not re-measured (0.7 KB/s from
    Spec 12, the send path is unchanged); server CPU with 5+ walking clients (idle only); draw
    calls and frame rate on Super light with 5+ real players (only Balanced read); killing a
    browser process in Task Manager (by construction it takes the drop path, 20 s grace, as
    seen with a socket drop); a leak check of repeated leave/rejoin; a full `npm ci` run.

- **Phase 3 — Spec 15 Moderation v1**, unit 3.1 implemented:
  - Shared: `CHAT_MAX_LENGTH` 200 (code points), `CHAT_RATE_LIMIT_PER_SECOND` 0.5,
    `CHAT_RATE_LIMIT_BURST` 5, `DUPLICATE_WINDOW_MS` 5000, `CHAT_SLOW_MODE_MAX_SECONDS` 60,
    `NAME_NOT_ALLOWED_MESSAGE` (`name_not_allowed`) in `api.ts`. `TODO(phase-3)` in `names.ts`
    replaced by a note that the filter runs on the server.
  - Server `services/moderation/`: `normalize.ts` (+ 14 tests), `textFilter.ts` (+ 14),
    `loadWordLists.ts` (+ 6), `chatGuard.ts` (+ 12), `wordlists/{en,vi,en.substring}.txt`;
    `services/moderation.ts` (the app-wide instance, logs the active languages only);
    `config.ts` `MODERATION_LANGUAGES`, `CHAT_SLOW_MODE_SECONDS`; `tsup.config.ts` copies the
    lists to `dist/wordlists`; `.env.example` documents both. `ChurchRoom.onAuth` filters the
    name after zod and refuses with `name_not_allowed`; `ChurchRoom.filterText` is the
    test injection point (3 room tests with a fake list). The log line holds the session id
    only, never the name.
  - Client: `net/joinError.ts` (+ 2 tests) maps the code to the fixed message; `connection.ts`
    uses it. The token is only cleared for `invalid_token`; `JoinModal` shows `errorMessage`
    and keeps the typed name (local state).
  - **Word lists: source and licence.** The shipped lists are a short **starter list written by
    hand** for this project (no third-party source, so no licence to record). They are not a
    complete list. **Before a public launch** they need replacing or extending with a vetted
    list (open question below). The Vietnamese starter holds only phrases and abbreviations,
    because matching ignores diacritics and a plain word such as "lon" would block the
    innocent "lớn".
  - **Decisions and deviations:**
    - Separator removal (`b.a.d`) only applies to a chain of 3+ single letters that share one
      separator character. The spec's wording ("between single letters") would glue a lone
      word like "x" or "a" onto the next word ("x b.a.d y" became "xbady").
    - Collapse of 3+ repeats to 2 follows the spec. So "fuuuck" is caught only when the listed
      word has a double letter; a single-letter stretch ("fuuuck") is not. A listed word with a
      double letter is caught when stretched.
    - The guard takes a client id string, not a `Client`, so it has no Colyseus import.
    - `retryAfterMs` is given for `slow_mode` only.
    - A refused name leaves an empty room to auto-dispose (test gotcha: keep one player in).
  - Verified: `typecheck`, `lint`, `test` (284 tests), `build` pass; `format:check` only flags
    stray `.playwright-mcp/*.yml` files. `MODERATION_LANGUAGES=xx` stops the server with
    `Moderation word list for "xx" not found: …`; the built server (`dist/index.js`) starts
    and logs `moderation active for languages: en, vi`; the client production bundle contains
    no word-list text (searched).
  - **Not checked by hand:** the browser join with a listed name (needs a dev list in
    `MODERATION_LANGUAGES`; covered by room tests and the `joinErrorMessage` test), 375 px
    layout of the new error line, and running the filter over a corpus of real chat.

- **Phase 3 — Spec 16 Chat & speech bubbles**, units 3.2, 3.3 and 3.4 implemented:
  - Shared: `MESSAGE.chat`, `chatMessage`, `chatRejected` with `chatMessageRequestSchema` (text up
    to `CHAT_MAX_LENGTH * 4`), `chatMessageSchema`, `chatRejectedSchema`, `CHAT_REJECTION_REASONS`
    (the guard's `ChatRejection` is now that shared type), `CHAT_REJECTION_REPLY_INTERVAL_MS` 1000.
  - Server: `ChurchRoom.handleChat` (thin), `chatGuard` field (injectable, for slow-mode tests),
    `services/chatDelivery.ts` (`deliverChat(clients, sender, payload, filter?)`, the Spec 17 seam,
    + 4 tests), `ChurchRoom.chat.test.ts` (9 tests). Log lines hold reason and session id only.
  - Client: `net/chatSender.ts` (`sendChat`, `setChatSend`), `connection.ts` receives both messages
    (zod-parse, then store) and clears the log on each new join, `stores/chatStore.ts`
    (messages cap 100, one notice, `panelOpen`, `unread`, `lastBySender` with a client `shownAt`),
    `settings/{chatSettings,isTypingTarget}.ts`, `ui/chat/{ChatPanel,ChatLog,ChatInput,chatText}`,
    `ui/hud/BottomLeft.tsx`, `game/remote/{SpeechBubble,SpeechBubbles,useNearbyRemoteIds}`
    (tags and bubbles share the selection), `game/player/localPosition.ts`.
  - **Decisions and deviations:**
    - Own messages never raise the unread count, and an own message clears the old notice.
    - The notice is one line (a newer one replaces it) and expires after 5 s (`CHAT_NOTICE_DURATION_MS`).
    - **Every** rejection reply shares one limiter (1 per second per client), not only `rate_limited`,
      because `empty` and `too_long` do not spend a rate-limit token.
    - Bubble expiry counts from the client arrival time (`shownAt`), not the server `at`, so clock
      skew cannot hide or prolong it. A bubble that leaves the nearby set and returns while fresh
      comes back and still expires on time.
    - Bubble gap above the name tag is 22 **pixels** (`BUBBLE_TAG_GAP_PX`), not meters, so it clears the
      tag at any camera distance. Bubble cap on every preset: 12 remote + 1 local = 13 DOM elements.
    - The key gate is `isTypingTarget(document.activeElement)` in the `Player` frame loop (also in the
      dev physics-debug hotkey). The camera rig reads no keyboard.
  - **Bandwidth (estimate, not measured on the wire):** a `chatMessage` is about 70 B of overhead
    plus the text: ~130 B for a 60-character line, ~300 B for the 200-character maximum. Each player
    can send 0.5 per second long run, so a 50-player room receiving at the cap is 25 messages/s per
    client: about 3 KB/s typical, 7.5 KB/s worst case. Plan §6 budget not re-checked here.
  - Verified (Playwright, own server :2620 / client :5220, two tabs): Enter opens the panel and
    focuses the input; the `wasd` text was typed into the box (the avatar position was not read, only the gate is in code); Esc blurs; the message reached both
    logs; `fuck` arrived as `****`; `<b>hi</b>` shown literally; a bubble above the sender in both
    tabs and gone after about 6 s; 8 quick messages: 4 delivered after the first, then the "too fast"
    line and no extra log lines; 375 px: collapsed 44 px button, sheet 351 px wide, input 16 px, no
    horizontal scroll. No console errors.
  - `typecheck`, `lint`, `test` (327 tests) and `build` pass; `format:check` only flags stray
    `.playwright-mcp/*.yml` files.
  - **Not checked by hand:** `<img onerror>` text, slow mode through a real server config, the
    unread badge counting, the "New messages" button, walking beyond 20 m and back, closing tab A
    (bubble goes by `removeSender`, covered by store test only), 12+ fake players for the bubble cap,
    frame rate on Super light with bubbles, screen reader announcement, wire-measured bandwidth.

- **Phase 3 — Spec 17 Mute & block**, units 3.5 and 3.6 implemented:
  - Shared: `blockList.ts` (`userKeySchema`, `blockEntrySchema`, `sanitizeBlockEntries`,
    `canReceiveChat`, `isHiddenBetween`, + tests), `MESSAGE.blockList` / `hiddenPlayers` with
    `blockListMessageSchema`, `hiddenPlayersSchema`; constants `BLOCK_LIST_MAX` 100,
    `BLOCK_LIST_STORAGE_KEY`, `BLOCK_LIST_MESSAGES_PER_SECOND` 1, `BLOCK_LIST_MESSAGES_BURST` 5.
  - Server: `Player.userKey`, `services/userKey.ts`, `services/blockLists.ts` (in memory, cleared on
    leave), `ChurchRoom` `blockList` handler (zod, rate limit), `syncHiddenPlayers`, `deliverChat`
    uses the recipient rule. `ChurchRoom.blocks.test.ts` (10 tests) covers mute, block, unblock,
    rejoin with a new session id, same guest in two sessions, bad/own/oversize lists, no resend when
    unchanged, rate limit, and that `hiddenPlayers` carries only `ids`. Logs hold no keys or names.
  - Client: `net/blockListStorage.ts`, `net/blockListSender.ts`, `stores/{blockList,hiddenPlayers,toast}Store`,
    `remotePlayersStore` (+ `userKey`, `ownUserKey`), `ui/components/Toast`, `ui/hud/{PeoplePanel,peopleRows}`,
    `ui/modals/SafetyTab`, hiding in `RemotePlayers`, `useNearbyRemoteIds` (hidden players take no tag or
    bubble slot), `RemoteNameTags`, `SpeechBubbles`.
  - **Decisions and deviations:**
    - **People rows use inline Mute/Block buttons**, not a Radix Popover/Dropdown menu (no popover
      dependency exists; buttons are simpler and keyboard friendly). The panel is a custom HUD
      popover / bottom sheet.
    - **`blockLists` API** is `join/set/forget/canReceiveChat/hiddenFor(sessionId)` keyed by session
      id (the spec's `hiddenFor(sessionId, players)` took the players; the store knows keys already).
    - **The first `blockList` after joining repeats a non-empty `hiddenPlayers`** even if unchanged: the
      join-time send may arrive before the client listens. The client always sends its list after join,
      even empty.
    - The envelope schema accepts up to 2 × the maximum entries as `unknown`; the server drops bad
      entries and truncates at 100 instead of refusing the whole message. Above 2 × is refused.
    - `blockListStore.setMode` returns false (toast "list is full") when a 101st person is added.
  - **Known properties and limits:** `userKey` is readable by everyone in the room (a pseudonym that
    lets others recognise the same guest across visits). Hidden players are still synced in
    `state.players` and hidden on the client only, so a modified client could show them. Muted
    players stay visible. Old chat lines from before a block stay in the log.
  - Verified (Playwright, own server :2630 / client :5230, two contexts): People lists Bob; Mute: Ann
    got nothing while Bob still saw his own line; Block asks "They won't see you and you won't see
    them. Block?"; after Block, Bob's People panel is empty and Ann's shows "Blocked / Unblock";
    localStorage holds the entry; after a reload of Ann the block still applied with no panel opened;
    Settings, Safety listed Bob with Unblock; Unblock restored chat and the row. `typecheck`, `lint`,
    `format:check`, `test` (380) and `build` pass.
  - **Not checked by hand:** avatars and tags vanishing visually (hiding is by code, not seen), the
    third tab in the browser (server test covers it), garbage in `church.blockList` in DevTools (unit
    test covers it), keyboard-only walk-through, 375 px layout of the sheet, draw calls with a hidden
    player, toast look, the Safety tab Esc/focus return.

- **Phase 3 - Spec 18 Report a player**, units 3.7 and 3.8 implemented:
  - **Prisma 7.10.1** (`prisma`, `@prisma/client`, `@prisma/adapter-pg`, pinned in the lockfile). npm's
    `latest` tag was 8.0.0-rc, so the last stable 7.10.1 was used. Prisma 7 setup: generator
    `prisma-client` with output `apps/server/src/generated/prisma` (git-ignored, ignored by eslint and
    prettier), `apps/server/prisma.config.ts` for the CLI, and a driver adapter (`PrismaPg`) in
    `services/db.ts`. The client is imported lazily, so a server or test without `DATABASE_URL` never
    loads it. `typecheck` and `build` run `prisma generate` first.
  - **Commands:** `docker compose up -d` (root `docker-compose.yml`, postgres 17, dev-only password,
    host port **5433**), set `DATABASE_URL=postgresql://church:church_dev_password@127.0.0.1:5433/church`
    in `apps/server/.env` (see `.env.example`), then `npm run db:migrate -w @church/server` (dev) or
    `db:deploy` (apply only). Use `127.0.0.1`, not `localhost` (it resolves to IPv6 on Windows). Port 5433
    because 5432 was already held by another project's container on the dev machine.
  - Migration `20261217075816_init_report` (never edit). Columns and indexes checked with psql.
  - Shared: `report.ts` (`REPORT_REASONS`, `REPORT_FAILURES`, excerpt schema), `MESSAGE.report` /
    `reportResult`, constants `CHAT_HISTORY_SIZE` 50, `REPORT_EXCERPT_MESSAGES` 10,
    `REPORT_EXCERPT_WINDOW_SECONDS` 300, `REPORT_LIMIT_COUNT` 3, `REPORT_LIMIT_WINDOW_SECONDS` 600,
    `REPORT_DUPLICATE_WINDOW_SECONDS` 600.
  - Server: `services/{db,chatHistory,reportStore,reportService,reports}.ts`, `config.ts` `DATABASE_URL`
    (required in production, checked), `ChurchRoom.handleReport`, history appended in `handleChat`.
    CI has a postgres service, `db:generate` and `db:deploy` steps; the Prisma integration test runs
    there (it skips without `DATABASE_URL`).
  - Client: `net/reportSender.ts`, `stores/reportStore.ts`, `ui/modals/{ReportModal,reportText,reportFocus}`,
    a Report button in each People row, `connection.ts` receives `reportResult`.
  - **Decisions and deviations:**
    - **Limits live in two places.** A per-session burst limiter in the room (3 per 10 min) and, in the
      app-wide service, per-**guest** rules (self, duplicate, 3 stored per 10 min) so a second tab, a
      rejoin or another hall cannot dodge them. Only stored reports count, and a slot is claimed before
      the write so two simultaneous reports cannot both pass. Counters are in memory: a restart resets them.
    - Check order in the service: `not_found`, `self`, `unavailable`, `duplicate`, `rate_limited`.
    - The excerpt is stored oldest first. The history keeps every delivered message, including ones a
      reporter had muted or blocked (it is the room's chat, not one person's view).
    - People rows keep inline buttons (Spec 17), so "Report" is a button, not a menu item.
    - Reasons are native radio inputs (no Radix radio dependency).
    - `duplicate` reads kindly in the UI (toast, modal closes).
  - Verified: `typecheck`, `lint`, `format:check`, `test` (411 tests without a database, 182 server tests
    including the Prisma test with one) and `build` pass. The built server logs `DATABASE_URL is not set`,
    `database not reachable` or `database connected` for no URL, a dead URL and the real one, and exits
    with `DATABASE_URL: is required in production`. Browser (Playwright, own server :2650): Ann reports
    Bob, Submit is disabled until a reason is chosen, the toast shows and the modal closes; the database
    holds exactly one row (reason, status open, hall 1, excerpt with Bob's line flagged `isTarget`);
    reporting Bob again shows the "already reported" toast. The server log has the reason and session id
    only. The client bundle has no Prisma code or database URL.
  - **Not checked by hand:** stopping the database mid-session (covered by service and room tests and the
    startup check), 375 px layout and 44 px radios, keyboard-only flow, a real word list masking the
    excerpt, a clean `npm ci` run, remote CI (no remote yet).
  - **Proposal for `docs/project-plan.md` (protected, not edited):** move "Prisma + PostgreSQL set up"
    from Phase 4 to Phase 3, noting that only `Report` exists after Phase 3 and Phase 4 and Phase 6 add
    the rest. Phase 6's `User` migration must link `Report.reporterGuestId` and `targetGuestId` to `User`.

- **Phase 3 - Spec 19 Emote wheel**, units 3.9 and 3.10 implemented:
  - Shared: `emotes.ts` (`EMOTES` wave, bow, pray, kneel; `EMOTE_MODE`; `EMOTE_DURATION_SECONDS` wave and
    bow 2.5 s; `isEmoteName`), `MESSAGE.emote` + `emoteMessageSchema` (client → server only; the state
    field is the broadcast), constants `EMOTE_CANCEL_DISTANCE` 0.3, `EMOTE_RATE_LIMIT_PER_SECOND` 2,
    `EMOTE_RATE_LIMIT_BURST` 3. `sit` is rejected by the schema: **sit moves to Phase 4**.
  - Server: `Player.emote` (`""` when none), `services/emoteRules.ts` (`nextEmote`, `shouldCancelOnMove`, pure),
    `ChurchRoom.handleEmote` (zod → limiter → player → rules → state + `this.clock.setTimeout`), cancel inside the
    accepted-move path only, timers and origins cleared on replace, toggle, cancel, `onLeave`, `onDispose`;
    `emoteDurations` field (tests use short ones) and `liveEmoteTimers` getter (test hook).
    `ChurchRoom.emote.test.ts` (15 tests, port 2575).
  - Client `net/`: `emoteSender.ts` (`sendEmote`, `setEmoteSend`), `ownEmote.ts` (own `Player.emote` into
    `playerStore.emote`, never optimistic; restarted after a reconnect), `remotePlayers.ts` mirrors `emote` and
    when it was first seen beside the buffers (not interpolated; `RemoteView`, returned by
    `sampleRemotePlayer` and `forEachRemotePose`).
  - Game: `avatarPose.ts` (`activeEmote`, `applyEmotePose`, `createAvatarPose`; `AvatarPose` gained `rollZ` and the
    hand box fields), `PlayerAvatar` (hand mesh, shown only while an emote needs it), `RemotePlayers` (third
    `instancedMesh` for hands, `visible = false` when nobody shows one).
  - UI: `ui/hud/{ActionBar,EmoteWheel,emoteWheelLayout}`, `@radix-ui/react-popover` 1.4.0 added (the spec's
    Popover; earlier specs had avoided a popover dependency). Lucide icons: Hand, ChevronsDown, HandHeart,
    ArrowDownToLine, Smile (the pinned 1.93.0 has no "praying hands" icon).
  - **Decisions and deviations:**
    - **`Player.emote` is separate from `Player.anim`.** The plan's draft `Player.anim` union put emotes inside
      `anim`; this design keeps `anim` as `idle | walk | run`, set only by validated `move`s (see
      `architecture.md`). The plan draft differs from this design.
    - **A timed emote sent again while it runs is ignored** (state and timer untouched). Restarting the server
      timer without a state change would leave the client's pose clock out of step with the server.
    - Kneel lowers the capsule by 40 % of its height as the spec says, so the lower part of the capsule sits
      below the floor: it reads as kneeling in the grey-box. Revisit with the real rig (Phase 5).
    - The Emote button uses `aria-disabled`, not `disabled`, so it keeps its focus ring (spec). Clicking it
      while disabled does nothing.
    - Between 640 and 1023 px the action bar steps right of the open chat panel instead of being centered;
      centered under 640 px and from 1024 px.
    - The local avatar draws its hand as an own mesh (hidden unless needed), so a *local* emote that shows a hand
      adds one more draw call than the remote instancing does.
  - **Measured (Playwright, dev build, own server :2660, dev meter, shadow pass included):** Balanced, one remote
    avatar: 45 calls with no emote, 47 while it waves or prays (the hand box: one main pass plus one shadow
    pass). **Super light (no shadows): 23 calls idle, 24 with the remote praying, +1** as budgeted; the
    third mesh is one draw call however many avatars show a hand, so the 12-fake-player injection was not
    done (see below).
  - Verified in the browser (two contexts so both views render): pray from the wheel shows on the other
    client (tilt and hands box); toggling pray again clears it; the other client's calls dropped back about 200 ms
    after A pressed a movement key (no flicker seen in the samples); wave lasted about 2.5 s and ended by itself;
    kneel then wave replaced the kneel; keyboard only: Tab/Enter opens with focus on Wave, arrows move round
    the ring, `Esc` closes and focus returns to Emote, key `4` and Enter pick; typing `1234` in the chat input
    opened nothing; the button read `aria-disabled=true` while walking and `false` after; closing A's tab
    mid-pray removed the avatar and its hand for B (47 to 41 calls); at 375 px the wheel is 264 px wide (wedges
    96 x 64, center 44), the Emote button at x 132 to 243 and the chat button at x 12 to 56 do not collide,
    no horizontal scroll. `typecheck`, `lint`, `test` (459 passed, 1 skipped; the room tests were made non-racy under parallel load) and `build` pass; `format:check`
    only flags `CLAUDE.md` and the stray `.playwright-mcp/*.yml` files.
  - **Not checked by hand:** 12 injected fake players all emoting and the frame rate on Super light (the draw-call
    count does not depend on the number of players; fps in headless Chromium says nothing about real GPUs);
    the look of bow and kneel by eye (only wave and pray were seen in screenshots; bow and kneel are covered by
    pose unit tests); the wheel on a real touch device; screen reader announcement; disconnected state (the
    button closes and disables by code, not seen).

- **Phase 3 - Spec 20 Avatar creator**, units 3.11 and 3.12 implemented:
  - Shared: `avatar.ts` (`BODY_PRESETS`, `OUTFIT_COLORS`, `DEFAULT_AVATAR`, `avatarSchema`, `bodyPresetFor`,
    `outfitColorFor`, `isBodyPresetId`, `isOutfitColorId`; + tests), `INVALID_AVATAR_MESSAGE` (`"invalid_avatar"`)
    in `api.ts`, `joinOptionsSchema.avatar` optional.
  - Server: `Player.bodyPreset` and `Player.outfitColor`, `onAuth` returns `{ guestId, name, avatar }` (default when
    none sent), `onJoin` writes the fields. `ChurchRoom.avatar.test.ts` (6 tests, port 2580): default when absent,
    valid avatar visible to a second client, unknown preset / color / non-object refused with no `Player`, a bad
    token still reads as `invalid_token` even with a bad avatar, extra properties dropped, same speed limit for
    child and man. The existing `client.auth` test now expects the avatar.
  - Client `net/`: `joinChurch(name, avatar)`, own avatar read from the own `Player` entry into `playerStore.avatar`
    (`readOwnAvatar`, pure, tested), `invalid_avatar` shown as a fixed friendly line and never clears the token,
    `remotePlayers.ts` carries `bodyPreset` and `outfitColor` in `RemoteView`.
  - Game: `avatarLook.ts` (`scaleFor`, `colorFor`, `colorIndexFor`, `feetOffsetY`; table lookups, no allocation per
    frame), `AvatarModel` (scaled capsule + nose, used by the local avatar and the preview), `RotatingAvatar`,
    `RemotePlayers` (per-instance color through `setColorAt`, written to a slot only when its palette index changes;
    the color buffer is created up front; per-instance scale; hand and lean stay unscaled).
  - UI: `JoinModal` renamed `AvatarCreatorModal`, `AvatarPreview` (second `<Canvas>`), `Swatch`, `RadioGroup` /
    `RadioCard`, `stores/avatarDraftStore.ts` (+ tests). `@radix-ui/react-radio-group` added (installed 1.5.5, range
    `^1.5.5`).
  - **Shipped values.** Presets (`heightScale` / `widthScale`): child 0.75 / 0.85, man 1.0 / 1.05, woman 0.95 / 0.9.
    Palette: terracotta `#C0705A`, gold `#D9A441`, olive `#8A9A5B`, forest `#4E7A5A`, sky `#6FA3CF`, indigo `#4A5E9A`,
    plum `#7D5A8C`, ivory `#EDE3CF`. Default: man + gold. Not yet tuned by eye in the real church scene (placeholder
    values from the spec).
  - **Decisions and deviations:**
    - **Field name:** `bodyPreset`, not the plan draft's `outfitPreset` (the plan's own text and the overview call it a
      body preset). The plan draft (§4.3) differs from this design.
    - **Invalid avatar vs. bad token:** `joinOptionsSchema` fails as a whole, so `onAuth` checks that every zod issue is
      on the `avatar` path and the token verifies before answering `invalid_avatar`; any other failure stays
      `invalid_token` (401).
    - **Scaling:** the body is scaled around the feet through a child group (local) or a per-instance matrix (remote); the
      nose scales with the body, so for a child it is slightly squashed (placeholder look). The emote lean, roll and hand
      box are applied unscaled, the same for local and remote. The name tag and speech bubble heights do not follow the
      preset (a child's tag floats a little high). Fixed in Spec 31: anchors follow the preset's head height.
    - **Preview lighting:** one directional light plus a weak ambient light (the spec says "one light"; with a single
      directional light the unlit side of the turning avatar goes black).
    - **Preview in the same file layout:** the Three.js part of the preview lives in `game/avatar/RotatingAvatar.tsx`
      so `ui/` imports no Three.js objects; `AvatarPreview` only holds the `<Canvas>` and the lights.
    - **Swatches** sit in a 4 × 2 grid (eight 44 px targets do not fit one row in 372 px).
    - **Presets and field labels** use the words "Body" and "Outfit color" (the spec names no group labels); the
      invalid-avatar line "That look can't be used. Please choose another." is new copy for a case only a modified
      client can reach.
  - **Preview decision (measured):** Playwright, Chromium, dev build, own context, *Super light*, DevTools CPU throttle 6×.
    World frame rate with the creator open: 58 to 80 fps (average about 68); after joining, creator closed: 52 to 78 fps
    (average about 69). No visible drop, so **the second canvas stays as it is; the `frameloop="demand"` fallback was not
    needed.** Unthrottled: 92 to 100 fps open. Software-rendered headless Chromium says little about a real phone GPU:
    check on a real device (below).
  - Verified in the browser: two separate browser contexts joined as Ann (child, indigo) and Bob (woman, terracotta);
    each view shows the other's height, width and color and its own, feet on the floor, nose visible; draw calls 44 to
    45 and triangles about 1.3k, the same as the Spec 19 numbers (Balanced, one remote avatar). Creator: preview
    follows a change at once; the canvas count is 2 with the creator open and 1 after joining; Esc does not close it;
    an empty name shows "Name must be at least 2 characters". Arrow keys move through presets and swatches when the
    key is held a moment (Radix selects on focus while the key is down; Playwright's instant press only moved focus);
    swatches are named by their color (`aria-label`); the selected item shows a check. 375 × 667: the modal fits
    (scroll height equals client height), no horizontal scroll, name input 16 px, swatches 44 × 44, preset cards
    71 px tall, button 327 × 44 ending at y 607. `typecheck`, `lint`, `test` (491 passed, 1 skipped) and `build` pass;
    `format:check` only flags `CLAUDE.md` and the stray `.playwright-mcp` files.
  - **Not checked by hand:** closing and rejoining many times with the WebGL context count and heap measured (the
    canvas is removed on close and r3f releases its context, but a loop of 10+ cycles was not run); a screen reader
    reading the swatches; the creator and the preview on a real phone; the "can't be used" and Retry paths through the
    new modal (their code is unchanged, the unit tests pass); a check of a child avatar walking through the nave
    doorway and stopping at a wall (the collider is the same capsule for every preset, so this follows from the code);
    colors tuned by eye in the nave and the garden; the SDK-script join with a bad id (covered by the room tests); the
    existing dev server on :2567 and :5173 was another process, reused as it hot-reloads the code.
- **Phase 3 - Spec 21 Avatar persistence**, unit 3.13 implemented (unit 3.14, phase verification, **not done**):
  - `AVATAR_STORAGE_KEY = "church.avatar"` in `shared`. `net/avatarChoice.ts` (`readSavedAvatar`, `saveAvatar`,
    `clearSavedAvatar`) stores `{ v: 1, bodyPreset, outfitColor }`. Each field is checked on its own (a stale color keeps
    a valid body and the other way round). Wrong version, bad JSON, a missing key or a throwing storage give
    `DEFAULT_AVATAR`; a failed save does one `console.warn`. Tests cover all of these.
  - `avatarDraftStore` starts from the saved choice; `reset()` reads it again; new `setAvatar()`. The creator calls
    `reset()` when it opens (an effect on the open flag), so a failed join and Retry keep the edit.
  - `connection.ts`: `saveAvatar(avatar)` runs only after a successful join. On `invalid_avatar` it clears the saved
    choice and puts the draft back to the default, so there is no loop of refused joins.
  - **Decision:** the refused-avatar reset sits in `connection.ts` (beside the error handling) instead of in
    `AvatarCreatorModal.tsx`; the effect is the same and the modal stays free of join logic.
  - Checks: `typecheck`, `lint`, `test` (501 passed, 1 skipped) and `build` pass; `format:check` only flags
    `CLAUDE.md` and the stray `.playwright-mcp` files.
  - **Not checked by hand:** the browser steps of unit 3.13 (child + forest across a reload, DevTools edits of
    `church.avatar`, two profiles, closing the creator after an edit) and all of unit 3.14 (two-player walk-through,
    word-list categories, report row in the database, mute/block with three tabs, rate limit and slow mode, bandwidth,
    performance numbers, server cleanup, accessibility, text safety, clean `npm ci` and Prisma migration).
  - **Unit 3.14 doc updates done (2026-12-17):** `architecture.md` (localStorage keys and the avatar record rules,
    server config keys, message list; the other Phase 3 items were already there from Specs 15-20),
    `ui-context.md` (repaired to UTF-8: the `·` and `…` of the status pill had been saved as single legacy bytes
    `0xB7` and `0x85`; the creator now notes the saved look), `code-standards.md` (never log user text; localStorage
    is untrusted), `project-overview.md` (emote list, preset and palette, word-list languages).
  - **Proposed changes to `docs/project-plan.md` (protected, not made):** (1) tick the Phase 3 checkboxes once the 3.14
    checks pass; (2) move "Prisma + PostgreSQL set up" from Phase 4 to Phase 3 (done in Spec 18, `Report` only);
    (3) move **sit** out of the Phase 3 emote list into Phase 4 (it needs seats); (4) rename `outfitPreset` to
    `bodyPreset` in the §4.3 `Player` draft and add `outfitColor`, `userKey` and `emote`; (5) §4.4: note that
    `Report` ids are plain guest id strings with no foreign key until Phase 6.
- **Spec 22 — Interaction system (units 4.1–4.2), implemented 2026-12-17.**
  - **Shared:** `shared/src/furniture.ts` (layout, reach constants, `candleSlotLocal`), `shared/src/interactables.ts`
    (`INTERACTABLE_KINDS`, `Interactable`, `INTERACTABLES`, `interactableById`, `distanceToInteractable`) and
    `INTERACT_SERVER_SLACK = 1.0` in `constants.ts`. No new server message.
  - **Final layout numbers (design values, tuned by reading the geometry plus a short walk; re-tune by walking):**
    16 nave pews (`pew:nave-L1..L8`, `R1..R8`), 6 seats each (3.3 x 0.6 m), centers at x = ±4, rows from z = -24 every
    2.2 m (8 rows), facing north; the aisle between pews is 4.7 m wide (rule: at least 3 m). 7 benches of 2 seats
    (1.1 x 0.5 m): `bench:courtyard-1` at (-9, 9) and `bench:garden-1..6`. One candle stand `stand:chapel-1` at
    (19.5, -34) facing the nave door, 3.0 x 0.8 m, with 12 slots `slot:chapel-1-01..12` (two rows of six, 0.5 m apart).
    `wall:prayer` at (-13, 0), 5 m wide, facing east. `board:welcome` at (5, -12.5), 2 m wide, facing south, beside the
    church doorway. Reach: pews, benches, boards 1.5 m; slots 1.2 m. Every box is at least 1 m inside its area and at
    least 1 m from every doorway opening (tests in `furniture.test.ts`).
  - **Prayer wall position decision (open question, default used):** the courtyard's west side, facing east into the
    courtyard. The plan gives no place. One object in `furniture.ts` (`PRAYER_WALL`) to move.
  - **Client:** `pickInteractable` (hysteresis 0.3 m to switch, 0.2 m past reach to release; per-area candidate lists with
    neighbours), `useNearestInteractable` (100 ms timer, mounted in `World`), `stores/interactionStore`, `ui/hud/`
    `InteractionPrompt`, `interactionActions` (registry), `useInteractKey` (`E`, mounted in `App`), `useBlockInteraction`
    (used by `Modal` and the emote wheel), the Interact button in `ActionBar`, `settings/interactionLabels.ts` and
    `INTERACT_KEY`. `game/interactables/Furniture.tsx` draws every part as **one instanced box mesh** (per-instance
    color, matrices written once, nothing per frame; raw `instancedMesh` instead of drei `<Instances>` to avoid its
    per-frame matrix loop) plus one cuboid collider per footprint in one fixed body.
  - **Registry additions beyond the spec:** `registerInteractionAction` returns an unregister function;
    `notifyInteractionActionsChanged()` lets a kind tell the timer that availability changed (the timer also re-runs on
    connection and blocker changes, so the prompt does not linger for up to 100 ms).
  - **Not done here on purpose:** the "seated" gate (Spec 23 adds it, there is no sit state yet); no action is registered
    (Specs 23, 25, 26, 27 register theirs), so **no prompt shows in the real app yet**.
  - **Checked by hand (dev server, Playwright, temporary dev handlers registered from the console, none left in code):** the
    welcome-board prompt shows at about 1.4 m ("E Read the verse") and the pew prompt ("E Sit") when walking up; `E`, a
    click on the prompt and a click on the Interact button each logged the id once; held `E` did not repeat; `E` typed into
    the chat box inserted the letter and triggered nothing; the settings modal and the emote wheel hid the prompt
    (`blocked` went to 1 and back to 0); a simulated `reconnecting` status hid it; furniture blocks the player (board
    and pew colliders stopped the avatar at the expected distance); at 375 px the prompt (y 555–599) sits above the bar
    (y 611–655) and the bar (x 86–289) is clear of the chat button (x 12–56 collapsed). No console errors.
  - **Not checked by hand:** the doorways and the chapel by walking (the layout tests prove 1 m clearance), a real server
    stop, the 12-avatar and 5-tab cases, a swaying walk on a range edge (covered by a unit test), touch devices.
  - **Draw calls:** the furniture is one instanced mesh, so by construction **+1 draw call and +1 in the shadow pass (+2 on
    Balanced and Beautiful, +1 on Super light where shadows are off)**, inside the +8 and +4 budgets. Observed in the dev
    stats overlay on the default preset: 43 calls / 2402 tris at the spawn, 39 calls / 2354 tris in the nave. **No
    before/after comparison and no Super light or Beautiful reading were taken: do this with Spec 28.**
  - **Doc updates:** `architecture.md` (Interactables entry), `ui-context.md` (prompt, Interact button).
  - **Checks:** `npm test`, `typecheck`, `lint`, `format:check` and `build` pass.

- **Spec 23 — Sit (units 4.3–4.4), implemented 2026-12-17.**
  - **Shared:** `seats.ts` (`SEATS`, `seatsOfFurniture`, `seatById`, `seatId`), the messages `sit` (strict `{ furnitureId }`),
    `stand` (strict `{}`) and `sitRejected { furnitureId, reason }` (`full`, `too_far`, `unknown`, `already_seated`), and
    `SEAT_REACH` 2.0, `SEAT_RELEASE_DISTANCE` 0.6, `SEAT_EXIT_DISTANCE` 1.0, `SIT_RATE_LIMIT_PER_SECOND` 2 / `_BURST` 3.
    `furniture.ts` now exports `SEAT_WIDTH` (0.55) and `SEAT_SURFACE_HEIGHT` (0.45); `furnitureParts.ts` uses the latter, so
    the drawn pew and the seat's feet height cannot drift apart. Seat counts follow the furniture width (6 per pew, 2 per bench).
  - **Server:** `Player.seatId`, `ChurchState.seats`, `services/seatAssignment.ts` (pure: `assignSeat`, `shouldReleaseOnMove`),
    `services/seatService.ts` (the only writer of `seats` and `seatId`), `ChurchRoom.handleSit` / `handleStand` / `placePlayer`,
    release in the accepted-move path, `onLeave` and `onDispose`, `emote` ignored while seated. `handleSit` and `handleStand`
    share one limiter. Seat pose and exit pose are both written to `Player`, made the last accepted pose and sent as
    `positionCorrection`; `anim` is set to `idle` in both.
  - **Decisions made while building (not in the spec text):**
    - **A full pew answers `full` even to a far player;** `too_far` is judged against the nearest **free** seat. A player at the end of
      a 6-seat pew whose near seats are taken can get `too_far` while the prompt (box reach 1.5 m) still says Sit. Acceptable; the toast
      says to come closer.
    - **`seatId` stays out of `anim`** (the plan's draft lists `sit` in the `anim` union): `anim` is written only by validated `move`s,
      as for `emote` (Spec 19). Seated is `Player.seatId !== ""`.
    - **How the local body is held while seated: a fixed Rapier body.** `Player.tsx` places the capsule at the seat pose (the Spec 12
      teleport, `teleportBody`) and calls `body.setBodyType(Fixed)`; on release it goes back to `Dynamic` and the server's exit
      `positionCorrection` moves it. Why: a fixed body ignores gravity and forces and does not collide with the pew's fixed collider, so
      it needs no change to the Spec 22 collider (the spec says to keep it) and nothing fights. `setEnabled(false)` was not used because a
      disabled body drops out of the simulation, which `ecctrl` and the camera read from. The enum values (0 dynamic, 1 fixed) are
      constants in `Player.tsx` because `@dimforge/rapier3d-compat` is not a direct dependency. Input is zeroed while seated.
    - **Walking off:** a movement key or a click on the ground while seated sends `stand` (at most every 600 ms) and the key keeps
      walking once the exit correction arrives. A click target is cleared by that teleport, so a click while seated only stands you up.
    - **Race found while designing, fixed:** a `move` still in flight when `sit` is granted would be read as walking off (it is at
      least 0.6 m from the seat) and free the seat at once. So `sit` calls `pauseLocalSends` first; the seat's `positionCorrection`
      restarts sends, a refusal calls `resumeLocalSends`, and a 1 s timeout covers a `sit` the server dropped silently (rate limit,
      bad payload). `MovementSender` got a `resume()`.
    - **No move while seated:** `MovementBroadcaster` skips `sendLocalPose` while `seatId` is set.
    - **The Interact button becomes the Stand button while seated** (the spec lists "Emote, Interact and Stand" at 375 px; here they
      are never all shown at once, so the bar is as wide as before). The prompt target while seated is the pew or bench you sit in
      (set directly by `useNearestInteractable`, no picking), whose verb is "Stand" and whose `run` sends `stand`.
    - **Where the Sit action is registered:** `ui/hud/sitAction.ts` (`registerSitAction`, mounted by `useSitAction` in `App`), not inside
      `interactionActions.ts`, which stays the generic registry (same pattern the later specs will use).
    - **Seated pose:** `avatarPose.applySeatedPose`: `scaleY` 0.55 about the feet (`y` moves the center down by half the lost height),
      5° tilt back, no bob, no emote, no hand; `AvatarPose` gained `scaleY`. Local: `group.scale.y`; remote: `dummy.scale.y` before the
      body matrix, so the draw-call count is unchanged (still 3 instanced meshes, the hand mesh hidden when nobody shows a hand).
    - **A remote avatar's seated flag is not interpolated** (same as emotes), so for up to the 100 ms interpolation delay a remote
      avatar can be drawn squashed at its old spot just before it appears at the seat. Not visible in the check below; revisit with the
      real rig in Phase 5.
  - **Race evidence (success criterion 6):** room test with 20 clients sending `sit` for one 6-seat pew at once leaves exactly 6 seated
    and 14 `full`, no duplicate. `npm run stress:seats --workspace apps/server` (in-process server on port 2596) ran 20 clients x 100
    runs and 50 clients x 100 runs: **0 duplicate seats, 0 runs with a wrong seated/refused total**. Seat service: 800 random
    operations keep "every taken seat has one owner and every owner one seat".
  - **Checked by hand (headless Chrome through Playwright, software GL at 7 to 14 fps, against the running dev server; temporary scripts
    were kept outside the repo):** two tabs walked into the nave to `pew:nave-L1`. Prompt "E Sit" appeared, `E` seated A at
    `seat:pew:nave-L1:1` (state pose x -3.72, y 0.45, z -24, facing north), B pressed `E` and got `:2` (a different seat), and the
    observer client saw both in `state.seats`. While seated the Emote button was `aria-disabled`, the prompt and the bar said Stand.
    Holding `S`/`W` stood A up cleanly (seat free in the same moment, A at the exit point and walking on), the Stand button stood B at the
    exit point (x -3.72, z -25), the freed seat could be taken again, and **closing A's tab while seated freed the seat at once**. No
    console errors in either tab. At 375 px the seated bar is Emote x 75 to 185 and Stand x 193 to 300, clear of the chat button (12 to 56).
  - **Not checked by hand:** the "full" toast in the browser (the server answers `full` in a room test, the client maps it to the toast),
    a bench in the garden, a third tab, a real network drop while seated (tested at room level only), a touch device, the 12 fake seated
    avatars and the frame-rate comparison on Super light (**do with Spec 28**, together with the draw-call readings). Draw calls seen in the
    stats overlay on the default preset: 44 calls / 2822 tris standing near the pews, 43 calls seated (no hand mesh), so no extra call.
  - **Doc updates:** `architecture.md` (Sit entry, room state, message lists), `ui-context.md` (action bar, prompt, sit refusals).
  - **Checks:** `npm run typecheck`, `lint`, `format:check` (only `CLAUDE.md` and two `.playwright-mcp` files, which this spec did not
    touch, are reported), `test` (617 passed, 1 skipped) and `build` pass.
- **Spec 24 — Database tables and seed data (units 4.5–4.6), implemented 2026-12-18.**
  - **Migration:** `20261218000000_add_phase4_tables` (`Candle`, `PrayerRequest`, `PrayerAck`, `DailyVerse`). Its SQL was generated by
    `prisma migrate diff` (old schema to new, no database needed) and saved unedited, because Docker was not running when the schema
    was written; applied afterwards with `migrate deploy` on the dev database that already held `Report` (untouched). Checked with
    `psql`: `timestamptz(3)` columns, the three `Candle` indexes, `PrayerAck` primary key `(requestId, guestId)` with `ON DELETE
    CASCADE`, `DailyVerse` unique `(language, position)`.
  - **Commands (start, migrate, seed):** `docker compose up -d`, then `npm run db:deploy -w @church/server` (or `db:migrate` when
    changing the schema), then `npm run db:seed -w @church/server`. `DATABASE_URL` as in `.env.example`.
  - **Seed:** `prisma/seed.ts` via `prisma.config.ts` (`migrations.seed`), idempotent upsert on `(language, position)` in one transaction,
    logs counts only. Verses come from `prisma/seed-data/verses.json` (or `SEED_VERSES_FILE`), validated by `services/seedVerses.ts`
    (never throws on bad JSON). No file: dev placeholder rows (`TEST 0:n`, "Not scripture"); `NODE_ENV=production` without a file fails.
    **The placeholder verses must never reach production.** The file `verses.json` is **not created**: the user provides it.
  - **Tests:** `seedVerses.test.ts` (10), `phase4Tables.prisma.test.ts` (defaults, duplicate ack, cascade, duplicate verse; seeded-row
    count when `SEED_VERSES_FILE` is set), `services/testDb.ts` (per-run id prefix, removes only its own rows). CI seeds twice with
    `prisma/seed-fixtures/verses.ci.json` (language `tst`) after `db:deploy`.
  - **Checked:** seed twice leaves the same count; production with no file fails and writes nothing; a file with a duplicate reference
    fails and writes nothing; fixture seeded twice gives 3 rows once; `npm test` (with and without `DATABASE_URL`), `typecheck`, `lint`, `build`
    pass; `format:check` reports only `CLAUDE.md` and two `.playwright-mcp` files (not touched). No Prisma code in the client bundle.
    Remote CI not yet run. Not run: the seed with a real `verses.json` (does not exist yet).
  - **Proposal for `docs/project-plan.md` (protected, not edited):** §4.4 `DailyVerse` has `position` instead of `date`.
  - **Doc updates:** `architecture.md` Storage Model.
- **Spec 25 — Candle stand (units 4.7–4.9), implemented 2026-12-18.**
  - **Shared:** `candles.ts` (constants: 24 h, 140 chars, 3 per guest, 0.2/s burst 2, 30 s tick; `CANDLE_FAILURES`;
    `lightCandleSchema`, strict, private by default), `MESSAGE.lightCandle` and `candleResult`.
  - **Server:** `candleStore.ts` (interface, Prisma, in-memory), `candleService.ts` (claim before write, write before
    publish, per-guest limit over the registry, prune, subscribe, `ready` with a 30 s retry), `candles.ts` (app-wide
    instance), `schema/Candle.ts`, `ChurchState.candles`, `ChurchRoom.handleLightCandle`, `attachCandles` (load with
    3 s timeout, subscribe, `this.clock` tick, reconcile, detach in `onDispose`). The `Candle` table has no `ownerKey`
    column: the service derives it from `ownerGuestId` with `deriveUserKey`.
  - **Client:** `stores/candleStore.ts`, `net/candleSender.ts`, `net/candles.ts` (add/remove events, zod-checked, started in
    `attach` and after a reconnect), `game/interactables/Candles.tsx` (+ `candleLayout.ts`: 3 instanced meshes, Super light
    no glow/flicker, Balanced glow + flicker, Beautiful one point light scaled by count), `ui/hud/candleAction.ts`,
    `CandleModal`, `CandleReadCard`, `candleText.ts`.
  - **Deviation:** the action is registered in `ui/hud/candleAction.ts` (same pattern as `sitAction.ts`), not inside
    `interactionActions.ts`. The modal does not return focus to the Interact button (it unmounts while a modal is open);
    focus goes back to the page.
  - **Tests:** shared (schema, slots, messages), service (27: limits, simultaneous claim, failed write, expiry boundary,
    restart, load retry), Prisma store test, room tests (15: other hall, private text in no state/message, masking,
    limits, range, flood, no database, expiry in every room, restart, dispose leaves nothing), client store/net/text/layout.
    `npm test` (with `DATABASE_URL`) 706 passed, 1 skipped; `typecheck`, `lint`, `build` pass; `format:check` reports only
    `CLAUDE.md` and two `.playwright-mcp` files (not touched).
  - **Checked by hand:** a throwaway script lit a candle on the real Postgres, started a second service ("restart") and got the
    same candle back; the row had the masked text, `timestamptz` times 24 h apart. The client loads with no console errors.
  - **Not checked by hand (do with Spec 28 verification):** two browser tabs at the stand (walking, the prompt, the modal at
    375 px, keyboard-only use, `<b>x</b>` as literal text, mute hiding the text), draw calls and frame rate on the three
    presets with 12 candles (the design is +3 calls and no per-candle lights, **not measured**), a real server restart with
    clients attached, the glow look. Remote CI not yet run.
  - **Doc updates:** `architecture.md` (Candles entry, message lists), `ui-context.md` (candle modal and card).
  - **Open questions:** candle limit per guest (3 is a guess), world-wide vs per hall (world-wide built), can the owner read
    their private intention back (no), and what happens when all 12 slots stay full for long. Housekeeping: expired rows are
    never deleted. One process only (see architecture).

- **Spec 26 — Prayer wall (units 4.10–4.12), implemented 2026-12-18.**
  - **Shared:** `prayerWall.ts` (paths, limits, statuses, `postPrayerRequestSchema` strict, list query, item and response schemas),
    `API_ERROR_CODE` gained `UNAUTHORIZED`, `VALIDATION_ERROR`, `OWN_REQUEST`, `UNAVAILABLE`.
  - **Server:** `api/requireGuest.ts`, `api/prayerWall.ts` (4 routes, per-IP limiter), `services/prayerStore.ts` (interface, Prisma,
    in-memory), `prayerService.ts`, `prayerWall.ts` (app-wide instance), `app.ts` mounts the router and now has a JSON error handler.
    Pray is one transaction (`createMany skipDuplicates` + SQL increment).
  - **Client:** `net/prayerApi.ts` (`request` exported from `net/api.ts`), `stores/prayerWallStore.ts` (ticketed loads, no duplicates
    when a refresh overlaps a post), `PrayerWallModal`, `PrayerRequestCard`, `prayerText.ts`, `ui/hud/prayerWallAction.ts`. The shared
    `Modal` got a `size="wide"` option.
  - **Deviations:** the action is registered in `ui/hud/prayerWallAction.ts` (same pattern as `candleAction.ts`), not inside
    `interactionActions.ts`. Whitespace is collapsed (also line breaks) as the spec says, so a request is one paragraph; `pre-wrap` is still set.
  - **Checked:** `npm test` (with `DATABASE_URL`) 807 passed, 1 skipped; `typecheck`, `lint`, `build` pass; `format:check` reports only
    `CLAUDE.md` and `.playwright-mcp` files (not touched). Prisma test (8) passes on the local Postgres, including 50 guests praying at
    once = 50 acks and counter 50, one guest 20 times = 1, cascade on delete. `curl` with three guests followed the 4.10/4.11 script
    (mask and hold, 409, 404, 429 interval, counts 1 then 2, delete); logs hold no request text. In a real browser (5173 to 2599) the
    CORS preflight with `Authorization` passed with no change to `cors()`, a post appeared as "Yours", `<b>x</b>` showed literally, and at
    375 px the modal was a full sheet with a 16 px field, 44 px buttons and no horizontal scroll. No console errors.
  - **Not checked by hand:** two real profiles walking to the wall (the modal was opened through the store), the fourth post in a day
    through the UI (covered by tests), keyboard-only pass and Esc, no-database message in the UI, server restart with the UI open.
    The check left two test requests in the local dev database. Remote CI not yet run.
  - **Doc updates:** `architecture.md` (Prayer wall entry), `ui-context.md` (prayer wall modal).
  - **Open questions:** all seven are in the Phase 4 list above (author name, live notification, retention, held requests, guest posting,
    moderator queue location).

- **Spec 27 � Daily verse (units 4.13�4.14), implemented 2026-12-18.**
  - **Shared:** `verse.ts` (`VERSE_PATH`, `DEFAULT_VERSE_LANGUAGE`, `verseIndexFor`, `utcDayNumber`, `utcDateString`, query and
    response schemas, 60/min/IP limit) + tests (wrap, one verse, never negative, changes exactly at UTC midnight).
  - **Server:** `services/verseStore.ts` (interface, Prisma read ordered by `position`, in-memory), `verseService.ts` (list cache,
    10-minute refresh, last good copy kept on a failed read with a 30 s retry, language fallback, injected clock, no text in logs),
    `verses.ts` (app-wide instance), `api/verse.ts` (public route, per-IP limiter), mounted in `app.ts`.
  - **Client:** `net/verseApi.ts` (`ensureTodaysVerse`, also called after a join), `stores/verseStore.ts`, `ui/hud/verseAction.ts`
    (registers `welcomeBoard`), `ui/modals/VerseCard.tsx` + `verseText.ts`, mounted in `App.tsx`.
  - **Deviations:** the action lives in `ui/hud/verseAction.ts` (same pattern as the candle and prayer wall actions). The card's
    "Today's verse" label is the shared `Modal` title (serif, like every modal) rather than a separate small sans label; focus
    lands on the Modal's corner Close button (first focusable), and the bottom Close button is also there. Focus is not returned to
    the Interact button (same as the other modals). A failed read keeps the old list and retries after 30 s, not on every request.
  - **Checked:** `npm test` 834 passed, 17 skipped (Prisma tests need `DATABASE_URL`, which was not set in this run, so
    `verseStore.prisma.test.ts` was **not run**); `typecheck`, `lint`, `build` pass; `format:check` reports only `CLAUDE.md` and
    `.playwright-mcp` files (not touched).
  - **Not checked by hand:** `curl` against a seeded database, the Prisma store test, walking to the board in a browser (prompt,
    `E`, `Esc`), two tabs, a day change in a dev setup, the database stopped, a verse containing `<` and `&` in the UI, the 375 px
    layout, keyboard-only use. **The real `verses.json` has not arrived**: it still has to be requested from the user (no scripture
    is written by the assistant), and three consecutive days should be read for sense when it does. Remote CI not yet run.
  - **Doc updates:** `architecture.md` (Daily verse entry), `ui-context.md` (verse card).
  - **Open questions:** translation and licence, languages at launch, UTC versus local day, how many verses before launch (all in
    the Phase 4 list above).

- **Spec 28 — Ambient audio and Phase 4 verification (units 4.15–4.17), implemented and run 2026-12-18.**
  - **Shared:** `AUDIO_STORAGE_KEY`, `CANDLE_CRACKLE_RADIUS` (8 m).
  - **Client:** `settings/audioSettings.ts` (defaults 0.8/0.5/0.8, field-by-field zod read, never throws, `finalGain`), `stores/audioStore.ts`
    (saved 300 ms after the last change), `game/audio/` (`synth.ts`, `audioManifest.ts`, `audioEngine.ts` on Howler, `footstepSchedule.ts`,
    `crackleGain.ts`, `areaHysteresis.ts`, `directorRules.ts`, `activeEngine.ts`, `AudioDirector.tsx` mounted in `World`),
    `ui/modals/AudioTab.tsx` and the Audio tab in `SettingsModal`. Packages (exact): `howler` 2.2.4, `@types/howler` 2.2.13,
    `@radix-ui/react-slider` 1.7.1.
  - **Sounds:** all synthesized placeholders (pad per area, 2 footsteps per surface, crackle). No audio file was added and
    `public/assets/**` is untouched. They are not music: no tune or hymn was written.
  - **Bundle:** Howler is about 36 kB minified, 9.7 kB gzip; the slider about 5 kB gzip. Main JS is 2,105 kB gzip in total.
  - **Deviations:** the spec says `playerStore.anim`; the real field is `animation`. Music cues are `music:<area>`. A hidden tab uses Howler's
    global mute while "Mute all" is gain 0, so the two cannot undo each other. A music sample after a slider release only plays when no area
    music is on (the live music already shows the level).
  - **Audio checked in a real Chromium (not listened to):** after the join click 6 Howler sounds exist, the context is `running`; with the
    defaults the chapel pad plays at 0.28 in the courtyard (0.8 x 0.5 x 0.7); at 0.7 m from the lit candles the crackle loop played at 0.162
    (= 0.4 x 0.8 x 0.6 x (1 - 0.7/8)^2 for that run's settings) and was off far away; "Mute all" set the music to 0 and wrote
    `church.audio`. Not checked: hearing it, the doorway cross-fade by ear, a background tab, garbage in `church.audio`, stopping the server
    with the page open. One oddity, not reproduced: during the long browser session `church.audio` once held master 0.4 and music 0 that I
    never set on purpose; pressing game keys with the settings modal open did not change it afterwards.

- **Phase 4 verification (Spec 28 unit 4.17), run 2026-12-18.** Server on port 2610 against a throwaway Postgres database, script
  clients over the real Colyseus SDK (tokens minted with the dev secret), one real Chromium for the UI. The two-browser variant of task 1
  was **not** done: the two players of the "done when" run were script clients, because both browser tabs would share one guest token.
  1. **Phase "done when" (script A, B + 4 fillers + a late client), with a restart:** A and B got different seats (`...nave-L1:2` and `:3`);
     the pew's 6 seats were all different; the late client got `sitRejected: full`; B saw A seated. A lit a public candle and B a private
     one; B saw A's text and A saw B's candle with no text. The server process was **killed and started again**: two new clients saw both
     candles with the same ids, text and `expiresAt`. A posted a prayer request; B saw it and prayed (`added: true`, count 1); praying again
     did not count twice (`added: false`); A read count 1 with `mine: true` after the restart too. **All passed.**
  2. **Races:** 20 and 50 clients sat at once on 4 pews: no duplicate seats (20 of 20 seated; 24 of 50 seated, 26 told full, equal to the free
     seats). Two clients lighting one slot at once: `{ok:true}` and `{ok:false, reason:"slot_taken"}`. 50 simultaneous prayers over HTTP:
     29 acks, 21 got `429` from the per-IP limit of 30 writes a minute, counter 29 = acks. (The 50-at-the-database case is the Prisma test.)
  3. **Expiry:** the live candle's `expiresAt` was 24.000 h ahead; a shared test now fixes `CANDLE_LIFETIME_HOURS` at 24. The going-out
     itself is covered by the service and room tests with a fake clock (including a second hall). **A dev run with a short lifetime was not
     done** (there is no such switch and none was added).
  4. **Privacy and text:** a private intention was searched in the raw bytes of two clients' whole sessions (17,754 bytes): not found. `<img
     src=x onerror=alert(1)>` as a candle intention (stored, public) and as a prayer request showed as literal text in the wall modal: 0
     `<img>` elements, no `alert` dialog. As a **name** it cannot be entered at all (names allow letters, digits, space and `- _ ' .`), so
     "literal" does not apply. The server logs of the whole run (about 900 lines) hold none of the names, intentions or request texts.
     Muted and blocked owners' candle text is covered by `candleStore.test.ts`, **not tried live**.
  5. **Numbers** (Chromium, vsync-capped at 100 fps, `Emulation.setCPUThrottlingRate` 6x, a PC and not a phone; the dev pill's draw calls and
     triangles):
     | spot | Super light | Balanced | Beautiful |
     |---|---|---|---|
     | courtyard (at the prayer wall, welcome board in view) | 26 calls, 1,526 tris, 60 fps at 6x | 50, 2,962, 55 fps | 67, 2,979, 42 fps |
     | nave, 44 avatars seated | 23, 11,438, 59 fps | 47, 22,690, 44 fps | 64, 22,707, 35 fps |
     | chapel, 10 candles lit, standing at the stand | 18, 11,378, 80 fps | 42, 22,630, 59 fps | 59, 22,647, 51 fps |
     Only 10 of 12 candle slots were lit. All idle numbers were 100 fps. **This does not replace a real phone.**
     Network, per client: 0 B/s idle (a seated crowd of 50 changes nothing), 638 B/s while 5 clients walk together (the other four walking
     plus the room). Server working set: 119 MB at start, 130 MB before and 91 MB after 150 join/sit/stand/leave cycles (no growth). **Timers
     were not inspected directly**; the flat memory is the only evidence.
  6. **Accessibility, by keyboard in the browser:** the prayer wall, candle modal and verse card opened with `E`, kept focus inside while
     Tab cycled, closed with `Esc`, and were full-width sheets at 375 px with no horizontal scroll; the candle modal's buttons and field are
     44 px. **Finding:** after `Esc` focus falls to the page body, not back to a control, so "focus returns after every modal" is **not met**
     (known: the modals unmount the Interact button). Not done: sit by keyboard, the action bar at 375 px, the Audio tab by keyboard, screen reader.
  7. **Clean install** (the working tree copied without `node_modules` into a new folder): `npm ci`, `db:deploy`, `typecheck`, `lint`,
     `format:check` (only `CLAUDE.md`), `build` pass; `npm test` 880 passed, 17 skipped without a database and 896 passed, 1 skipped with one.
     **Finding, fixed:** `db:seed` failed in a clean clone (the Prisma client was not generated yet); `db:seed` now runs `prisma generate` first.
     Remote CI not yet run.
  8. **Leftovers:** `TODO(phase-4)` appears nowhere in code (two `TODO(phase-6)` remain, on purpose). The only dev hooks are the earlier
     `DevStats` and physics debug, both `import.meta.env.DEV`. The verification scripts were deleted.
  9. **Docs:** `architecture.md`, `ui-context.md`, `code-standards.md` updated; `project-overview.md` already lists the Phase 4 features.
  10. **Success criteria 4, 5, 6 of `project-overview.md`:** 4 shown (visible to others, survives a restart; the 24 h is by value and tests, not by
      waiting); 5 shown (post, pray, author sees the count); 6 shown (20 and 50 clients, no duplicate seat).
  - **Not checked by hand (all of Phase 4):** a second real device or phone; two real browser profiles playing the "done when"; hearing the
    audio; the doorway cross-fade; a background tab going silent; walking by touch; sit through the UI; candle glow look; a real expiry;
    the Prisma-less message in the UI; the server stopped with the UI open; the action bar at 375 px.
  - **Plan proposals** (`docs/project-plan.md` is protected and untouched): tick the Phase 4 checkboxes (see the list above and the open
    questions); §4.3 `Candle` (`expiresAt`, `ownerKey`, the public intention only) and `seatId` kept apart from `anim`; §4.4 `DailyVerse` with
    `position` and no foreign keys to `User` for candles, requests and acks until Phase 6; the Prisma item as done in Specs 18 and 24.
  - **Open questions:** all Phase 4 ones are in the list above, with the default each spec used, ready for the user before Phase 5.

- **Spec 29 - Art direction and scene palette (units 5.1-5.2), implemented 2026-12-21.** Phase 5 part 1 of 9.
  - **Unit 5.1:** `context/art-style-guide.md` written (11 sections: style, palette, materials, scale/axes, class budgets, naming and delivery, lighting, licences, not-invented list, review checklist, UI contrast audit). Every value not decided by the user is marked "default, open" or "initial value". **The user has not yet read the guide or answered the style questions** (see the Phase 5 open questions): the defaults stand until they do. The licence table is empty (the grey-box is boxes and planes made by code).
  - **Unit 5.2:** new `game/scenes/palette.ts` (`PALETTE` swatches, role tables `LIGHT_COLORS`, `AREA_TINTS`, `WALL_COLORS`, `FURNITURE_COLORS`, `CANDLE_COLORS`, `MOVE_MARKER_COLOR`, `PREVIEW_LIGHT_COLOR`, plus `hexToRgb`, `relativeLuminance`, `contrastRatio`, `blend`) with `palette.test.ts`. `sceneConstants.ts` keeps sizes and light levels and reads its colors from the palette; `AreaFloor`, `Candles`, `furnitureParts` and `Furniture` import from it. No `#hex` or `new Color(` literal remains in `game/scenes/` or `furnitureParts.ts` outside `palette.ts` (searched). The nave floor changed from lilac to a warm sand tint, the sky/fog to a softer blue, the board and stand colors to warm tones. The avatar creator preview uses the warm sun color for its lights, on the existing `--bg-surface-muted` cream. Avatar skin/nose colors (`avatarLook.ts`) are left for Spec 31/32.
  - **Contrast audit** (`ui/contrast.test.ts`, reads `theme.css`; numbers in the guide section 11). Four pairs fail AA and are **proposals, not applied**: `--text-muted` on `--bg-surface-muted` 4.29 (propose `#6F5F4D`, 5.05); `--text-inverse` on the HUD pill over white 3.39 and over the sky 4.07 (propose `--bg-hud` alpha 0.70, 5.41/6.19); `--border-focus` on `--bg-surface` 2.09, needs 3 (propose `#A87413`, 3.77). The test pins this set, so applying a fix means emptying `PROPOSED_FIXES`.
  - **Checks:** typecheck, lint and build pass; `npm test` passes except 13 tests in `apps/server/src/api/prayerWall.test.ts`, which fail the same way without these changes (database-dependent, not touched). `format:check` reports 9 files that were already unformatted before this work (`.playwright-mcp/*.yml`, `CLAUDE.md`); all files changed here are formatted.
  - **Not checked by hand:** walking the four areas on Super light, Balanced and Beautiful (warm and consistent, doorways readable, candle glow visible on the chapel colors) and the frame rate/draw call comparison. Recoloring changes only material colors, no geometry or material count, so draw calls and triangles should be unchanged. Please run the visual check; tune swatches in `palette.ts` and the guide table together.
  - **Plan changes to propose** (protected): none yet.

- **Spec 30 - Church and props models (units 5.3-5.5), implemented 2026-12-21.** Phase 5 part 2 of 9. Built against test fixtures: no real model exists yet and Spec 33 (pipeline, decoders, manifest writer) is not built, so the church still draws as the grey-box.
  - **Unit 5.3:** `shared/src/assetManifest.ts` (schema from Spec 33, lenient never-throwing reader, same-origin paths only; + tests), `stores/assetStore.ts`, `game/assets/` (`assetManifest.ts`, `loaders.ts`, `ModelSlot.tsx`, `ModelBoundary.tsx`, `AreaModel.tsx`, `assetScheduler.ts`, `useAssetStreaming.ts`, `prepareModel.ts`, `slotMode.ts`, `glbFixture.ts` (a hand-built GLB for tests, no new dependency)). **Deviation:** the loader uses R3F `useLoader` with three's `GLTFLoader` instead of drei `useGLTF`, because drei's default Draco path is a gstatic URL that ends up in the bundle; the built JS now has none (checked). Streaming releases an asset to load (one at a time) instead of calling `useGLTF.preload`, so the scheduler can wait for each to finish.
  - **Unit 5.4:** each area renders `AreaModel` with the old floor and walls as fallback; wall colliders are built separately (`GreyboxWall part="collider"`) and unchanged. The loading screen waits only for the `initial` group (courtyard, 20 s cap). Fit check for areas (`game/assets/fitCheck.ts`, `npm run assets:fit`, `tools/asset-pipeline/fit-check.ts`).
  - **Unit 5.5:** `Furniture` draws a prop type from its model when the manifest has one (instanced per model mesh), else the single instanced grey-box mesh as before (still 1 draw call by default). New `shared/src/decor.ts` (fountain, 8 trees, 4 lanterns, 2 planters, 2 flower beds, altar table; tests for doorway, aisle, wall, spawn and overlap clearance), `Decor.tsx` with grey-box stand-ins and cuboid/cylinder colliders. `applyLightmap.ts` (channel 1, intensity, skip without `uv1` with a warning, no sun shadow on lit meshes). Model contract added as section 12 of `art-style-guide.md`. `architecture.md` updated.
  - **Checked:** typecheck, lint, build pass; `npm test` passes except the 13 database-dependent `prayerWall` tests that already failed; `format:check` only lists the 8 files that were already unformatted. In the browser: no manifest gives one warning and the grey-box; a served fixture courtyard replaces the grey-box in the right place, a corrupt nave file falls back with one warning naming it, no crash.
  - **Not checked (needs real models and the pipeline):** draw calls and triangles per preset, a real Draco/KTX2 file and the decoders, a real lightmap look, sitting in a pew model, candle flames on a holder model, doorway walk-through with models, throttled-network streaming, Super light frame rate. Decor positions are design values to tune by walking. The decoder files and manifest writer come from Spec 33.

- **Spec 31 - Rigged chibi avatar and animations (units 5.6-5.8), implemented 2026-12-21.** Phase 5 part 3 of 9. Built against an in-test fixture: **no real `avatar-base.glb` exists** (the art is the user's or an artist's, Spec 33's pipeline is not built), so the game still draws the capsule everywhere and the rig path has not run on a real model.
  - **Unit 5.6 (contract and loader):** art guide section 13 (1.4 m, feet at y = 0, +Z, one skinned mesh, one material, 512x512 atlas, <= 5k triangles, <= 30 bones, eight clips). `game/avatar/avatarContract.ts` checks it twice: on glTF JSON (hooked into `fitCheck.ts`, so `npm run assets:fit` fails an `avatar-base` with missing clips, too many bones, wrong height or feet, with a clear message) and on the loaded scene (a violation throws inside `ModelSlot`, so one warning and the capsule). `avatarClips.ts`, `avatarHeights.ts`, `AvatarModel.tsx` (rig when loaded, else the capsule), `CapsuleAvatar.tsx` (the old procedural pose, moved out of `PlayerAvatar` and used only by the fallback), `AvatarRig.tsx`, `avatarFixture.ts` (two-bone skinned mesh with eight empty clips, built in code, tests only). `ModelSlot` now passes `animations`; `avatar-base` is first in `STREAM_ORDER`. The local avatar and the creator preview (`RotatingAvatar`, plays `idle`) both use `AvatarModel`.
  - **Unit 5.7 (state machine):** pure `clipFor` (every `anim` x `emote` x `seated`; seated beats emote; an emote with `walk`/`run` shows the locomotion clip; unknown ids fall back), `RigController` (cross-fade 0.2 s / 0.1 s walk-run, loop vs once, `wave`/`bow` time-scaled to `EMOTE_DURATION_SECONDS` and holding the last frame, late-joiner start offset, `reset` for pooled rigs, dispose of mixer and skeleton). `PlayerAvatar` now only supplies a `read(out, time)` callback (`getState()`, no `set`, no allocation).
  - **Unit 5.8 (LOD):** `lodSelection.ts` (nearest N, 1 m hysteresis, local and hidden players excluded), `avatarPool.ts` (`SlotPool`: lazy, nothing created after warm-up, resize on a preset change, clear and dispose), `RemoteRigs.tsx` (250 ms `setInterval` selection, 15 Hz mixer beyond 15 m, no mixer update out of the frustum) and `RemotePlayers.tsx` (instanced capsules skip ids in `remote/riggedIds.ts`). **Counts used: 6 / 12 / 16** (`RIGGED_AVATAR_COUNT` in `remoteSettings.ts`, initial values for Spec 37). Name tag and bubble anchors now come from `avatarHeights.tagAnchorHeightFor(preset)`, which fixes the "a child's tag floats a little high" note (Spec 20).
  - **Decisions and deviations:** the outfit color is **not** applied to the rig (one shared material, per-avatar tinting would also tint the face): the rig shows its base look and the far capsule keeps the instance color, until Spec 32. A seated player does not pray (the default: `emote` is ignored while seated). The far look stays a capsule. The spec says "added to the Spec 33 budget check": that check does not exist yet, so the checks went into the existing `fitCheck.ts`; Spec 33 should reuse `checkAvatarJson` and also check the atlas size. Docs updated: art guide section 13, `architecture.md` (rig, clip choice, LOD, pool), `ui-context.md` (tag and bubble anchors).
  - **Checked:** `npm run typecheck`, `lint`, `build` pass; `npm test` passes (client and shared: 665 tests in 91 files, 91 of them new avatar tests) except the 13 database-dependent `prayerWall` tests that already failed; `format:check` lists only the 9 files that were already unformatted. Not run in a browser.
  - **Not checked (needs a real model, a browser, devices):** everything visual and measured: the rig on a real GLB (clone, skinning, shadows, KTX2 atlas), foot sliding at 3 and 6 m/s (tune `LOOP_TIME_SCALE`), `sit` hips on the seat, emotes and a late joiner mid-wave in two tabs, the capsule-to-rig swap by eye, the three presets side by side, draw calls and triangles with 49 fake players on all three presets (budgets: <= 150 / 300k Balanced, <= 80 / 100k Super light), Super light at 6x CPU throttle, heap and GPU memory over 20 join/leave cycles, +1 (+1 shadow) draw call for the local avatar. The preview canvas and the main canvas share the cached scene and the KTX2 loader (it is re-created when the renderer changes): check the avatar atlas in both with a real KTX2 file.
  - **Open questions:** the defaults in the Phase 5 list (rig/clip author and licence, counts 6/12/16, far look a capsule, no prayer while seated) stand.

- **Spec 32 - Outfit system (units 5.9-5.10), implemented 2026-12-21.** Phase 5 part 4 of 9. Built against the in-test fixture again: **there is still no real `avatar-base.glb`**, so the game draws the capsule and the style meshes, the mask shader and the preview have not run on a real model.
  - **Unit 5.9 (shared and server):** `OUTFIT_STYLES` (`outfit-1..3`, labels "Style 1..3"), `outfitStyleIdSchema`, `outfitStyleFor`, `isOutfitStyleId`, `DEFAULT_AVATAR.outfitStyle` in `shared/avatar.ts`. `avatarSchema.outfitStyle` is `.default("outfit-1")`: missing reads as the default, a present unknown id fails zod and is refused with `invalid_avatar` (extra properties still dropped). `Player.outfitStyle`, written in `onJoin`. Room tests: default when absent, older client, visible to a second client, unknown refused with no `Player`, bad token still `invalid_token`, extra properties dropped, same speed limit for every style. No message other than the join options changed.
  - **Unit 5.10 (client):** `church.avatar` gets `outfitStyle`, read field by field (no version bump; an old record keeps body and color). The field travels through `ownSpawn.readOwnAvatar`, `remotePlayers` (`RemoteView.outfitStyle`), `avatarDraftStore` (`setOutfitStyle`), `joinChurch` and `PlayerAvatar`. `game/avatar/outfitMaterial.ts`: custom attribute `_OUTFIT_MASK` (GLTFLoader keeps it, lowercased to `_outfit_mask`, checked in its source), `onBeforeCompile` patch `mix(base, base * outfitColor, mask)`, one material clone and one uniform per rig (`OutfitLook`, `RigController.look`), same shader source and cache key so the program is shared; meshes without the mask get a zero one. `AvatarRig` and `RemoteRigs` call `look.set(style, color)` (no work when unchanged). Creator: "Outfit style" `RadioGroup` between Body and Outfit color, and the preview gets the style. The avatar contract now needs the three meshes `outfit_1..3` and the mask on each (JSON and scene checks); triangles count body plus the largest style. Docs: `architecture.md`, `ui-context.md`, art guide section 13.
  - **Decisions:** the far capsule and the capsule fallback keep the color only (no style). Body + one style = 2 draw calls per rigged avatar unless the artist merges the body into each style; **Spec 37 must record the extra draw call**. The fixture now has a body and three style meshes.
  - **Checked:** `npm run typecheck`, `lint`, `build` pass; `npm test` passes except the 13 database-dependent `prayerWall` tests that already failed; `format:check` lists only files that were already unformatted (plus `CLAUDE.md` and `.playwright-mcp`). Not run in a browser.
  - **Not checked (needs a real model, a browser, devices):** the creator preview following style and color (with no model it shows the capsule, which only changes color), reload memory and the DevTools field-removal check by hand, two browser contexts, skin and hair keeping their color for all eight colors, whether Draco keeps `_OUTFIT_MASK`, the 375 x 667 fit (the creator has one more group, so it may now scroll inside the modal), draw calls with 12 mixed-style rigs and Super light frame rate.
  - **Proposal for `docs/project-plan.md` section 4.3 (protected, not edited):** the `Player` draft gets `outfitStyle` next to `outfitPreset` and `outfitColor`. Open questions: the Phase 5 defaults (three placeholder styles, every style fits every body, no skin or hair option, far capsule shows no style) stand.

- **Spec 33 - Asset pipeline (units 5.11-5.12), implemented 2026-12-21.** Phase 5 part 5 of 9. No art needed: built and tested on fixtures made in memory (`fixtures.ts`).
  - **Unit 5.11 (build):** `tools/asset-pipeline/` (run with `tsx`, own `tsconfig.json`, a fourth vitest project `tools`; not an npm workspace, the libraries are root devDependencies). `classes.ts` (per-class limits, one table for build and check), `plan.ts` (class from the folder `assets-src/export/<class>/<name>.glb`, name must be kebab-case and start with its class, unknown folder is an error, initial group = `area-courtyard` only, `fitTextureSize`: power of two, capped, never up), `report.ts` (triangles, materials, texture sizes, extensions and clips read from the GLB JSON and BIN, so it works on Draco and KTX2 files), `ktx2.ts` (toktx wrapper, one function so tests pass a stub; `ToktxMissingError` with install steps), `optimize.ts` (`dedup`, `prune` with `keepLeaves`/`keepAttributes` so `seat_surface`, `*_collider`, bones and the lightmap `TEXCOORD_1` survive, `weld`, `resample`, resize with sharp, KTX2, Draco; no `quantize`), `build.ts` (makes everything in memory first, then writes `models/<name>.<hash8>.glb`, optional `textures/<name>-lightmap.<hash8>.ktx2` from a sidecar `<name>.lightmap.png`, the five decoder files copied from `three/examples/jsm/libs`, and a sorted `manifest.json`; removes stale hashed files; refuses writes outside the output folder; source over 64 MB refused; dev-only `--src`/`--out` only inside the OS temp folder). Root scripts `assets:build` and `assets:check`.
  - **Unit 5.12 (manifest, decoders, check):** the manifest zod schema already lived in `shared/src/assetManifest.ts` (Spec 30), so nothing was moved and there is no `manifestSchema.ts`; the build writes through `assetManifestSchema`. `check.ts`: per-class triangles, materials, texture size, file bytes, Draco and KTX2 present and textures really `image/ktx2`, manifest bytes and triangles equal to the file, unlisted files in `models/` and `textures/` and the reverse, five decoders present, lightmap size, the avatar contract and layout fit (it calls `checkAssetFit`, which includes `checkAvatarJson`), and the initial download. A missing `apps/client/dist` skips only that rule, with a note. CI runs `npm run assets:check` after `build`. `README.md` for artists (folders, class table, toktx install for Windows, macOS, Linux). `architecture.md` and `code-standards.md` updated. `eslint` and `prettier` now ignore `apps/client/public/assets/**` (generated).
  - **Skinned-mesh decision:** Draco is kept on the avatar. A test builds a two-bone avatar with eight clips and the `_OUTFIT_MASK` attribute and reads the Draco output back: joints, weights (sum 1), clips and the mask survive, and the avatar generic quantization is 16 bits. **No Meshopt fallback, no deviation, no proposal for the invariant.** Dedup merges meshes that are identical, so a lookup by mesh name can fail; the game finds outfit meshes by node name, which is kept.
  - **Versions and licences (pinned, root devDependencies):** `@gltf-transform/core`, `extensions`, `functions` 4.5.1 (MIT), `draco3dgltf` 1.5.9 (Apache-2.0), `sharp` 0.35.6 (Apache-2.0), `meshoptimizer` 1.3.0 (MIT, installed for the fallback, unused: can be removed), `tsx` 4.23.16 (MIT). The decoder files copied from `three` are Apache-2.0 (Draco) and Apache-2.0 / MIT (Basis transcoder); the licence texts stay in `three`'s package.
  - **Measured initial download (no models yet):** 4008.3 KB of 15000.0 KB: decoders 1648.8 KB, JS gzip 2351.3 KB, CSS gzip 8.3 KB, margin 10991.7 KB. The check counts the decoders in the initial group (they load with the first model); the spec only named models plus JS and CSS, so this is stricter.
  - **Decisions and deviations:** (1) gltf-transform 4 has no `toktx` in `@gltf-transform/functions` (it is in the CLI package), so the KTX2 step is our own small wrapper around the `toktx` binary with the same options (ETC1S for area, prop, decor, fx; UASTC for the avatar atlas; sRGB for base color and emissive, linear otherwise; one thread for repeatable output). (2) `toktx` is looked up only when a source file has a texture, so an empty build (decoders and manifest) works without it. (3) Textures are resized with sharp directly instead of `textureCompress`, to get a power of two per side. (4) The 15 MB limit is 15,000,000 bytes. (5) The committed `public/assets/` has the six decoder files and an empty manifest: the client reads it as "no models, grey-box" (`committed.test.ts` checks it against the strict schema and the client reader).
  - **Checked:** `npm run typecheck`, `lint`, `build`, `assets:check` (0 assets, 0 violations) and `assets:fit` pass; `npm test` passes (tools project: 49 tests in 6 files, covering Draco and KTX2 extensions with a stub, smaller output, identical bytes on a second run, resize rules, joints/weights/clips/mask, stale removal, no `toktx` stop with nothing written, each budget violation by file name, a missing decoder, an unlisted file, the 15 MB sum) except the 13 database-dependent `prayerWall` tests that already failed; `format:check` lists only files that were already unformatted (plus `CLAUDE.md` and `.playwright-mcp`).
  - **Not checked (needs `toktx` and a real model):** a real KTX2 encode (`toktx` is not installed on this machine, so the argument list in `ktx2.ts` is unverified against the real tool: run `npm run assets:build` once with a real textured GLB and read the output in the game), a real Draco and KTX2 file loaded by the game with the self-hosted decoders, file sizes against the class limits on real art, the CI run on GitHub (not run), and whether the committed binaries grow the repository too much (Git LFS stays an open question).

- **Spec 34 - UI design pass (units 5.13-5.14), implemented 2026-12-21.** Phase 5 part 6 of 9.
  - **Unit 5.13 (audit, tokens, focus):** `theme.css` now holds the motion tokens (`--motion-fast` 150 ms, `--motion-base` 200 ms, `--motion-slow` 250 ms, `--ease-ui`; `--default-transition-duration` and the default easing point at them, so every `transition-*` utility follows) and the z-index scale (`--z-tags` 5, `--z-hud` 10, `--z-prompt` 20, `--z-popover` 30, `--z-modal` 40, `--z-toast` 50, `--z-loading` 60). Every `z-10/15/20/30/40` and every `duration-*`/`ease-*` literal in `ui/` and `DevStats` was replaced (searched: none left). A global `prefers-reduced-motion` rule sets transitions and animations to 0 s. Toasts now fade and slide in (`.toast-in`), which the reduced-motion rule stops. New `ui/components/focusReturn.ts` (+ 8 DOM tests, with `jsdom` 31.3.0 added as a root devDependency): `Modal` remembers the focused element when it opens and on close restores `returnFocusRef`, else that element, else the Interact/Stand button (`data-focus-fallback="interact"`), else the canvas container (`data-focus-fallback="canvas"`, now `tabIndex=-1`). Because `Modal` is the shared path, the candle, prayer wall, verse, read card, report and settings modals all use it.
  - **Unit 5.14 (HUD and menus):** `PlayerCard` (top-left under the pill: outfit-color badge, name, "Hall N · Area"), `areaStore` (writes only on change), `useAreaTracker` (500 ms timer, no `useFrame`), `settings/areaLabels.ts` (Courtyard, Nave, Chapel, Garden), `playerStore.displayName` (set in `net/connection.ts` on join and resume). `ControlsTab` (+ `settings/controlLabels.ts`, read from `inputBindings.ts`) and the Settings tabs in the order Graphics, Audio, Controls, Safety (tab padding reduced so four tabs fit at 375 px). Loading screen kept its layout; the tip now uses `text-inverse` at 80 percent. The status pill's non-connected texts now use `text-inverse` (the muted and error colors on `--bg-hud` were below AA). `ui-context.md` updated (player card, Controls tab, motion, z-index, tooltips, loading screen, focus return).
  - **Audit (read from code, drift found and fixed):** literal z-indexes (all components), per-component duration/easing literals (17 files), focus falling to `body` after a modal (Modal), Settings missing Controls, no player card, status pill and loading tip text below AA, four tabs overflowing at 375 px. Checked and already compliant: no hex colors and no `dangerouslySetInnerHTML` in `ui/`, 44 px targets on every button, field and swatch, radius scale, `pointer-events` containers, Lucide only with stroke 2, dev overlays absent from the production bundle (searched `dist`).
  - **Decisions:** (1) Radix Tooltip **not** added: it is a new dependency and the native `title` works on hover and is not shown on touch; recorded in `ui-context.md`. (2) The four Spec 29 contrast proposals are **still not applied** (they change token values and need the user's agreement); the new card inherits the HUD pill's contrast problem (`--text-inverse` on `--bg-hud` over white 3.39). (3) No Help button, no verse on the loading screen, area names as default.
  - **Checked:** `typecheck`, `lint`, `format:check` (changed paths), `build` and `assets:check` pass; `npm test` passes except the 13 database-dependent `prayerWall` tests that already failed (client: 529 tests, 17 new). In the browser (Chromium, a server already running): join as `Nguyễn Văn An` shows the card "Nguyễn Văn An / Hall 1 · Courtyard"; Settings has four tabs and the Controls rows read correctly; `Esc` from Settings returns focus to the Settings button; at 375 px there is no horizontal scroll, the card is clear of the two 44 px top-right buttons and the four tabs fit (327 of 327 px).
  - **Not checked:** focus after `Esc` for the candle, prayer wall, verse card, report and emote wheel opened with `E` by hand (covered by the `focusReturn` unit tests and the shared `Modal` path only); a full Tab pass through every modal; the OS "reduce motion" setting by eye; the screenshot set of the spec's Verify list (only the 375 px HUD and Settings were taken, not stored in the repo); 768 px; frame rate on Super light (no 3D code changed); name tags and bubbles over bright and dark backgrounds on all three presets; the Vietnamese test in tags, chat and People rows (done only in the card). The audit table is the list above, not one row per component with ticks.

- **Spec 35 - Mobile controls and responsive UI (units 5.15-5.17), implemented 2026-12-21.** Phase 5 part 7 of 9. Needs no art. Server and network messages unchanged.
  - **Unit 5.15 (touch input):** `stores/inputModeStore.ts` (`mouse`/`touch`, initial from `(pointer: coarse)`, then the pointer type of the last real `pointerdown`; a pen counts as mouse) and `ui/hud/useInputMode.ts`. `stores/moveInputStore.ts` (joystick vector, mutated through `getState()`, never `set`). `ui/hud/joystickMath.ts` (dead zone 10 percent, clamp to the 60 px base radius, run from 85 percent, unit direction) and `ui/hud/VirtualJoystick.tsx`: floating, starts only on a touch that lands on the canvas element in the left 50 percent (a HUD control keeps its own pointer), listens on `window`, draws by writing styles to refs (no React render per move), cleans up on cancel, blur, hidden page and unmount. `Player.tsx` reads the store each frame and forwards it as ecctrl's camera-space joystick input, with the same gates (connected, typing, seated: a stick push asks to stand like a key). A stick push cancels a click-to-move target. `CameraRig` tracks pointers by id: first free pointer orbits (touch uses finger deltas), a second pointer pinches (`touchGestures.pinchDistance`, only the change in span counts, so no jump when one finger lifts), the joystick pointer is ignored, long-press `contextmenu` on touch is prevented. `GroundClickTarget`: touch tap = under 10 px, under 300 ms, one pointer (`isTap`); mouse keeps the 5 px rule; the joystick pointer and a second finger never set a target. Constants in `settings/touchSettings.ts`.
  - **Unit 5.16 (responsive UI):** viewport meta (`viewport-fit=cover`, `interactive-widget=resizes-content`, no `user-scalable=no`); `theme.css` has `--safe-*`, `--keyboard-inset`, `100dvh` with a `100vh` fallback, `overscroll-behavior: none`, `touch-action: none` and no select/callout on `canvas`, `pan-y` on dialogs, and a custom variant `short:` (height under 30rem). Safe-area offsets on the status pill, player card, top-right buttons, toast, chat button, people panel, action bar, prompt and the full-screen modal sheet. `ui/hud/useKeyboardInset.ts` (+ `keyboardInset.ts`) publishes the keyboard height where the browser does not resize the layout (iOS), lifts the chat and pads modals, and scrolls a focused text field into view. In a short landscape window the action bar and prompt move to the right edge (clear of the joystick zone and the chat button) and the avatar creator hides its preview and scrolls inside. Controls tab: a Touch section (the one for the current device first); the interaction prompt hides its key cap from the input mode instead of a media query.
  - **Unit 5.17 (behavior):** `game/usePageVisible.ts` sets the canvas `frameloop` to `never` while the page is hidden; R3F resets its clock on resume, so the movement sender and the camera see no large delta. The joystick releases when the page hides. Reconnect on a closed socket is Spec 14's path (unchanged, not re-tested on a device).
  - **Checked:** `typecheck`, `lint`, `build` pass; `npm test` client project passes (553 tests; new: input mode, move input, joystick math, touch gestures, keyboard inset). Not run in a browser or on a phone.
  - **Not checked (needs a real phone, emulation and a person):** everything in the Verify lists: joystick feel and the 85 percent run threshold, the right thumb orbiting at the same time, pinch range 2-10 m, tap versus drag thresholds, hybrid touch-then-mouse switching, no pull-to-refresh or page zoom, the sizes 320/375/390/414/768 and 568x320, 844x390 (overlaps, clipping, 44 px targets measured in the DOM), notch and home bar, the keyboard on the chat input, creator name, candle and prayer fields on iOS and Android, lock for 30 s and 2 minutes in another app (no teleport, no duplicate avatar, Rejoin modal), orientation change, 10-minute heat and battery note, and 30+ fps on the low-end phone on Super light (**no number recorded**). Not verified: whether `touch-action` on the canvas is enough on iOS Safari, and whether ecctrl ignores the joystick magnitude (a unit vector is sent, as click-to-move does).
  - **Device matrix (to fill in on real devices; none was run):** rows Chrome, Edge, Firefox, Safari (desktop), Android Chrome mid, Android Chrome low-end, iOS Safari. Columns: loads, creator, joystick, camera, sit, candle, prayer wall, chat with keyboard, audio starts, frame rate estimate, problems. **Every row: not run.**
  - **Decisions:** the floating joystick listens on `window` (no overlay, so the canvas keeps tap-to-walk and the camera on the left half); run by deflection; no handedness setting; landscape phone supported with the short-height rules; the minimum phones and browsers (spec open question 4) stay unconfirmed.

- **Spec 36 - Day/evening lighting and particles (units 5.18-5.19), implemented 2026-12-21.** Phase 5 part 8 of 9 (optional item). Client only; server and messages unchanged.
  - **Unit 5.18:** `settings/lightingMoods.ts` (`day`, `evening`, parameters, labels, 1.5 s transition), `game/scenes/moodBlend.ts` (pure blend, `stepBlend`; exact at both ends), `moodRuntime.ts` (live blended values), `LightingRig.tsx` (replaces the fog, sun, hemisphere and `Sky` that `World.tsx` had; mutates through refs in one `useFrame`, no `set` or allocation; instant with reduced motion). The sun, hemisphere and fog constants moved out of `sceneConstants.ts` into the moods. New palette swatches `duskSun`, `duskSky`, `duskFog`, `duskGround`, `shaftGold` (+ `EVENING_LIGHT_COLORS`, `SHAFT_COLORS`). Storage: `church.lighting` in `graphicsStorage.ts` (a separate key from the preset, not a versioned record; a bad or missing value or throwing storage is `day`). `settingsStore.lighting` / `setLighting`; Lighting radio pair in the Graphics tab. `applyLightmap` now sets `lightMapIntensity = base * lightmapScale` (base in `userData.lightMapBase`), so models that stream in later get the current mood.
  - **Evening values (initial, art direction not confirmed):** sun `#FFB070` at 1.1 (day 2.2), sun direction 55/18/25, hemisphere sky `#7C84B0` ground `#4E5C48` at 0.55 (day 0.9), fog `#9A92AE`, lightmap x0.7, lamp and candle x1.6, shafts x0.45, sky rayleigh 3.5 (day 2).
  - **Unit 5.19:** `effects/CandleGlow.tsx` (flame = two-layer teardrop in one billboard quad, glow = radial billboard; both instanced `ShaderMaterial`s driven by a time uniform, positions written only on candle changes; Super light: still flame, no glow; Beautiful keeps Spec 25's one point light, now x lamp scale). `Candles.tsx` keeps bodies and the light; its per-candle JS flicker is gone. `effects/LightShafts.tsx` (one instanced mesh, two crossed quads per shaft), `effects/DustMotes.tsx` (one `Points`, drift in the vertex shader), `effects/shaftLayout.ts` (3 windows per nave side wall until Spec 30's real window empties exist; seeded dust), `useNearNave.ts` (draw only in nave, courtyard, chapel), `useReducedMotion.ts`. Counts: Super light 0 shafts / 0 dust / no glow; Balanced 6 / 40; Beautiful 6 / 120.
  - **Checked:** `typecheck`, `lint`, `build` and client tests (578) pass; new tests for moods, blend, storage, palette, shaft layout and presets. Loaded the app in a browser on Beautiful + Evening: 0 console errors, so the shaders compile. `format:check` only flags files that were already unformatted (CI yml, CLAUDE.md, `.playwright-mcp`). The server test `api/prayerWall.test.ts` fails (13 tests, 401 where 400 is expected) with or without this change.
  - **Not checked (needs eyes, a join and a device):** smooth transition in all four areas, no pop, readable interior, the look of the flame, glow, shafts and dust (shader constants are first guesses), OS reduced motion, two browsers with different moods, and the draw-call, triangle and frame-rate cost on the three presets (expected Balanced/Beautiful +2 draw calls and about +24 shaft triangles, no change on Super light; **not measured**, Spec 37 records it). The `useFrame` allocation search was done by reading only. Lamp emissive in models does not exist yet (grey-box lanterns), so "lamp strength" today moves candles only.
  - **Open:** final evening colors (art direction), shaft and window positions from the real model, automatic evening by local time (default: manual), evening for Phase 7 services.

- **Spec 37 - Performance pass and Phase 5 verification (units 5.20-5.22), partly done 2026-12-21.** Phase 5 part 9 of 9. **The phase "done when" is NOT shown**: no real phone, no first-time tester and no real art exist yet, so only the checks a desktop browser and the repo can do were run. Everything else is listed under "Not checked by hand" below, with the reason. Nothing was marked done that was not run.
  - **Method (unit 5.20 task 1).** Run `npm run dev`, open the game, join, stand at the spot, and in the console run `await window.__churchPerf.sample(30)` (dev build only; `game/debug/DevStats.tsx` + `frameSampler.ts`, 4 unit tests). It returns average fps, **1 percent low**, the highest draw calls and triangles of one frame (shadow pass included), `renderer.info` geometry and texture counts and the JS heap (Chromium only). The overlay now also shows `geo` and `tex`. Preset: set `localStorage["church.graphicsPreset"]` to `super-light`, `balanced` or `beautiful` and reload. Spots: courtyard (both boards), nave (12 rigged + 38 far avatars, seated or walking), chapel (12 candles), garden. Sample 30 s on a real device. Load time: serve `apps/client/dist` with gzip, set Chrome DevTools Protocol `Network.emulateNetworkConditions`, cache off, and **confirm the throttle by the transfer times** (bytes / rate), then time until the join screen is in the page.
  - **Measurement table (template; "-" = not run, with the reason in the notes below).** Phase 4 baseline (49 moving fake players, Spec 13, headless Chromium): Super light 23 calls / 11.6k tris, Balanced 45 / 23.2k, Beautiful 62 / 23.3k.

    | Spot | Preset | Device | Calls | Tris | fps avg | fps 1% low | Geo / Tex | Heap MB |
    |---|---|---|---|---|---|---|---|---|
    | Courtyard (grey box, alone) | Super light | Desktop Chromium, software GL, **supplement** | 24 | 2,094 | 100 | 81.4 | 11 / 1 | 78.5 |
    | Courtyard (grey box, alone) | Balanced | same | 49 | 4,210 | 100 | 92.1 | 13 / 3 | 83.5 |
    | Courtyard (grey box, alone) | Beautiful | same | 66 | 4,227 | 100 | 90.2 | 14 / 20 | 94.0 |
    | Courtyard, 10 join/leave cycles of other players | Balanced | same | 49 | 4,210 | 100 | 86.8 | 13 / 3 (before: 13 / 3) | 96.7 (before 116.7) |
    | Nave, chapel, garden, all presets | all | laptop, low-end phone, iPhone, mid Android | - | - | - | - | - | - |
    | Any spot | Super light | **low-end Android phone** | - | - | - | - | - | - |

    The 100 fps is the headless Chromium cap and says nothing about a real GPU. The scene is the grey-box (no models exist), so triangles are far below budget by construction. **Draw calls with real art, 12 rigged avatars (body + outfit = 2 calls each) and the Spec 36 effects (+2 on Balanced and Beautiful) are not measured.**
  - **Unit 5.20 results.** Asset limits: `npm run assets:check` passes with 0 assets and 0 violations (nothing to check: `assets-src/` is empty). Initial download (what `assets:check` counts): **4040.6 KB of 15000 KB** (decoders 1648.8, JS gzip 2382.5, CSS gzip 9.2, models 0). Upstream bytes per second for 5 walking clients: not run (needs five clients and the Spec 28 method; no message changed in Phase 5, so the Phase 4 number stands, but that is a claim from the code, not a measurement).
  - **Misses and owners.** (1) Time to interactive on **Slow 4G (1.6 Mbps, 150 ms)** is 12.3 s against the 8 s target. Cause: one 2.16 MB gzip JS chunk (three 2.4 MB, @react-three/rapier 2.2 MB and rapier WASM inlined as base64 about 2 MB, fiber, react-dom, colyseus schema, zod; read from a source map) that must arrive before the loading screen even exists. Plan, needs the user's decision: split a small loading shell (loading screen, no drei) from a lazy `GameCanvas` + physics, and serve brotli (about 15 to 20 percent smaller than gzip, host setting in Phase 8). The gain is perceived progress, not an earlier playable screen, because the creator is hidden behind the loading screen until the first frame. Not applied: the numbers on the 9 Mbps profile pass and the change would alter the join flow. (2) Everything on a real phone: unmeasured.
  - **Unit 5.21 results (done).** Throttled load, `vite build` output served with gzip, cache off, CDP throttle confirmed by transfer times (2.1 MB in 2.25 s at 9 Mbps = 7.6 Mbps effective with 100 ms latency; 11.3 s at 1.6 Mbps = 1.5 Mbps effective): no throttle 1.4 s; **4G 9 Mbps / 100 ms: 3.1 s (passes 8 s)**; Slow 4G 1.6 Mbps / 150 ms: 12.3 s (miss, above). Desktop Chromium, not a mid phone, so a phone will be slower (CPU parse and run of 6.2 MB of JS). **Soak (short, desktop only):** 10 join/leave cycles of other players while one tab watched: geometries 13 to 13, textures 3 to 3, heap 116.7 to 96.7 MB (a GC drop, no growth), 49 calls and 4,210 triangles unchanged. The spec's 20-minute walk with the real avatars was not run.
  - **Fixes made (each small):** (1) `Modal`: every card is capped at `sm:max-h-[90dvh]` and scrolls. Before, only the wide size had a cap, so the avatar creator (about 830 px tall since Spec 32 added the style group) was cut off at the top and the bottom in windows 600 to 800 px high (top at -114 px at 600) and Playwright could not click "Enter the church" at 800 x 600. After: top 30 / bottom 570 at 800 x 600, 33 / 618 at 1366 x 650, and it scrolls. A real laptop browser window is often 650 px high, so this was a first-visit blocker. (2) `prayerWall.test.ts` read a clock pinned to 2026-12-18 while the guest token was issued at the real time, so every route answered 401 once the real date passed it. The test clock now starts at real time + 1 minute. **This was the "13 database-dependent prayerWall tests that already failed"; they were never database-dependent. `npm test` is now fully green: 146 files, 1202 passed, 17 skipped (the database-gated ones).** (3) `art-style-guide.md` licence table: the Draco and Basis decoders now have rows (they ship, and an asset without a row does not ship).
  - **Unit 5.22 results by task.** Task 1 usability test: **not run** (needs three consenting first-time visitors on their phones). Task 2 art consistency review: not run (no real art; the grey-box has no consistency to review beyond tokens). Task 3 two-device multiplayer: not run (needs a second device). Task 4 mobile flows: not run (no phone). Task 5 audio on real devices: not run (needs ears and devices). Task 6 Phase 4 regression with the new art: not run (no art); the Phase 4 server and client tests pass. Task 7 safety: **done for the bundle**: no `dangerouslySetInnerHTML`, `innerHTML` or `insertAdjacentHTML` anywhere in `apps/client/src`; the production JS has no `GUEST_TOKEN_SECRET`, `DATABASE_URL` or `wordlists`; no external host in `index.html` or the bundle other than comment URLs (fonts are self-hosted; only the Colyseus server is called). Not run: typing the `<img onerror>` string into the name, chat, candle and prayer fields by hand, and the server-log check (Spec 28 method). Task 8 accessibility: not run (keyboard pass, screen reader). Task 9 clean install: **not run from a fresh clone**; on the current tree `typecheck`, `lint`, `build`, `assets:check` and `test` pass (database tests skipped, no database here); remote CI **passed** on commit fa06c28 (typecheck, lint, format:check, test with the CI database, build, assets:check; the earlier run on 8b9f2c5 failed only on `CLAUDE.md` formatting, fixed). `format:check` was not re-run on a fresh clone. Task 10 leftovers: no `TODO(phase-5)` and no fake-player hook in code; `public/assets/**` last changed by the pipeline commit (Spec 33); `assets-src/` does not exist; licence rows now exist for the only shipped files (decoders). Task 11 docs: `architecture.md` (measurement hook), `ui-context.md` (modal height), `art-style-guide.md` (licences), this entry. Task 12: proposals below.
  - **Proposals for `docs/project-plan.md` (protected, not edited):** do **not** tick Phase 5 yet (the "done when" and the real-device budget are not shown); when they are, tick the checkboxes that passed. Section 4.3 `Player` draft: `bodyPreset`, `outfitColor`, `outfitStyle`, `emote`, `seatId` (apart from `anim`). Section 7: the asset sources used so far are none (grey-box, synthesized audio); the decoders are Apache-2.0 / MIT from `three`. Section 6: the 15 MB initial download has a large margin (4.0 MB without models), but "time to interactive 8 s on 4G" needs a definition: it passes on a 9 Mbps profile (3.1 s) and misses on Lighthouse Slow 4G (12.3 s), so either name the profile or reduce the first-screen bytes. The optional lighting item (Spec 36) is built and unmeasured.
  - **Not checked by hand (Phase 5, all of it needs a phone, a second device, real art or a person):** real-device frame rate and 1 percent low on all presets at all four spots (**Super light on the low-end phone is the key one**); draw calls with real models, 12 rigged avatars, outfit meshes and the Spec 36 effects; 4G load on a mid phone; the 20-minute soak with real avatars; the usability test with three first-time visitors; the art review; two-device multiplayer (the open Spec 14 check); iOS and Android flows including lock, resume and orientation change; real audio (music per area, footsteps, candle crackle, doorway cross-fade, silent background tab: open Spec 28 items); the Spec 08 laptop and phone numbers; the Spec 35 device matrix (every row still "not run"); keyboard and screen reader pass; the manual XSS strings; a fresh-clone `npm ci` run and CI on GitHub; a real `toktx` run and a real KTX2/Draco model through the game.
  - **Open questions (defaults used):** the exact low-end and mid phones; who the three testers are; what is cut first if a budget is missed (default: effects, then rigged count, then texture sizes, then geometry); whether Spec 36 ships (default: only if it fits on the low-end phone); and the new one: **split a loading shell from the 3D world and serve brotli to fix Slow 4G?** (default: not done).

- **Spec 38 - Art direction sign-off (units 5.23-5.24), partly done 2026-12-22.** Phase 5 leftovers part 1 of 5 (Specs 38-42). Commit f08d54c holds the decisions and the contrast fixes; this entry records the state.
  - **Unit 5.23 (done).** The user decided: keep the default look (soft, warm, chibi low-poly, flat color, no outlines); art from free packs (CC0 preferred) for props, decor and avatar, and Blender for the four area buildings; symbols and denomination stay neutral (plain shapes, no symbol). Written into `context/art-style-guide.md` and marked final. Packs are chosen in Specs 39-41, each with a licence row.
  - **Unit 5.24 task 3 (done): the three contrast proposals were applied, none rejected.** `--text-muted` `#6F5F4D`, `--bg-hud` alpha 0.70, `--border-focus` `#A87413` (`theme.css`, `ui-context.md`); `PROPOSED_FIXES` in `ui/contrast.test.ts` is empty, so the test now pins "no proposals left". The spec text says "four" proposals; the guide lists three tokens (the HUD card inheriting the pill problem is covered by the alpha change), so **three were decided**.
  - **Unit 5.24 tasks 1-2 (NOT done, needs the user's eyes).** The walk of courtyard, nave, chapel and garden on Super light, Balanced and Beautiful, day and evening, and the tuning of `palette.ts` and the guide table together, have not been run: judging "warm and consistent, doorways readable, candle glow visible" is the user's call (owner: the user) and no swatch was changed on a guess. The guide palette stays "default, open" until then. The evening colors (Spec 36 open item) wait on the same walk.
  - **Checked 2026-12-22:** `typecheck`, `lint`, `test` (147 files, 1206 passed, 17 skipped) and `build` pass. `format:check` fails only on files that were already unformatted (`.github/workflows/ci.yml` and 14 old `.playwright-mcp/*.yml` snapshots), none touched here. Color-only change: no geometry or material added, so draw calls and triangles are unchanged by construction (not re-measured).
  - **Still open (owners):** palette swatches and evening colors (the user, in game); who models the buildings in Blender (the user until an artist is named); exact packs (Specs 39-41); who signs off art direction if an artist is hired (default: the user); whether evening is in the release (default: only if it fits the budget, Spec 42).
  - **Proposal for `docs/project-plan.md` (protected, not edited):** tick "Final art direction" only after the palette walk; until then keep it "partly".

- **Spec 39 - Real church and props models (units 5.25-5.27), NOT started: blocked on art, 2026-12-22.** Phase 5 leftovers part 2 of 5. The spec is almost all art and in-game judgment; none of it can be produced by code or by Claude.
  - **Checked now (baseline):** `npm run assets:check` passes with 0 assets and 0 violations (initial download 4016.6 KB of 15000 KB, no models). `assets-src/` does not exist, `public/assets/` holds only the decoders and an empty manifest. `toktx` and Blender are not installed on this machine.
  - **Unit 5.25 (blocked, owner: the user until an artist is named).** Model the four areas in Blender and bake interior lightmaps (channel uv1); props come from free packs (CC0 preferred, Spec 38 decision), each with a licence row in `art-style-guide.md` before it ships. Files must follow the guide sections 4, 5, 6 and 12.
  - **Unit 5.26 (blocked on 5.25 and `toktx`).** When files exist: install `toktx`, export to `assets-src/export/<class>/`, run `npm run assets:build`, `assets:check`, `assets:fit`, commit the generated files and manifest. Also needed: one deliberately bad-named or oversize asset to see the check fail with a clear message.
  - **Unit 5.27 (blocked on 5.26).** Walk every area and doorway, sit in a pew, light candles, tune decor positions in `shared/src/decor.ts` and lightmap intensity, test throttled streaming, record draw calls and triangles per preset for Spec 42. No code change is made on a guess: the loader, fit check and fallback (Spec 30) stay as they are until a real file shows a fault.
  - **Open questions (defaults used):** who models (default: the user decides; a pack needs a licence row first); Git LFS for shipped assets (default: plain git).
  - **Proposal for `docs/project-plan.md` (protected, not edited):** do not tick "Model the church and props in Blender" until the definition of done in Spec 39 is met.

## In Progress

- Phase 5: Specs 29, 30, 31, 32 and 33 are implemented (30 to 32 against test fixtures; real models and the visual and measured checks are open; the pipeline exists but has never run on real art or real `toktx`). Spec 34 and Spec 35 are implemented (see their entries; Spec 35 has had no real-device run). Spec 36 (optional) is implemented in code, with no visual or measured check yet. Spec 37 is partly done (see its entry); the real-device and tester checks remain, then the user decides the Phase 5 open questions before Phase 6. Spec 38 is partly done: style decided and contrast applied; the palette walk and evening colors are the user's to do in game.
- Phase 4: Specs 22 to 28 are done. The hand checks listed under "Not checked by hand (all of Phase 4)" are open.
- Spec 21 unit 3.14 (Phase 3 verification and doc updates). Specs 09–20 and unit 3.13 are implemented; Spec 08 manual checks remain.

## Next Up

0. Phase 5 (art, polish, mobile): Spec 39 (real models) waits for the models and `toktx` (see its entry). Spec 29 is done. The user walks the four areas on all presets (Spec 38 unit 5.24) to confirm or tune the palette and evening colors; style and contrast are already decided. Then build Spec 35, 34, 36 (optional), 37 (30, 31, 32 and 33 are done; 30 to 32 against fixtures). Install `toktx` (see `tools/asset-pipeline/README.md`) before the first real export, put it in `assets-src/export/<class>/`, run `npm run assets:build` and `npm run assets:check`, and commit the result. A real `avatar-base.glb` with the eight clips, the three `outfit_N` meshes and the `_OUTFIT_MASK` attribute (art guide section 13) and its licence row are needed before 31 and 32 can be checked by eye.
1. Manual performance verification (Spec 08, "Performance verification"):
   laptop 60 fps, phone 30+ fps on Super light, busiest-spot draw calls,
   throttled 4G load time. Record results in Session Notes. Tune the preset
   table first if a target is missed.
2. Phase 2: Specs 09–14 are done in code. Still to do by hand: the two-device walk-through, a
   Super light check with 5+ real players, server CPU with walking clients, and a clean `npm ci`
   run of all checks (Spec 14 task 7 and definition of done).
3. Phase 3 (social layer): Specs 15–20 and Spec 21 unit 3.13 are done. Do Spec 21 unit 3.14 (phase
   verification, doc updates, proposals for `docs/project-plan.md`). Also run the Spec 20 and 21 hand checks
   listed as "Not checked by hand" in their entries.
3b. Phase 4 (church interactions): Specs 22 to 28 are done; the real phone, two-profile and listening checks remain. Spec 21 unit 3.14 checks are still open.
   Ask the user for the real daily-verse list (`apps/server/prisma/seed-data/verses.json`, Spec 24) early:
   no scripture is written by the assistant.
4. Housekeeping: propose ticking the Phase 0 and Phase 1 checkboxes in
   `docs/project-plan.md` (protected file, so not edited). Phase 1 only
   after step 1 passes. Phase 2 can be ticked after step 2 passes.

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
- Do players need to pick a hall so they can join friends, and how (hall list, invite link, or
  join by friend's name)? Phase 2 only shows which hall you are in.
- Slow mode (Spec 15): who switches it on, a moderator or automatically? Until Phase 7 it is a server
  config value (`CHAT_SLOW_MODE_SECONDS`), default off.
- Word lists (Spec 15): the shipped lists are a hand-written starter. Which vetted source and licence
  for the final English and Vietnamese lists, or will the user provide them? Needed before a public
  launch.
- Changing the look inside the hall (Spec 21): today a player rejoins to change it. Should there be an in-world
  "change look" action? Decide before Phase 4.
- Avatar presets (Spec 20): final list and wording of the body presets (the plan says "e.g. child, man,
  woman") and the final outfit palette. Shipped as the placeholder child, man, woman and the 8 colors
  recorded in the Spec 20 entry; a content decision is still needed.
- Can players change their avatar while in the hall (Spec 21 says rejoin to change it)?
- Phase 3 pulled "Prisma + PostgreSQL set up" forward from Phase 4 (Spec 18, `Report` table only). The
  plan change is proposed in the Spec 18 entry above and needs the user's approval.

### Open questions from the Phase 4 specs (22–28)

Each spec used the **default** shown; change it by editing the spec before building that part.

- Prayer wall position (Spec 22): the plan lists it as a space but gives no place. Default used: the
  courtyard's west side, facing east, at (-13, 0) (`PRAYER_WALL` in `shared/furniture.ts`). Still open for a decision.
- Seat counts and layout (Spec 22/23): default 6 seats per nave pew, 2-seat garden benches, 12 candle
  slots. Design values, tuned by walking.
- Emotes while seated (Spec 23): the default is built: the server ignores `emote` while seated and the Emote button is
  disabled. Still open: should "pray" be allowed while seated, with a seated prayer pose?
- Candles world-wide or per hall (Spec 25): default world-wide (one registry, every hall shows the same
  candles). Needs one server process; several processes need a database rule and a shared signal.
- Candles per guest (Spec 25): the plan sets no limit. Default 3 active candles at once. What happens
  when all 12 slots stay full for a long time (more stands, or fewer hours)?
- Can the owner read their own private candle intention back, or list their candles (Spec 25)? Default:
  no, it is stored but never sent to anyone.
- Prayer request author name (Spec 26): default none is stored or shown. Show the display name, or let
  the author pick anonymous?
- Prayer wall notification to the author (Spec 26): the plan's MVP list says "counter + notification".
  Default: the author sees the count when the wall is opened or refreshed. Live notification later?
- Prayer request retention (Spec 26): default none is ever removed except by the author. Archive or
  expire old ones?
- Held prayer requests (Spec 26): a flagged request stays `pending` until the Phase 7 moderator queue.
  Acceptable, or should flagged text be refused?
- Posting limits (Spec 26): default 3 prayer requests per guest per 24 h and a per-IP limit. Guests are
  cheap to create, so are guests allowed to post at all (see the age and free-text question above)?
- Verse source (Spec 24/27): which Bible translation, which licence, which language(s), and how many
  verses are needed before launch? **The user provides `verses.json`.** Until then only dev placeholders.
- Verse day boundary (Spec 27): default UTC, so players in Vietnam see the change at 07:00. Use a local
  day instead?
- Music, hymns and sound effects (Spec 28): source and licence (plan §7: original or properly licensed).
  Phase 4 uses synthesized placeholder sounds only. Real files go through the Phase 5 asset pipeline
  (`public/assets/**` is protected).
- Plan changes to propose when Phase 4 is verified (protected file, not edited): tick Phase 4; §4.3
  `Candle` has `expiresAt`, `ownerKey` and the public intention only, and `seatId` stays apart from
  `anim`; §4.4 `DailyVerse` uses `position` instead of `date`; candles, requests and acks have no
  foreign key to `User` until Phase 6; the Prisma item was done in Specs 18 and 24.


### Open questions from the Phase 5 specs (29-37)

Written with the specs (2026-12-21); Specs 29 and 30 are built (30 against fixtures), the rest is not. Each spec used the **default** shown; change it by editing the spec before building that part. Build order: 29, 33, 35, 34, 30, 31, 32, 36 (optional), 37.

- Spec 29 decisions still needed from the user: palette values and mood (the guide swatches are defaults; judged in the Spec 38 unit 5.24 walk) and the evening colors. The contrast fixes and the style questions were decided on 2026-12-22 (Spec 38).
- Name and denomination (Spec 29): final name and branding, and the church style (the altar, the glass, any symbol). Default: working title, neutral plain forms, **no symbol, figure, inscription or scripture on any model** until the user supplies them.
- Who makes the art and under which licence (Specs 29-31): the user, an artist, bought or CC0 packs. Every asset needs a licence row in `art-style-guide.md`. Mixamo clips on a chibi rig need retargeting and a licence check.
- Decor and altar (Spec 30): which decor exists (default: fountain, trees, lanterns, planters; no notice board before Phase 7) and the altar's form (default: a plain stone table). Keep the grey-box church as a permanent fallback (default: yes). Lightmap resolution (default 1024 per interior area).
- Avatar detail (Spec 31): rigged count per preset (default 6 / 12 / 16, tuned in Spec 37), far look stays a capsule, may a seated player pray (default no).
- Outfit styles (Spec 32): how many and their names (default three neutral ids `outfit-1..3`, labels "Style 1..3"), whether styles depend on the body preset (default no), any skin or hair option (default none).
- Pipeline (Spec 33): the defaults were used. Shipped assets are committed (Git LFS if the repo grows: still open), no `audio` asset class yet (the source and licence of real audio is open), Meshopt was not needed: Draco keeps skinning and the outfit mask (tested on a fixture, to be confirmed on the real avatar).
- UI pass (Spec 34): a Help button and its content (default none, no text invented), area display names (default Courtyard, Nave, Chapel, Garden), loading screen shows tips only (no verse), Radix Tooltip instead of the native `title`.
- Mobile (Spec 35): run by joystick deflection (default) or a run button, floating left-half joystick with no handedness setting, landscape phone supported (default yes), minimum supported phones and browsers (default: latest two major versions of Chrome and Safari on phones from the last four years).
- Lighting (Spec 36, optional item): evening is a manual per-device setting (default), not the real clock, not synced; whether it is used for services in Phase 7; whether Spec 36 is in the release at all (default: only if it fits the budget on the low-end phone).
- Load time (Spec 37, new): split a small loading shell from a lazy 3D world and serve brotli, to bring Slow 4G (12.3 s) under 8 s? Default: not done; the 9 Mbps profile passes at 3.1 s.
- Verification (Spec 37): the exact low-end and mid phones, who the three or more first-time testers are (with their consent), and what is cut first if a budget is missed (default order: effects, rigged count, texture sizes, geometry).
- Plan changes to propose when Phase 5 is verified (protected file, not edited): tick the Phase 5 checkboxes that passed; the `Player` draft in section 4.3 (`bodyPreset`, `outfitColor`, `outfitStyle`, `emote`, `seatId` apart from `anim`); the asset sources and audio status in section 7; any budget number in section 6 that proved wrong.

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
- **Phase 1 / Spec 08 decisions:**
  - Preset values are the spec's initial table, unchanged (not yet tuned on
    real devices): pixel ratio max 1 / 1.5 / 2, shadows off / 1024 / 2048,
    antialias off / on / on, far + fog far 80 / 150 / 250, bloom only on
    Beautiful. Fog starts at 40 % of the far distance (`FOG_NEAR_RATIO`) and
    uses the hemisphere sky color.
  - Auto-detect: low memory (≤ 4 GB `deviceMemory`) or touch with ≤ 4 cores →
    Super light, else Balanced. Unknown signals count as mid-range. Beautiful
    is never automatic. A desktop with few cores stays Balanced.
  - Canvas is keyed on the antialias flag only. That flag differs exactly
    where shadows turn on or off, so one key covers both. A preset change
    across it re-creates the canvas, so the player returns to the spawn point.
  - The sun light is keyed on the shadow map size (three keeps the old map
    otherwise). Camera `far` is set in an effect, since the Canvas `camera`
    prop only applies at creation.
  - Bloom lives in its own module (`BloomPass.tsx`, an addition to the spec's
    file list) so `React.lazy` can split it. It adds `ToneMapping` (ACES)
    because the composer replaces the renderer's tone mapping.
  - Dev meter is a custom DOM overlay (not drei `<Stats>`) to show draw calls
    and triangles. It turns `renderer.info.autoReset` off and resets once per
    frame, because three resets the counters on every render pass and the
    effect composer renders several.
  - Tooltip on `IconButton` is the native `title` attribute, not a Radix
    Tooltip. Revisit when more HUD buttons exist.
  - Radix Dialog restores focus only to its own `Trigger`. The settings
    modal opens from an external button, so `Modal` takes a `returnFocusRef`.
  - Pointer events on the settings modal never reach the canvas (the Radix
    overlay covers it).
- **Phase 2 / Spec 09 decisions:**
  - `Player` uses `@type` decorators (server tsconfig has
    `experimentalDecorators`, `useDefineForClassFields: false`).
  - Spawn index is the current player count, so a slot freed by a leaving
    player may be reused while another player stands near it. Spec 12 or 14
    can refine this if it matters.
  - Zod 4 `z.number().finite()` is used for the move payload; names are
    normalized to NFC before validation so decomposed Vietnamese works.
- **Phase 2 / Spec 10 decisions:**
  - `createRateLimiter` got an optional `burst` (default unchanged). The old
    cap of one second of allowance can never hold a token at 10 per minute.
    `/api/guest` uses `limitPerSecond` 10/60 with `burst` 10.
  - Room tests no longer use `boot()`: it ignores its port argument for a
    `Server` instance and always listens on 2568, which a running dev server
    can hold. The test listens on 2570 and wraps the server in
    `ColyseusTestServer`.
  - The `/api/guest` rate limit keys on `req.ip`. Behind a proxy this needs
    `trust proxy` set at deploy time (Phase 7), or all guests share one bucket.
  - Token lifetime is checked on the server only (`issuedAt` plus 180 days; a
    token dated in the future is rejected).
- **Phase 2 / Spec 11 decisions:**
  - Error text in the join modal is one fixed friendly message for any
    network failure or refusal; raw errors ("Failed to fetch") go to the
    console only. Name messages are mapped in `checkName` (zod's defaults read
    badly).
  - The spawn is applied by polling `playerStore.spawn` in the frame loop
    (`useSpawnTeleport`), not by a subscription, so a spawn that arrives
    before the physics body exists is still applied.
  - `net/connection.ts` validates the name again before joining (defence in
    depth); the server validates it for trust.
  - Gotcha: `npm run dev` fails if a dev server already holds :2567 or Vite's
    lock. For checks use `PORT`, `CLIENT_ORIGIN`, `VITE_SERVER_URL` and
    `vite --port N --bypass-lock`.
- **Phase 2 / Spec 14 decisions (deviations from the spec text):**
  - **Colyseus 0.18 has `onDrop` / `onReconnect` and the SDK reconnects by itself.** The spec
    assumed calling `allowReconnection` inside `onLeave` and a hand-written client retry loop.
    In 0.18 `onLeave` means "left for good" and a non-consented close goes to `onDrop` first.
    So the server holds the player in `onDrop`, and the client keeps the same `Room` object and
    only configures the SDK's own retry schedule from `net/reconnect.ts` (`reconnection.maxRetries`,
    `backoff`, `minUptime` 0). The spec's `client.reconnect(token)` is used only for the reload
    case (`resumeChurch`).
  - **`pagehide` leaves the room normally.** A closed tab sends a "going away" close, which the
    server reads as a drop, so the avatar would freeze for 20 s and break "closing a tab removes
    the avatar for everyone". `connection.ts` calls `room.leave()` on `pagehide` (not when the
    page is only going into the back/forward cache). Side effect: a plain reload also leaves
    normally, so it rejoins as a new player through the modal (the spec allows this). The
    sessionStorage resume only applies when the page did not run that handler (a crash, a
    killed process, a hard network drop). It was verified with the handler blocked.
  - **The hall number is sent in `state.hall`**, not read from metadata: the SDK's joined room does
    not expose metadata. Metadata is also set so a future hall list can read it.
  - **Retries cover about 7 s of the 20 s window.** The spec's 1, 2, 4 s schedule, 3 attempts.
    After that the client shows "Connection lost" while the server still holds the avatar for
    the rest of the window. A Rejoin in that time may land in another hall if the first is full.
  - **The pill shows "Hall N" only**, no player count: the shared 50 would be wrong when the dev
    override is set.
  - **After a reconnect the stored speed-check time is reset** (`onReconnect`), so time spent away
    is not treated as walking time. The client body is moved to the server's pose using the
    Spec 12 correction path.
  - Test gotchas: Playwright's offline emulation applies to the whole browser, so a second tab
    cannot load while one tab is "offline". Run the server with `apps/server` as the working
    directory (`tsx` needs its `tsconfig` for decorators).
- **Guest-first identity:** guests get a signed token so they can play in one
  click. A later upgrade to a full account keeps their data.

## Session Notes

- `docs/project-plan.md` is the source of truth for phases, the performance
  budget, the safety plan and risks. The `context/` files are the working
  specs derived from it.
- **Auth:** `ChurchRoom.onAuth` now requires a signed guest token (Spec 10).
  Before a public deploy, set `GUEST_TOKEN_SECRET` (≥ 32 chars) and
  `trust proxy` for the per-IP limit.
- CI (`.github/workflows/ci.yml`) has not run remotely: no GitHub remote
  exists and nothing is committed yet. The repo was `git init`ed; committing
  and pushing happen only when the user asks.
- No `.env` files exist. Defaults in the config modules cover local dev; copy
  `.env.example` if you need to override.
- `npm install` blocks some install scripts (`esbuild`, `msgpackr-extract`).
  Everything works without them (prebuilt binaries / optional native speedup).
