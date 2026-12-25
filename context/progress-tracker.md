# Progress Tracker

Update this file after every meaningful implementation change. Keep entries short: what shipped, key decisions, what is still unchecked. Phases are defined in `docs/project-plan.md` §5.

## Status at a glance

| Phase                   | Specs | State                                                                                                       |
| ----------------------- | ----- | ----------------------------------------------------------------------------------------------------------- |
| 0 Foundations           | 01–03 | Done. Remote CI passed on commit fa06c28.                                                                   |
| 1 Single-player         | 04–08 | Done in code. Real laptop/phone performance check open.                                                     |
| 2 Multiplayer core      | 09–14 | Done in code. Two-device walk-through open.                                                                 |
| 3 Social layer          | 15–21 | Specs 15–20 and unit 3.13 done. **Unit 3.14 (phase verification) open.**                                    |
| 4 Church interactions   | 22–28 | Done in code, scripted verification run 2026-12-18. Real-device/ear checks open.                            |
| 5 Art, polish, mobile   | 29–42 | Specs 29–37 built (partly against fixtures); 38–42 partly done; 43 (kit furniture), 44 (park), 45 (church) and 46 (8 m church), 47 (church roof) and 48 (avatar and outfits) built; user acceptance and real-device checks open. |
| 6 Accounts, persistence | 49–53 | Spec 49 (accounts) built 2026-12-25; live sign-up and second-profile sign-in checked. Spec 50 (profile) built and checked with two browser profiles. Spec 51 (visit streak and badges) built and checked as a guest. Spec 52 (unlockables) built with an empty reward list. Spec 53 (friends, friend's hall, verification) built and checked 2026-12-25. |
| 7+ Events, admin, launch | -    | Not started.                                                                                                |

## In Progress / Next Up

0. **Spec 49: live check done 2026-12-25** (Clerk development instance "Church Online", email code only, `+clerk_test` address): a guest posted a request and lit a candle, signed up (the guest row was linked in place), and a second browser profile signed in and saw the request as "Yours". Run with a temporary wider clock tolerance because this PC clock was about 100 s fast; **sync the clock before signing in locally**. Not checked: sign-out, the candle as seen by the second profile, Clerk form focus, keyboard and 375 px. **Spec 50 (profile) built 2026-12-25** (see Completed). **Spec 51 (visit streak and badges) built 2026-12-25** (see Completed). **Spec 52 (unlockables) built 2026-12-25**, system only: the reward list ships empty until reward models exist (see Completed). **Spec 53 (friends, friend's hall, Phase 6 verification) done 2026-12-25** (see Completed). Left for Phase 6: the gaps listed there, then the user's acceptance.
- **Fixes for the problems seen in Spec 53:** Specs 54 (spawn on a free slot) and 55 (teleport send hold) done 2026-12-25 (see Completed). Spec 56 (test database isolation) done 2026-12-25 (see Completed); remote CI passed.
1. **Phase 5 art (Specs 39, 40, 41):** blocked on real models and a rigged avatar; `toktx` must also be installed. The user decides who makes the art. Needed: `assets-src/export/<class>/*.glb`, a licence row per asset in `art-style-guide.md`, then `npm run assets:build`, `assets:check`, `assets:fit`.
- **Spec 44 (park): built 2026-12-24** (see Completed). The user still judges the look in game.
- **Spec 46 (taller church, 8 m): built 2026-12-24** (see Completed). The user still walks it and accepts the height.
- **Spec 47 (church roof): built 2026-12-24** (units 5.47–5.48; see Completed). The user still walks around the church and accepts the roof.
- **Spec 45 (church building): built 2026-12-24** (units 5.42–5.44; see Completed). This approves building from kit pieces with no lightmap (guide §8, §12). Style (user): stone walls with wood posts, round arched windows with a `glassBlue` pane, warm wood (`woodWarm`), round arches over the doorways, a `roseDust` aisle runner, a low gable on the church front.
2. **Spec 38 unit 5.24:** the user walks the four areas on all presets, day and evening, to confirm or tune `palette.ts` and the evening colors.
3. **Spec 42:** real-device performance and Phase 5 verification (see "Not checked" under Phase 5).
4. **Phase 3 unit 3.14:** hand checks (two-player walk-through, word lists, report row in the database, mute/block with three tabs, rate limit, accessibility).
5. **Manual checks never run:** Spec 08 (laptop 60 fps, phone 30+ fps on Super light, throttled 4G), Spec 14 (two devices), Spec 35 device matrix (every row "not run").
6. **Ask the user for `apps/server/prisma/seed-data/verses.json`.** No scripture is written by the assistant; only dev placeholders exist.
7. **Housekeeping:** propose ticking Phase 0–2 checkboxes in `docs/project-plan.md` (protected, never edited silently). Phase 1 after its performance check; Phase 2 after the two-device check.

## Completed

### Phase 0 — Foundations (specs 01–03)

- Monorepo with npm workspaces, `packages/shared`; ESLint, Prettier, Vitest; Vite + React + Tailwind v4 client shell; Express + `ChurchRoom` server shell; client–server connection; GitHub Actions CI.

### Phase 1 — Single-player prototype (specs 04–08)

- **04 Scene and loading:** R3F canvas, sky, ground, loading screen, status pill.
- **05 Grey-box church:** `shared/world.ts` (areas, spawn, bounds, `areaAt`); courtyard 30×30 at the origin, nave 20×40 north, chapel 12×12 east of the nave, garden 40×30 south; Rapier colliders (`@react-three/rapier` 2.2.0); doorways 3 m wide; no roofs.
- **06 Character controller:** `ecctrl` 2.0.2 (no built-in camera or keyboard, so `Player` forwards keys each frame); `WALK_SPEED` 3, `RUN_SPEED` 6; placeholder capsule avatar with idle/walk/run.
- **07 Camera and click-to-move:** custom `CameraRig` (orbit 10°–70°, zoom 2–10 m, Rapier ray pulls the camera in front of walls); click-to-move through ecctrl's joystick input with stuck detection.
- **08 Graphics presets:** Super light / Balanced / Beautiful (`settings/graphicsPresets.ts`), auto-detect (Beautiful is never automatic), lazy bloom, settings modal, dev stats overlay. Draw calls at spawn: 21 / 41 / 58.
- **Not verified:** 60 fps on a mid laptop, 30+ fps on a low-end phone, and "≤ 8 s on throttled 4G" (the throttle was not applied in the first test; see Spec 37 for the later numbers).

### Phase 2 — Multiplayer core (specs 09–14)

- **09 Protocol and room state:** shared `MESSAGE`, `moveMessageSchema`, name rules (2–20 chars, NFC), `spawnPositionFor`; server `Player` schema, token-bucket `rateLimiter`.
- **10 Guest identity:** `POST /api/guest` (10/min per IP) issues an HMAC token (180 days); `onAuth` verifies it. `GUEST_TOKEN_SECRET` is required in production. Behind a proxy, set `trust proxy` (Phase 7) or all guests share one bucket.
- **11 Join flow:** `joinChurch(name)` / `leaveChurch()`, `JoinModal`, spawn teleport. Input is gated in the `Player` frame loop until connected.
- **12 Movement sync:** `validateMove` (speed tolerance 9 m/s, elapsed clamp 0.05–1 s, y range), `positionCorrection`, 12 Hz sender (about 0.7 KB/s). A move closer than 0.05 s to the last is dropped silently. Pose `y` is feet height.
- **13 Remote players:** snapshot interpolation (100 ms delay), instanced remote avatars, name tags (max 12, within 20 m). Raw `instancedMesh` instead of drei `<Instances>`.
- **14 Presence and reconnect:** Colyseus 0.18 `onDrop` / `onReconnect` with a 20 s grace window; the client keeps the same `Room` and configures the SDK retry (1, 2, 4 s); `pagehide` leaves normally; halls ("Hall N", cap 50) with the number in `state.hall`.
- **Not verified:** two real devices over Wi-Fi, visible smoothness, server CPU with 5+ walking clients, Super light with 5+ real players.

### Phase 3 — Social layer (specs 15–21)

- **15 Moderation v1:** server-only word lists (`wordlists/en,vi`), `textFilter` (masks, never refuses), `chatGuard`, name filter in `onAuth` (`name_not_allowed`). **The lists are a hand-written starter; replace with a vetted list before public launch.**
- **16 Chat and bubbles:** `chat` → zod → guard → filter → `deliverChat`; `CHAT_MAX_LENGTH` 200; rejection replies limited to 1/s; bubbles expire from client arrival time, max 13 on screen.
- **17 Mute and block:** the client sends its whole `blockList` (keyed by pseudonymous `userKey`); the server sends only `hiddenPlayers` ids. Hidden players are still in `state.players` (a modified client could show them). People panel with inline Mute/Block buttons.
- **18 Report a player:** Prisma 7.10.1 + Postgres 17 (`docker compose up -d`, host port 5433, use `127.0.0.1`); `Report` table; limits in the room (burst) and per guest (self, duplicate, 3 per 10 min; in memory, a restart resets them); `ReportModal`.
- **19 Emote wheel:** wave, bow, pray, kneel; `Player.emote` is separate from `Player.anim`; a timed emote sent again while running is ignored; sit moved to Phase 4.
- **20 Avatar creator:** `bodyPreset` (child 0.75/0.85, man 1.0/1.05, woman 0.95/0.9) and `outfitColor` (8 colors, default man + gold); `invalid_avatar` join error; preview in a second canvas (kept after a 6× CPU-throttle check).
- **21 Avatar persistence (unit 3.13):** `church.avatar` in localStorage, read field by field, saved only after a successful join; a refused avatar resets to the default.
- **Unit 3.14:** doc updates done (2026-12-17); verification checks **not run**.
- **Not verified:** 375 px layouts, keyboard-only flows, real-device creator and preview, a loop of 10+ creator open/close cycles.

### Phase 4 — Church interactions (specs 22–28)

- **22 Interaction system:** `shared/furniture.ts` and `interactables.ts` (16 nave pews of 6 seats, 7 benches of 2, one candle stand with 12 slots, `wall:prayer` at (-13, 0), `board:welcome`); `pickInteractable` with hysteresis; one instanced furniture mesh; `E` key and Interact button. Each feature registers its own action (`ui/hud/<name>Action.ts`).
- **23 Sit:** messages `sit`, `stand`, `sitRejected`; server `seatService` is the only writer of `seats`; the local body is held as a fixed Rapier body while seated; `seatId` stays apart from `anim`. Stress test: 20 and 50 clients, 0 duplicate seats.
- **24 Database tables and seed:** migration `20261218000000_add_phase4_tables` (`Candle`, `PrayerRequest`, `PrayerAck`, `DailyVerse`); idempotent seed. **Placeholder verses must never reach production.**
- **25 Candle stand:** 3 per guest, 24 h, private by default, text masked; world-wide registry (needs one server process); expiry on `this.clock`.
- **26 Prayer wall:** REST API (4 routes, per-IP limiter), `Pray` is one transaction; author name is not stored or shown; flagged requests stay `pending`.
- **27 Daily verse:** public route, day index by UTC, cache with last-good-copy fallback.
- **28 Ambient audio:** synthesized placeholder sounds only (Howler 2.2.4), `church.audio` settings, Audio tab. No real music or files yet.
- **Verification run (2026-12-18, script clients plus one Chromium):** seats, candles and prayers survive a server restart; races give no duplicate seat; private intention not found in any client's bytes; `<img onerror>` text shows literally; 0 B/s idle, 638 B/s with 5 walking clients; memory flat over 150 join/sit/stand/leave cycles; clean `npm ci` passes (fixed `db:seed` to run `prisma generate` first).
- **Open finding:** after `Esc`, focus returned to the page body, not a control (addressed in Spec 34 for `Modal`).
- **Draw calls (PC Chromium, CPU 6×):** courtyard 26 / 50 / 67 on Super light / Balanced / Beautiful; nave with 44 seated avatars 23 / 47 / 64.
- **Not verified:** a second real device, two real browser profiles, hearing the audio, touch walking, a real candle expiry.

### Phase 5 — Art, polish, mobile (specs 29–42)

- **29 Art direction and palette:** `context/art-style-guide.md`; `game/scenes/palette.ts` is the only place with scene colors; `ui/contrast.test.ts` audits the tokens.
- **30 Church and props models:** manifest + loader (R3F `useLoader` with `GLTFLoader`, not drei `useGLTF`, so no gstatic URL is bundled); each area falls back to the grey-box; decor in `shared/decor.ts`; lightmap channel 1. Built against fixtures.
- **31 Rigged avatar:** contract in guide §13 (1.4 m, one skinned mesh, ≤ 5k triangles, ≤ 30 bones, eight clips) checked by `avatarContract.ts` and `assets:fit`; `RigController` state machine; LOD with 6 / 12 / 16 rigged avatars, far look is a capsule. Fixture only.
- **32 Outfit system:** `outfitStyle` (`outfit-1..3`) in shared, server, client and creator; `_OUTFIT_MASK` shader tint; body + style = 2 draw calls per rigged avatar. Fixture only.
- **33 Asset pipeline:** `tools/asset-pipeline/` (`assets:build`, `assets:check`; gltf-transform, Draco, KTX2 via a `toktx` wrapper); five self-hosted decoders and an empty manifest are committed; CI runs `assets:check`. First real `toktx` run on 2026-12-24 (fixtures only, see Spec 39).
- **34 UI design pass:** motion and z-index tokens, `Modal` focus return, player card, Controls tab, reduced-motion rule; Radix Tooltip not added.
- **35 Mobile controls:** floating joystick (left half of the canvas), pinch zoom, tap-to-walk thresholds, safe areas, keyboard inset, `frameloop="never"` while the page is hidden. **No real-phone run.**
- **36 Lighting and particles (optional):** day/evening mood (`church.lighting`), candle glow, light shafts, dust motes. Evening colors and effect cost are unmeasured.
- **37 Performance pass (partly done):**
  - Dev measurement hook: `await window.__churchPerf.sample(30)`.
  - Initial download 4040.6 KB of 15000 KB (no models).
  - Load time: 3.1 s on 9 Mbps / 100 ms; **12.3 s on Slow 4G (miss vs 8 s)**. Cause: one 2.16 MB gzip JS chunk. Proposed fix (needs the user's decision): split a loading shell from a lazy 3D world, serve brotli.
  - Fixes: the creator modal was cut off in windows 600–800 px high (now capped and scrolls); `prayerWall.test.ts` used a pinned clock (`npm test` is fully green).
  - Bundle safety checks done. Not run: usability test, art review, two-device test, phone checks, audio on devices, keyboard/screen reader pass.
- **38 Art direction sign-off (partly done):** style decided (soft, warm, chibi low-poly, flat color, no outlines; free packs plus Blender buildings; neutral symbols). Three contrast fixes applied (`--text-muted` `#6F5F4D`, `--bg-hud` alpha 0.70, `--border-focus` `#A87413`). **Palette walk and evening colors wait for the user.**
- **39 Models (not done; checked 2026-12-24 with test fixtures, no code or shipped asset changed):**
  - Unit 5.25 (model and bake): not started. No `assets-src/`, no Blender, no artist or pack chosen.
  - Unit 5.26: textureless fixtures built into a temp folder; all four areas and `prop-pew` loaded in the dev game with the self-hosted Draco decoder, no errors (courtyard first, the rest after the join).
  - A bad name stops `assets:build`; an over-limit triangle count builds but fails `assets:check` with a clear line.
  - KTX2 checked with a real `toktx` 4.4.2 (unpacked in a temporary folder with the user's permission): a textured `prop-pew` and an `area-nave` lightmap built, then loaded in the dev game with the self-hosted Basis transcoder, no errors.
  - **Open:** `toktx` is **not installed** on this machine; install KTX-Software (`tools/asset-pipeline/README.md`) before building real art.
  - Unit 5.27 (walk, sit, candles, decor tuning, throttled streaming, draw calls per preset): not started, needs real models.
- **40 Rigged avatar (not complete):** blocked on art. Unit 5.29 check added: `assets:check` fails an avatar with no texture or one that is not exactly 512×512. Only fixtures have exercised it.
- **41 Outfit system on the real avatar (not complete):** blocked on the model. Checked in the browser: the chosen look is saved to `church.avatar`, preselected on reload and sent on join.
- **42 Performance and verification (not complete), 2026-12-24:**
  - Fresh clone at 439dc03: typecheck, lint, format:check, test (1213 passed, 17 skipped), build, `assets:check` pass (Node 26, not the pinned 24). The earlier `format:check` flag on `ci.yml` was a local CRLF working copy.
  - Initial download 4016.6 KB of 15000 KB.
  - After the keyboard fixes: typecheck, lint, test (1230 passed, 17 skipped), build, `assets:check` pass; initial download 4017.1 KB.
  - Upstream: 768–784 B/s payload per walking client (5 clients); idle, one 15 B frame in 30 s.
  - XSS strings in name, chat and prayer request: shown literally or refused, no script ran (dev build; prayer used an in-memory store).
  - Keyboard: fixed the Settings Tab trap, the invisible tab-panel focus, and focus loss on post, pray, delete/keep, block/cancel/unblock, Safety unblock and chat collapse. `Esc` in the report dialog no longer also closes the People panel. A held button keeps focus across a window switch (unit test only). Join, chat, settings, creator, prayer wall, People panel, player card (nothing focusable), report dialog, emote wheel, candle and verse modals checked.
  - Keyboard, not exercised without a database: a successful report or candle, a loaded verse.
  - Still open: the creator name field, prayer and candle textareas and report radios disable while pending, which may drop focus; the server answers a schema-invalid name with 401 `invalid_token`; an avatar with several 512×512 textures passes the check.
  - Tests with a database and the Phase 4 regression (two clients sit, candle survives a restart, prayer prayed for by another): **not run**, the Docker daemon was not running.
  - **Not checked:** real art (none exists), real phones (none here), testers (none arranged), real audio (needs ears), screen reader (none used), remote CI (nothing pushed), Node 24 (machine has 26).

- **48 Avatar with priest and nun outfits (2026-12-24):** `assets:avatar` builds `avatar-base.glb` from
  KayKit's CC0 skeleton and clips plus generated meshes (Priest, Nun, Everyday). Vertex colors, no
  texture; `assets:check` now accepts an untextured avatar. The creator preview loads the avatar before the join. The user still judges the look in game.
  Checked in desktop Chromium: all three outfits in the creator; Priest walking and sitting on the courtyard
  bench (on the seat; the short legs point forward and do not reach the floor). Not checked in game: run,
  kneel, pray, wave, bow, Nun and Everyday outside the creator, a second player, a phone.
  The outfit color now tints all three outfits (cassock, dress and veil included); a ninth swatch, Black.

- **43 Kit furniture (2026-12-24, done, commit 4613daf):**
  - `npm run assets:kits` builds the five props from `assets-src/kits/`; pew, bench, candle stand, welcome board and prayer wall ship as models. No layout, collider, message or server change.
  - Each welcome board and prayer wall panel has a thin solid core, because the kit planks have gaps. Backrests are `woodDark` by a height trim.
  - Checked in Chromium (desktop, no database): two clients, sit in a pew and on a garden bench; holders line up under 12 injected candle flames; candle, prayer wall and welcome board prompts open; an empty manifest brings the grey-box back; no page errors.
  - Draw calls / triangles with models (grey-box in brackets), spawn: Super light 29 / 11.7k (26 / 2.3k), Balanced 60 / 24.2k (53 / 4.7k), Beautiful 77 / 24.2k (70 / 4.7k). Nave: 23 / 9.7k (23 / 2.3k), 54 / 22.2k (50 / 4.6k), 71 / 22.2k (67 / 4.6k). 100 fps on this PC.
  - **Not checked:** candles lit through the server (Docker not running, so no database), a real phone, frame rate on low-end hardware.

- **44 Park from the kits (2026-12-24, done):**
  - `npm run assets:kits` also builds `decor-fountain|tree|lantern|planter|flower-bed`, `area-courtyard` and `area-garden`. No collider, layout, message or server change; `shared/decor.ts` untouched.
  - Outdoor wall lines moved to `scenes/outdoorWalls.ts`, read by the colliders, the grey-box and the recipes.
  - Each area is two meshes: `floor` (slab and walkway, casts no shadow, which fixes shadow stripes seen in game) and the rest (hedges, tufts; the courtyard also keeps a plain 4 m north wall until Spec 45).
  - Choices (user): soft-palette flowers, continuous walkways to the doors, warm stone fountain with pale water, light greenery. `tree_default` is widened so the trunk reads; its crown starts above 1.4 m. No emissive lantern glass (one material per decor file).
  - Checks: typecheck, lint, test, build, `assets:check` (12 assets), `assets:fit` pass. `format:check` flags only `ci.yml` and local `.playwright-mcp` output.
  - In Chromium (desktop, no database): walked courtyard to garden through the doorway; sat on one garden bench; prayer wall and welcome board prompts show; click-to-move works. Throttled production build (1.6 Mbps, 150 ms): courtyard model loaded before the join, garden and decor after it.
  - Draw calls / triangles at spawn: Super light 25 / 29.7k, Balanced 49 / 60.1k, Beautiful 66 / 60.2k (with Spec 43 only: 29 / 11.7k, 60 / 24.2k, 77 / 24.2k). Initial download 4043.5 KB (models 26.4 KB).
  - **Not checked:** the other five garden benches, walking around every decor item (colliders are unchanged), flicker and camera against hedges by eye in motion, a real phone, low-end frame rate.

- **45 Church from the kits (2026-12-24, built; the user still walks it):**
  - `npm run assets:kits` also builds `area-nave`, `area-chapel`, `decor-altar` and the church front in `area-courtyard`. No collider, layout, message or server change. No lightmap.
  - Style (user): stone walls with wood posts in `woodWarm`, round arched windows with a `glassBlue` pane, round arches over the doorways (from 2.6 m), `roseDust` aisle runner, low gable.
  - Chapel: windows in the north and south walls, plain behind the candle stand. No windows in the nave wall shared with the chapel. The nave light shafts now start at the real windows.
  - One change outside the recipes: the sun got a shadow normal bias (0.2), because lit walls striped themselves.
  - Checks: typecheck, lint, test (1283 passed, 17 skipped), build, `assets:check` (15 assets), `assets:fit` pass. `format:check` flags only `ci.yml` (line endings, unchanged) and local `.playwright-mcp` output.
  - Chromium (desktop, no database): walked the courtyard-nave, courtyard-garden and nave-chapel doorways both ways by keyboard; sat in one pew; a second player's name tag and chat bubble read against the walls; 12 injected candle flames glow clearly; an aborted nave file and a broken chapel file left the grey-box in the nave.
  - Draw calls / triangles. Spawn, same day and evening: Super light 20 / 37.6k, Balanced 39 / 75.9k, Beautiful 56 / 76.0k. Nave (0, -23), day: 15 / 26.2k, 34 / 64.6k, 51 / 64.6k. The nave, chapel, courtyard and altar models total about 16k triangles. Initial download 4047.5 KB (models 29.9 KB).
  - The evening interior is as dim as the evening courtyard: the Spec 36 mood, left for the palette walk.
  - **Not checked:** candles lit through the server (no database), walking every pew row and sitting in each, doorways on every preset, the chapel grey-box by eye, a real phone, low-end frame rate, flicker in motion by eye.
  - Proposed plan tick (the plan is not edited): "Model the church and props in Blender", reworded to "Build the church and props models (kits or Blender)".

- **46 Taller church (2026-12-24, built; the user still walks it):**
  - Nave, chapel and church front are 8 m in the models, grey-box and colliders (`CHURCH_WALL_HEIGHT`); the courtyard wings stay 4 m. Two 4 m tiers, upper windows above the lower ones, wall closed over each doorway, pillars 8.2 m, gable on top. No layout, shared, server or message change; no camera change.
  - **One change the user should judge:** the taller walls left the whole evening nave floor in shadow (pew area about 20% darker at the same spot), so the evening `hemisphereIntensity` went from 0.55 to 0.7 (`lightingMoods.ts`). It also lifts the evening courtyard and garden. Measured after: pew area 43.9 against 44.6 before (0–255).
  - Checks: typecheck, lint, test (1294 passed, 17 skipped), build, `assets:check` (15 assets), `assets:fit` pass. `format:check` flags only `ci.yml` (line endings, unchanged) and local `.playwright-mcp` output.
  - Chromium (desktop, no database), all three presets, day and evening: courtyard-nave and nave-chapel doorways both ways, the gaps between the pew rows from the aisle to both sides. With the area models blocked, the grey-box is 8 m with 4 m wings and both doorways pass. No see-through seen against the nave wall.
  - Draw calls / triangles (Spec 45 in brackets). Spawn: Super light 20–21 / 43.6k–44.3k (20 / 37.6k), Balanced 39 / 87.9k (39 / 75.9k), Beautiful 56 / 87.9k (56 / 76.0k). Nave: 15 / 32.2k (15 / 26.2k), 34 / 76.6k (34 / 64.6k), 51 / 76.6k (51 / 64.6k). Church models 22.1k triangles (limit 60k). Area files: courtyard 31.9 KB, nave 22.5 KB, chapel 10.2 KB (limit 1.5 MB). Initial download 4049.4 KB.
  - **Not checked:** sitting in the pews, the garden doorway (unchanged), the camera at every wall and the steepest angle by hand, candles through the server (no database), a real phone, low-end frame rate, flicker in motion by eye.

- **47 Church roof (2026-12-24, built; the user still accepts it):**
  - Pitched roofs over the nave and chapel, hidden while the local player is inside; hull colliders stop the camera while they are shown. The low front gable and beam are gone from the courtyard model, and the pillars under the roof stop at 7.9 m. Client only; no layout, shared, server or message change; no camera change.
  - Defaults used (spec §10): `woodWarm` roof, nave ridge 12 m, chapel ridge 10.5 m, no view into the church from outside.
  - **One reading of the spec to note:** the 8 m eaves line is on the outer wall face. On the wall's centre line the wall tops showed through as a pale strip.
  - Checks: typecheck, lint, test, build, `assets:check`, `assets:fit` pass. `format:check` flags only `ci.yml` (line endings, unchanged) and local `.playwright-mcp` output.
  - Chromium (desktop): both church doorways both ways by keyboard; roof seen from courtyard, garden, east side and raised views; orbit at full zoom and steep pitch against the west wall; click-to-move ignored through the roof and works through the doorway; grey-box with the area models blocked; a second player's name tag and bubble seen from outside. All three presets, day and evening, at spawn, garden and nave.
  - Draw calls / triangles, day. Spawn: Super light 22 / 43.6k, Balanced 43 / 87.9k, Beautiful 60 / 87.9k. Garden (0, 38): 25 / 50.4k, 44 / 94.7k, 61 / 94.7k. Nave (0, -23): 15 / 32.2k, 34 / 76.5k, 51 / 76.6k.
  - **Open finding (older than the roof, same with it removed):** standing in the middle of the nave-chapel doorway with the camera to the south at the steepest angle, the camera ends up inside the arch and the player is hidden. The arch (2.6–4 m) has no collider. Not fixed: it needs a camera or collider change outside this spec.
  - Also checked at the steepest angle and full zoom: inside the nave, chapel and front doorway, and outside the front, north, west and chapel walls; the player stayed visible.
  - **Not checked:** every angle and position along the outer walls, the garden doorway, sitting in the pews, a real phone, low-end frame rate, flicker in motion by eye.

### Phase 6 — Accounts and persistence (specs 49–53)

- **49 Accounts and guest upgrade (built 2026-12-25; "done when" not yet shown with real Clerk).**
  - `User` table and migration `add_users` with a backfill; foreign keys on the four tables. `User.id` is the guest id.
  - `services/identity.ts` decides who a token belongs to, for `onAuth` and REST (`requireUser` replaces `requireGuest`); `POST /api/account/link`; ban checks on join and REST writes.
  - Client: `net/authSession`, `ui/auth/` with `@clerk/react` in a lazy chunk (33 KB gzip, not downloaded by guests), Clerk's form inside the creator.
  - Decisions taken where the spec was silent: the sign-in button does not auto-join (the player presses Enter); `CLERK_SECRET_KEY` is optional in production too; a banned guest is refused at link and not linked; while the database is down, bans and upgraded guest tokens cannot be checked.
  - Checks: typecheck, lint, tests (with and without a database), build, `assets:check` pass; `format:check` flags only `ci.yml` (line endings) and local `.playwright-mcp` output. Migration tried on a database holding old rows: all kept, users backfilled. Chromium, no real keys: guest joins with no sign-in code; with an unreachable key the fixed message and "Play as guest" work; 375 px fits.
  - **Not checked:** a real Clerk sign-up, sign-in, sign-out or token; Clerk's form in the dialog (focus, keyboard, 375 px); two browser profiles; CI (nothing pushed).

- **50 Profile (2026-12-25, done):** units 6.4–6.5.
  - `Avatar` table (migration `add_avatar`), saved by the server on an accepted join; `GET /api/profile`; Profile
    button and read-only modal; creator prefilled from the account.
  - Decisions where the spec was silent: "Enter the church" waits while an account's session or profile is loading
    (otherwise a quick press would overwrite the saved look with the device's); the "Sign in to keep your profile"
    line shows only when accounts are configured; a device with no token is not asked for one.
  - Checks: typecheck, lint, tests (1429 passed, 26 skipped without a database; 1454 passed, 1 skipped with one),
    build, `assets:check` pass; `format:check` flags only `ci.yml` (line endings) and local `.playwright-mcp` output.
    Migration applied to the existing database and to a fresh one.
  - Chromium with the Clerk development instance (one more `+clerk_test` user made; clock tolerance widened for the
    run and reverted, the PC clock is still about 100 s fast): sign up, pick a name and look, enter; a second browser
    profile with a different device choice signs in and the creator and profile show the account's. Keyboard open,
    close and focus return; 375 px HUD and modal; guest profile; markup names refused by the name rules; no database
    shows the fixed line and play goes on.
  - **Not checked:** sign-out in the browser (unit test only), a second physical device, a real phone, widths under
    375 px, CI (nothing pushed).

- **51 Visit streak and badges (2026-12-25, done):** units 6.6–6.7.
  - `Visit` and `Badge` tables (migration `add_visits_badges`), recorded and awarded by the server on an accepted
    join and after a lit candle; `streak` and `badges` in `GET /api/profile` and the Profile modal.
  - Decisions where the spec was silent: the profile answers 503 if the streak or badges cannot be read; the
    client skips a badge id it does not know; icons are `CalendarDays` and `Flame`.
  - Checks: typecheck, lint, tests (1457 passed, 30 skipped without a database; 1486 passed, 1 skipped with one),
    build, `assets:check` pass; `format:check` flags only `ci.yml` (line endings) and local `.playwright-mcp` output.
  - Chromium, as a guest: a new guest shows 1 day and no badges; after six earlier days and ten candles were
    seeded in the database, the next join gave both badges; 375 px and keyboard focus return checked. The test
    rows were removed.
  - **Not checked:** a second browser on one account (the data is read by user id, as the profile is), a badge
    awarded by a real tenth candle in the browser (room test only), a real phone, CI (nothing pushed).

- **52 Unlockable outfits and candle styles (2026-12-25, system built; rewards waiting for art):** units 6.8–6.9.
  - `shared/unlocks.ts` (empty) and `CANDLE_STYLES` (`classic`); `Candle.styleId` (migration `add_candle_style`);
    `services/unlockService.ts`; a locked outfit is refused on join (`invalid_avatar`), a locked candle style on
    lighting (`locked`); locked cards in the creator and candle modal; the profile lists items by label.
  - Decisions where the spec was silent: the candle check is in the room handler, not the candle service; items
    count as unlocked even before an `Avatar` row exists; the profile skips an item it does not know; a client
    asks a guest's profile in the creator or candle modal only once there is something to earn.
  - Checks: typecheck, lint, tests (1492 passed, 31 skipped without a database; 1522 passed, 1 skipped with one),
    build, `assets:check` pass; `format:check` flags only `ci.yml` (line endings) and local `.playwright-mcp` output.
  - Chromium at 375 px with a temporary test list (removed): locked and unlocked outfit and candle choices, arrow
    keys skip a locked card, a saved locked look is refused, a granted badge unlocks and saves both items. With the
    shipped lists the creator and candle modal read as before. No 3D code changed, so no new draw calls.
  - **Not checked:** lighting a candle in the browser (room tests only), a signed-in account, a real phone, CI
    (nothing pushed).
  - **When reward art arrives** (spec §4): add the mesh or candle look, then the `UNLOCKS` entry and a licence row.
    Deploy client and server together: an older server refuses a `lightCandle` with `styleId`. The plan's
    "Unlockable outfits and candle styles" item stays unticked until then.

- **53 Friends, friend's hall and Phase 6 verification (2026-12-25, done):** units 6.10–6.12.
  - `Friendship` table (migration `add_friendship`); `friendRequest` message; `services/friendService.ts`,
    `presenceService.ts`; four `/api/friends` routes; Friends panel, "Add friend" in the People panel;
    `net/hallSwitch.ts` (join first, then leave). `withTimeout` moved out of `identity.ts` to share it.
  - Decisions where the spec was silent:
    - The request limit is per user, so changing hall does not reset it.
    - A hall is shown only when both block lists have reached the server, and the viewer is in a hall too.
    - The panel also lists "Sent" requests with Cancel (the spec's screen row omits them, its REST row has cancel).
    - The list is also fetched on entering a hall, so the button can show the count.
    - No Friends button when accounts are not configured.
    - A full friends list answers `RATE_LIMITED` (429), as the prayer wall's daily limit does.
    - Joining a friend who is in your room says so and does nothing.
    - At 375 px the button gap is smaller and the connection pill wraps (four buttons).
  - Checks: clean `npm ci` of the working tree without `.env`, then every CI step on an empty database: 1586 tests
    passed, none skipped; `format:check` flags only `ci.yml` (CRLF in this checkout; the committed file passes).
    A database with the Phase 4 schema and old rows migrated forward, and an empty one; no schema drift.
  - Chromium with the Clerk development instance (users `spec53-a/b/c+clerk_test`; clock tolerance widened for the
    run and reverted, the PC clock is still about 100 s fast; 2-player halls):
    - **Phase 6 "done when":** guest, public candle, sign up, sign in on a second browser profile: same name, look,
      7-day streak, badge and candle ("yours"). The six earlier visit days were seeded in the database.
    - Request, repeat, accept, decline/cancel (component tests), remove, join across halls (also while seated),
      full hall, friend gone, same hall; block hides both halls and the route answers 404; unblock restores it.
    - No token 401, guest 403 on routes and `not_member` by script; other users' ids 404 (tests); 150 reads in
      parallel gave 60 then 429. No secret or email in the built bundle or server logs.
    - Keyboard and 375 px for the panel; guest play with no Clerk keys and no database.
  - Download 4090.7 KB of 15000 (Spec 37: 4040.6). Load 3.3 s on 9 Mbps/100 ms (3.1), 12.4 s on Slow 4G (12.3,
    the known miss).
  - **Not checked:** a second physical device, a real phone, a screen reader, sign-out in the browser, a friend's
    hall after a network drop, Node 24 (machine has 26), remote CI (nothing pushed). Specs 49–52 "definition of
    done" boxes are left unticked: not every unit check in them was re-run.
- **54 Spawn on a free slot (2026-12-25, done):** unit F.1.
  - `freeSpawnPosition` in `shared/src/world.ts`, used by `ChurchRoom.onJoin`. No schema, message or client change.
  - Room test seen failing first (the third joiner landed on the second, distance 0).
  - Checks: typecheck, lint, tests without a database (1560 passed, 32 skipped), build pass; `format:check` flags only
    `ci.yml` (line endings) and local `.playwright-mcp` output.
  - Chromium (no database), join A and B, A leaves, C joins: failed at first (the Spec 55 bug put C back on top of
    B); **passed after Spec 55**, five rounds, C 0.95 m from B each time.
  - **Not checked:** database tests, CI (nothing pushed).

- **55 No stale pose after a teleport (2026-12-25, done):** unit F.2.
  - The sender holds after `expectPose` until `teleportApplied` (2 s fallback), called by `useSpawnTeleport` and
    `useRespawn` through `net/localPose.ts`. `ARRIVAL_RADIUS` and the target argument are gone. No server change.
  - Sender tests seen failing first.
  - Browser counts of `move rejected` before → after (joiner on a slot 0.95 m from the spawn, no database):
    - Three tabs, no throttling, 10 such joins: **7 → 0** (the joiner stood inside the other player in 3 of 5
      rounds → 0).
    - Two tabs, 4× CPU, 10 joins: 1 → 0. 6×: 0 → 0. A fresh tab per join, 4×: 0 → 0. These two-tab runs rarely
      trigger the bug, so the three-tab run is the real evidence.
  - Other paths after the change, 2-player halls, no rejection: bench sit and stand, respawn (body forced outside
    the world), reconnect (socket closed with 4010), friend's-hall switch (only the friend lookup and its token
    stubbed; not run with real accounts).
  - Checks: typecheck, lint, tests without a database (1562 passed, 32 skipped), build pass; `format:check` flags
    only `ci.yml` (line endings) and local `.playwright-mcp` output.
  - **Not checked:** database tests, a real device, a real network loss, CI (nothing pushed).
  - Re-checked 2026-12-25 against the spec: diff matches; typecheck, lint, tests (1562 passed, 32 skipped), build
    pass; a temporary test on the committed (old) sender sent the origin flagged `teleport`, as §2 describes.
    Browser checks not re-run.

- **56 Tests never use the development database (2026-12-25, done):** unit F.3.
  - `apps/server/vitest.config.ts` and `src/testSetup.ts` (`DATABASE_URL = TEST_DATABASE_URL ?? ""`); the root
    config lists `apps/server` as a project; CI sets `TEST_DATABASE_URL`. No production code change.
  - Development rows (`User|Candle|Report|PrayerRequest|Friendship`):
    - Before: one room test run from `apps/server` took them from 1443|1|0|3|0 to 1463|1|0|3|0.
    - After: the whole suite from the root (1562 passed, 32 skipped) and from `apps/server` (508 passed, 32
      skipped) left them at 1463|1|0|3|0.
  - With `TEST_DATABASE_URL` (a new local `church_test`, documented steps): 1593 passed, 1 skipped; rows only in
    `church_test`. CI-like run (`CI=1`, fixture seed): 1594 passed, none skipped. `CI=1` without the variable
    fails and names it.
  - Rows written by earlier runs are still in the development database (not removed, spec default).
  - Remote CI passed on commit 4a5c53b (207 test files, none skipped). The first run failed on a timing fault
    in `ChurchRoom.seats.test.ts` (a 1 m move judged over about 110 ms), older than this spec; the test now
    ages the accepted pose instead of sleeping.

## Open Questions

- **Clergy outfits (Spec 48):** should the crosses in the reference picture be added? Bow uses a stand-in clip (pick up):
  the user accepts it or supplies one. `pray` and `kneel` are posed in code (user asked, 2026-12-24). Any player can look
  like clergy, so others may take them for real clergy; no rule or notice covers this yet.

Each spec used the default shown; change it by editing the spec before building that part.

**Specs 43–45**

- Spec 44 (decided 2026-12-24): the limit for all visible props and decor is raised to **20k triangles** (guide §5); they total about 18.7k. The per-file checker limit stays 10k.
- Spec 43 (decided 2026-12-24): the limit for all visible props is raised to **12k triangles** (guide §5); the kit props total 10,926. The per-file checker limit stays 10k.
- Spec 45 (decided 2026-12-24): approved; nave, chapel and facade are built from kit pieces with no lightmap. Still proposed for the plan: reword "Model the church and props in Blender" to "Build the church and props models (kits or Blender)".
- Spec 43: the user judges in game whether the boards built from planks and posts look right. Kit pieces are kept under `assets-src/kits/` (default).

**Product and project**

- Final game name and branding? Denomination (neutral/ecumenical or one tradition)?
- Languages at launch (English, Vietnamese, both)? Minimum age? Can guests use free-text chat?
- Livestream source? Monetization? Partner churches?
- Hall selection to join friends (list, invite link, by name)? Phase 2 only shows the current hall.
- Changing the avatar inside the hall (today: rejoin). An in-world "change look" action?
- Final body preset names and outfit palette (placeholders child/man/woman + 8 colors).

**Moderation and content**

- Slow mode (Spec 15): who switches it on? Default: server config `CHAT_SLOW_MODE_SECONDS`, off.
- Vetted word-list source and licence for final English and Vietnamese lists.
- Verse source: translation, licence, languages, how many verses. **The user provides `verses.json`.** Day boundary: default UTC (Vietnam sees the change at 07:00).
- Music, hymns and sound effects: source and licence (plan §7). Phase 4 uses synthesized sounds only.

**Phase 4 defaults**

- Prayer wall position: default courtyard west side (`PRAYER_WALL` in `shared/furniture.ts`).
- Seats and candle slots: 6 per pew, 2 per bench, 12 slots. Design values, tune by walking.
- Pray while seated: default no (server ignores `emote` while seated).
- Candles: world-wide (not per hall), 3 per guest; owner cannot read a private intention back; what to do when all 12 slots stay full?
- Prayer wall: no author name stored; author sees the count on open/refresh (no live notification); no retention limit; flagged requests held until the Phase 7 moderator queue; 3 requests per guest per 24 h, and should guests post at all?

**Phase 5 defaults**

- Palette swatches and evening colors: the user, in game (Spec 38 unit 5.24).
- Who makes the art and under which licence (every asset needs a licence row in `art-style-guide.md`). Git LFS if the repo grows (default: plain git). Who models the buildings (the user until an artist is named).
- Decor (fountain, trees, lanterns, planters; altar as a plain stone table); keep the grey-box as a permanent fallback (yes); lightmap 1024 per interior area.
- Rigged count 6 / 12 / 16, far look a capsule; three placeholder outfit styles that fit every body, no skin or hair option; one base body with three scales.
- Help button and Tooltip (default none); area names Courtyard, Nave, Chapel, Garden.
- Mobile: run by joystick deflection, no handedness setting, landscape supported, minimum phones unconfirmed.
- Evening lighting: manual per-device setting, only ships if it fits the low-end phone budget.
- Load time: split a loading shell and serve brotli? Default: not done.
- Verification: which low-end and mid phones, who the three testers are, what is cut first if a budget is missed (effects, rigged count, texture sizes, geometry).

**Phase 6 defaults (Specs 49–53; each spec lists its own)**

- Spec 50: the profile is shown only, the creator edits on the next join; guests see it too, with a sign-in line.
- Spec 49 (built with these defaults): Clerk sign-in methods (email code, set in the Clerk dashboard); **minimum age for accounts (answer before public release)**; guest data is not merged into an existing account; account deletion waits for Phase 8.
- Spec 51 (built with these defaults): streak day is UTC; no pop-up when a badge is earned; no further badges.
- Spec 52: **which outfit and candle styles, from which badge, made by whom, under which licence?** No default; the reward list ships empty. Should any reward be for accounts only (default: no)?
- Spec 53 (built with these defaults): no setting to hide your hall from friends; blocking does not remove a
  friendship; 100 friends, 20 pending. **To confirm:** showing sent requests (a crafted client that asks someone who
  blocked them sees no "Sent" row; the server's hidden-player list already tells it that much).
- Decided 2026-12-25: Phase 6 starts before Phase 3 unit 3.14 and the Phase 5 real-device check (both still open).

### Proposals for `docs/project-plan.md` (protected; edited only when the user asks: Phase 5 ticks and notes)

- §5 Phase 6: tick the friends and "join friend's hall" items and the "done when" (Spec 53); leave "Unlockable
  outfits and candle styles" open until reward art ships.
- §4.4: add a `Badge` row (userId, badgeId, earnedAt); tick "Visit streak + simple badges" (Spec 51).
- §4.4: `User` has no `isGuest` column (a guest is `authProviderId == null`) (Spec 49).
- Tick Phase 0–2 checkboxes after their manual checks; Phase 3 after unit 3.14; Phase 4 (verified by script); do **not** tick Phase 5 until the real-device "done when" is shown. Tick "Final art direction" only after the palette walk.
- Move "Prisma + PostgreSQL set up" from Phase 4 to Phase 3 (done in Spec 18, `Report` only).
- §4.3 `Player` draft: `bodyPreset` (not `outfitPreset`), `outfitColor`, `outfitStyle`, `userKey`, `emote`, `seatId` kept apart from `anim`; sit moves from Phase 3 to Phase 4.
- §4.3 `Candle` has `expiresAt`, `ownerKey` and the public intention only. §4.4 `DailyVerse` uses `position` instead of `date`.
- §4.4: `Report`, candle, request and ack rows hold plain guest id strings (no foreign key to `User`) until Phase 6.
- §6: define "time to interactive on 4G" (passes on 9 Mbps, misses on Slow 4G). §7: asset sources so far are none; decoders are Apache-2.0 / MIT from `three`.

## Architecture Decisions

**Stack**

- **React Three Fiber + Three.js:** mature web 3D, small bundles, one React codebase for 2D UI and 3D.
- **Colyseus:** one room = one church instance, with state sync, matchmaking and reconnection. Capacity 50; overflow opens a new hall.
- **Client-authoritative movement with server sanity checks:** low server cost for a non-competitive game. Seats, candles, chat, roles and bans are server-authoritative.
- **npm workspaces with `packages/shared`:** messages, zod schemas and constants defined once.
- **PostgreSQL + Prisma:** relational data with typed queries and migrations.
- **Guest-first identity:** a signed token lets players join in one click; signing up (Clerk) fills `authProviderId` on the same `User` row, so nothing is copied.

**Tooling (versions pinned in `package-lock.json`)**

- Node 24 pinned in `.nvmrc` (dev machine runs 26). TypeScript 6.0 (`typescript-eslint` supports `<6.1` only). ESLint 10 with `no-restricted-exports` to ban default exports (`eslint-plugin-import` does not support ESLint 10).
- `@colyseus/sdk` (the 0.18 client; `colyseus.js` stops at 0.16). `@colyseus/core` + `ws-transport` + `schema` instead of the `colyseus` meta-package (it pulls uWebSockets.js from git).
- `.prettierignore` excludes `docs/` and `context/`. `vitest.config.ts` uses inline `projects`.
- Canvas uses `shadows="percentage"` (three removed `PCFSoftShadowMap`).
- Known console warnings: `THREE.Clock deprecated` (R3F internals) and Rapier's "deprecated parameters".

**Scene, controls and camera**

- Rapier WASM is inlined, so the client bundle is large (about 2.1 MB gzip JS); see the load-time question.
- `PhysicsWorld` (with its own `<Suspense>`) wraps `World` and `ReadySignal`, so the loading screen fades only after Rapier is ready.
- Floors are 4 cm boxes; the walkable surface is the ground collider (y = 0). Shared walls are drawn once. `WORLD_BOUNDS` = areas + 5 m.
- ecctrl floats the capsule, so it steps over 0.2 m. Position and velocity come from `handle.currPos` / `currLinVel` (no allocation). Spawn y is `SPAWN_POINT.y + PLAYER_HEIGHT / 2`.
- Custom `CameraRig` instead of ecctrl's camera (it cannot use Rapier colliders). Click-to-move uses ecctrl's `joystick` input and ignores clicks behind a nearer collider.
- Presets: pixel ratio 1 / 1.5 / 2, shadows off / 1024 / 2048, far 80 / 150 / 250. Auto-detect: low memory or touch with ≤ 4 cores gives Super light. A preset change across the antialias key re-creates the canvas (the player returns to spawn).
- The dev meter is a custom DOM overlay that turns `renderer.info.autoReset` off. Tooltips use the native `title`. Radix Dialog restores focus only to its own trigger, so `Modal` takes `returnFocusRef`.

**Networking**

- Zod 4 `z.number().finite()` for payloads; names are NFC-normalized so decomposed Vietnamese works.
- Join errors show one fixed friendly message; raw errors go to the console. `net/connection.ts` validates the name again before joining.
- The spawn is applied by polling `playerStore.spawn` in the frame loop, so a spawn that arrives before the physics body exists still applies.
- Colyseus 0.18: `onLeave` means "left for good"; a non-consented close goes to `onDrop` first. The hall number is sent in `state.hall` (the SDK room does not expose metadata). The pill shows "Hall N" only (the dev capacity override would make a shared "/50" wrong).
- `createRateLimiter` has an optional `burst`. Room tests use their own ports (not `boot()`, which ignores its port argument).

**Gotchas**

- `npm run dev` fails if another dev server holds :2567 or Vite's lock. For checks use `PORT`, `CLIENT_ORIGIN`, `VITE_SERVER_URL` and `vite --port N --bypass-lock`.
- Playwright offline emulation applies to the whole browser. Run the server with `apps/server` as the working directory (`tsx` needs its `tsconfig` for decorators).
- Use `127.0.0.1`, not `localhost`, in `DATABASE_URL` on Windows.
- The server `dev` script uses `node --watch`, not `tsx watch`: under `concurrently` on Windows, `tsx watch` hung the server at the first lazy import (the database client).
- Clerk tokens live 60 s: a PC clock that runs fast makes the server refuse them (`session token refused`). Sync the clock.

**Phase 6 (user, 2026-12-25)**

- Sign-in with Clerk (not Supabase Auth). Only the plan's two badges. Rewards are new models made later, so the unlock system ships with an empty list. Friends are added from the People panel and must accept.

## Session Notes

- **Deployed (2026-12-25):** client on Vercel (https://church-online-pi.vercel.app, `vercel.json`), server and Postgres on Railway
  (project `church-online`, https://server-production-c0537448.up.railway.app, `.railway/railway.ts`). Server: `railway up --service server`;
  client: `vercel deploy --prod`. Deploy both after a change in `packages/shared`. No daily verses seeded and accounts off (no Clerk keys).
- `docs/project-plan.md` is the source of truth for phases, the performance budget, the safety plan and risks. The `context/` files are the working specs derived from it.
- Before a public deploy: set `GUEST_TOKEN_SECRET` (≥ 32 chars) and `TRUST_PROXY_HOPS`.
- Remote CI passed on commit fa06c28 (typecheck, lint, format:check, test with a database, build, assets:check).
- `.env` files are optional and never committed; defaults in the config modules cover local dev.
- `npm install` blocks some install scripts (`esbuild`, `msgpackr-extract`); everything works without them.
- `format:check` passes on a fresh clone; a working copy can also flag stale CRLF files and local tool output.
