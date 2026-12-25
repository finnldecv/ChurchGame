# Architecture Context

## Stack

| Layer              | Technology                                         | Role                                                                     |
| ------------------ | -------------------------------------------------- | ------------------------------------------------------------------------ |
| Language           | TypeScript 6 (strict), Node 24 LTS                 | One language across client, server and shared packages                  |
| Monorepo           | npm workspaces                                     | `apps/client`, `apps/server`, `packages/shared`                          |
| Client build       | Vite (`@church/shared` consumed as TS source)      | Dev server, bundling, static asset handling                              |
| UI                 | React + Tailwind CSS (+ Radix primitives)          | All 2D UI: HUD, chat, menus, modals, avatar creator                      |
| 3D rendering       | Three.js via React Three Fiber + drei              | Scene, camera, models, lighting, name tags                               |
| Physics / movement | @react-three/rapier + ecctrl                       | Colliders, character controller, walking/running                         |
| Client state       | Zustand                                            | Local UI/game state: settings, chat log, avatar draft, connection status |
| Multiplayer        | Colyseus 0.18 (server) + @colyseus/sdk (client)    | Rooms, real-time state sync, chat and interaction messages              |
| HTTP API           | Express (same Node process as Colyseus at first); server dev with tsx, build with tsup | Auth, prayer wall, reports, admin endpoints                              |
| Validation         | zod (in `packages/shared`)                         | Schemas for every client → server message and REST payload               |
| Database           | PostgreSQL + Prisma                                | Users, avatars, candles, prayer requests, reports, verses, events        |
| Auth               | Guest tokens first; Clerk accounts (Spec 49)       | Optional accounts. Guest → account upgrade.                              |
| Cache / scaling    | Redis (later)                                      | Colyseus presence/driver when running multiple server processes          |
| 3D assets          | Blender → glTF/GLB, Draco + KTX2 via gltf-transform | Church, props, avatars                                                  |
| Audio              | Howler.js or Three.js PositionalAudio              | Ambient music, bells, footsteps                                          |
| Testing            | Vitest, @colyseus/testing, Playwright, @colyseus/loadtest | Unit, room, end-to-end and load tests                             |
| Hosting            | Vercel/Netlify (client), Fly.io/Railway (server), managed Postgres | Deployment                                               |

## System Boundaries

- `apps/client/src/game/` — Everything inside the R3F `<Canvas>`: scenes,
  local player controller, remote player rendering, interactables, effects,
  camera. Reads network state but never opens connections itself. Scene
  colors live only in `game/scenes/palette.ts` (Spec 29); the art rules are
  in `context/art-style-guide.md`.
- `apps/client/src/ui/` — All 2D React UI rendered over the canvas: HUD,
  chat, modals, avatar creator, settings, loading screen. No Three.js
  objects.
- `apps/client/src/net/` — The only code that talks to the server: Colyseus
  client, room join/reconnect, message send helpers, state → store mapping,
  remote-player interpolation buffers (`remotePlayers.ts` mirrors
  `state.players`, `interpolation.ts` is the pure buffer), REST client.
- `apps/client/src/stores/` — Zustand stores shared by `game/`, `ui/` and
  `net/`.
- `apps/client/src/settings/` — Graphics quality presets, input bindings,
  audio volume. Persisted in localStorage.
- `apps/server/src/rooms/` — Colyseus rooms (`ChurchRoom`) and their state
  schemas. Owns real-time state: players, seats, active candles.
- `apps/server/src/api/` — Express REST routes: auth, prayer wall, reports,
  admin.
- `apps/server/src/services/` — Domain logic shared by rooms and API:
  moderation (filter, rate limit), candles, prayer wall, verses, users.
  - `services/moderation/` (Spec 15, server only, never in the client bundle):
    `normalize.ts` (clean-up, look-alikes, index map), `textFilter.ts`
    (`filterText(text) -> { text, flagged }`, whole word plus a short substring
    list), `loadWordLists.ts` (`wordlists/<code>.txt` and `<code>.substring.txt`),
    `chatGuard.ts` (`checkChat`: empty, length, rate limit, slow mode, duplicate).
    `services/moderation.ts` builds the one app-wide instance at startup.
  - Config: `MODERATION_LANGUAGES` (default `en,vi`; a language with no list
    file, or an empty one, stops the server) and `CHAT_SLOW_MODE_SECONDS`
    (0-60, default 0 = off, read on every check). The build copies the lists to
    `dist/wordlists`.
- `apps/server/prisma/` — Prisma schema, migrations and seed data.
- `packages/shared/` — Message names, payload types, zod schemas, constants
  (room capacity, speeds, limits), world layout (`world.ts`: areas, spawn,
  bounds) and enums such as animation names. Used by both client and server.
- `assets-src/` — Blender source files and raw textures/audio. Never shipped
  to the client.
- `docs/` — Project plan and long-form documentation.
- `context/` — Spec files for AI-assisted development.

## Networking Model

- **Room = one copy of the church.** `ChurchRoom` holds up to 50 players.
  When it's full, the matchmaker opens a new instance, shown to players as
  "Hall 1, Hall 2…".
- **Movement is client-authoritative with server sanity checks.** The client
  sends position, rotation and animation at 10–15 Hz. The server rejects
  impossible speeds and out-of-bounds positions.
  Server rules (`services/movementValidator.ts`): planar speed ≤
  `MAX_SPEED_TOLERANCE` (9 m/s) × elapsed, with elapsed measured on the server
  and clamped to 1 s at most; a move less than 0.05 s after the last accepted
  one is dropped silently; x/z inside `WORLD_BOUNDS`, feet height inside
  `[SPAWN_POINT.y - 1, SPAWN_POINT.y + 5]`. A rejected move leaves the state
  unchanged and the server sends that client `positionCorrection`
  `{ x, y, z, rotY }` (its last accepted pose), which the client teleports to.
  **After a teleport the client sends nothing until the body is moved** (Spec 55): for a spawn, a
  correction, a reconnect or a respawn the sender holds until `teleportApplied` (called by the
  code that moves the body, through `net/localPose.ts`), with a 2 s fallback. It does not guess
  from the distance, so a jump of any length never sends the old pose.
  Messages above `MOVE_MESSAGES_PER_SECOND_LIMIT` are dropped with no reply.
  **The server does no wall collision** (accepted for a non-competitive game,
  plan §4.3); do not add server physics.
- **Spawn (Spec 54).** The server picks the joiner's position: the first spawn slot
  (`SPAWN_POINT`, then rings around it) with no player closer than `2 × PLAYER_RADIUS`, judged on
  the server's current positions (`freeSpawnPosition` in `shared/src/world.ts`). If every slot is
  taken, the slot whose nearest player is farthest. There is no player-to-player collision after
  that.
- **Remote players are interpolated**, rendered ~100 ms in the past.
- **Interactions are server-authoritative.** Sitting, lighting candles, chat,
  emotes and reports are validated by the server, then applied to state or
  broadcast.
- **Interactables (Spec 22).** The furniture layout is data in `packages/shared/src/furniture.ts`
  (pews `pew:nave-L1..R8`, benches, the candle stand with 12 slots `slot:chapel-1-01..12`, the prayer
  wall `wall:prayer`, the welcome board `board:welcome`; ids are stable and never reused, the server
  stores slot ids). `shared/src/interactables.ts` derives `INTERACTABLES` (`{ id, kind, x, z, rotY,
  halfWidth, halfDepth, reach, area }`, kinds `seatGroup`, `candleSlot`, `prayerWall`,
  `welcomeBoard`) and `distanceToInteractable` (feet to the nearest point of the rotated box, 0
  inside). Client and server read the same list (invariant 4). **The client range check only decides
  what to offer; the server re-checks distance with `reach + INTERACT_SERVER_SLACK` (1.0 m) from the
  player's last accepted position** (Specs 23 and 25; this spec adds no message). **Flow:**
  `game/interactables/useNearestInteractable` (a 100 ms timer, not `useFrame`; reads `localPosition`)
  → `pickInteractable` (nearest within reach, hysteresis 0.3 m to switch and 0.2 m to release, checks
  only the area's own entries plus its neighbours) → `stores/interactionStore.targetId` (written only on
  change) → `ui/hud/InteractionPrompt`, the Interact button and the `E` key → `ui/hud/interactionActions`
  (`registerInteractionAction(kind, { run, isAvailable?, verb? })`, `runInteraction(id)`). A kind with
  no registered action offers no prompt. No target is offered while the connection is not `connected`,
  a text field has focus, or `interactionStore.blocked > 0` (the shared `Modal` and the emote wheel
  count themselves through `useBlockInteraction`). Props are drawn by `game/interactables/Furniture.tsx`
  as one instanced box mesh (parts in `furnitureParts.ts`) with one cuboid collider per footprint.
- **Room state:** `players` (map of Player, keyed by session id; fields `id`,
  `name`, `userKey`, `x`, `y`, `z`, `rotY`, `anim`, `emote`, `seatId`, `bodyPreset`, `outfitColor`, `outfitStyle`), `candles` (map of
  active Candle), `seats` (map of taken seats: seatId → session id, Spec 23). Draft schema is in
  `docs/project-plan.md` §4.3.
- **Client → server messages:** `move`, `chat`, `emote`, `sit`, `stand`,
  `lightCandle`, `report`. They are defined once in `packages/shared`.
- **Server → client messages:** `positionCorrection`, `chatMessage`, `chatRejected`,
  `hiddenPlayers`, `reportResult`, `sitRejected`, `candleResult`. Implemented client → server so far: `move`, `chat`,
  `emote`, `blockList`, `report`, `sit`, `stand`, `lightCandle`. Every one is zod-validated and rate limited (invariant 1); emotes have no
  server → client message (see below).
- **Emotes (Spec 19).** Client `emote` `{ emote }`, one of `EMOTES` (`wave`, `bow`, `pray`, `kneel`;
  `sit` is Phase 4) → `ChurchRoom.handleEmote`: zod → limiter (2/s, burst 3, dropped silently) → player
  exists → `services/emoteRules.nextEmote` → `Player.emote` + timer. There is **no server → client
  message**: the state field is the broadcast. **`Player.emote` is separate from `Player.anim`** (the
  plan's draft put emotes inside `anim`). `anim` stays locomotion (`idle`, `walk`, `run`) and is set
  only by validated `move`s; if emotes lived in `anim`, the `move` message would carry them and a
  client could skip the emote rules and the Spec 12 checks. `""` means no emote. Rules: `wave` and
  `bow` are `timed` (2.5 s, `EMOTE_DURATION_SECONDS`); `pray` and `kneel` are `held`. A held emote
  sent again toggles off; a timed one sent again is ignored (it is already running); a different
  emote replaces the running one. **Timers:** one `this.clock.setTimeout` per player at most, kept in
  `emoteTimers`; replacing, toggling, cancelling, `onLeave` and `onDispose` all clear it (test hook
  `room.liveEmoteTimers`). **Cancel on move:** in the accepted-move path only, the emote ends when
  `anim` is not `idle` or the position is at least `EMOTE_CANCEL_DISTANCE` (0.3 m) from where the
  emote began (`emoteOrigins`); a rejected move never cancels. The client shows an emote pose only
  while the avatar's `anim` is `idle`, so the short gap before the server cancels does not flicker.
- **Prayer wall (Spec 26).** REST, not a room message. Routes (paths in `shared/prayerWall.ts`):
  `GET /api/prayer-requests?cursor&limit`, `POST /api/prayer-requests` `{ text }`, `POST /api/prayer-requests/:id/pray`,
  `DELETE /api/prayer-requests/:id`. **Auth:** `Authorization: Bearer <guest or session token>`, checked by `api/requireUser.ts`
  with the same identity service the room uses (sets `req.guestId` to the `User.id`; `401 UNAUTHORIZED`; a banned
  player may read, writes are `403 FORBIDDEN`; an account that cannot be checked is `503 UNAVAILABLE`). Responses are
  `{ data }` or `{ error: { code, message } }` with fixed friendly messages; codes `UNAUTHORIZED` 401, `VALIDATION_ERROR` 400,
  `RATE_LIMITED` 429, `NOT_FOUND` 404, `OWN_REQUEST` 409, `UNAVAILABLE` 503 (no database). `app.ts` also turns a malformed
  JSON body into a 400 in that shape. **Order in each write route:** per-IP limiter (30 writes/min over all write routes) →
  auth → zod → `services/prayerService`. **Moderation (invariant 2):** text is trimmed, whitespace collapsed, 3–300 code points,
  then `filterText`; the *stored* text is the filtered one; flagged → status `pending`, else `approved`. Nothing is refused for a
  flagged word. `rejected` exists but nothing sets it until Phase 7. **Who sees what:** everyone sees `approved`; the author also
  sees their own `pending` (item carries `status` only for the author); `rejected` is seen by nobody. Items have **no author
  name or id**; `mine`/`prayedByMe` are computed per viewer. **Pray:** others' `approved` requests only; own is `OWN_REQUEST`;
  held, rejected or unknown are `NOT_FOUND`; one transaction inserts the `PrayerAck` (`createMany skipDuplicates`) and
  increments `prayedCount` in SQL; a repeat returns `added: false` with the same count. **Delete:** author only, others get
  `NOT_FOUND`; the cascade removes acks. **Limits:** 3 posts per guest per 24 h (counted in the database) and 1 per 10 s per guest,
  pray/delete 1/s burst 5 per guest. **Paging:** newest first, opaque cursor of `(createdAt, id)`, page size 20. Logs hold ids
  and status only. Tests: `prayerService.test.ts`, `api/prayerWall.test.ts`, `api/requireUser.test.ts`, `app.test.ts` (CORS
  preflight), `prayerStore.prisma.test.ts` (runs with `TEST_DATABASE_URL`).
- **Ambient audio (Spec 28).** Client only, no connection. `game/audio/`: `audioEngine.ts` wraps Howler (final gain = master x group
  (music or effects) x cue base gain, 0 when muted; `finalGain` in `settings/audioSettings.ts`), `synth.ts` generates placeholder
  pads, footsteps and a candle crackle as WAV blob URLs (technical placeholders, not music), `audioManifest.ts` lists the cues (a
  `file` source can replace a `synth` one later, from `public/assets/audio/`). `AudioDirector` (mounted in `World`) runs only while
  `connected`: it creates the engine after the join and disposes it when the connection drops or ends. It reads `getState()` on three
  timers (500 ms area music with a 1 m hysteresis and a 1.5 s cross-fade, 20 Hz footsteps from `playerStore.animation`, 100 ms candle
  crackle from `candleStore` and `CANDLE_SLOTS`, radius `CANDLE_CRACKLE_RADIUS` 8 m) and writes no store. A hidden tab mutes Howler.
  Music is built per area on first entry. At most 4 footstep voices. The Audio tab plays a sample after a slider is released.
- **Daily verse (Spec 27).** `GET /api/verse/today?language=` (path, `DEFAULT_VERSE_LANGUAGE` `"en"` and the rotation in
  `shared/verse.ts`). Public and read-only (no token), 60 requests/min per IP. Response `{ data: { date, language, reference,
  text } }`; errors `400 VALIDATION_ERROR` (language must match `^[a-z]{2}(-[A-Z]{2})?$`, no other parameter), `404 NOT_FOUND`
  (no verses at all), `429 RATE_LIMITED`, `503 UNAVAILABLE` (no database, nothing cached). **Rotation:** `verseIndexFor(dayNumber,
  count) = dayNumber mod count` with `dayNumber` = whole **UTC** days since 1970-01-01, rows of `DailyVerse` ordered by
  `position`, so everyone sees the same verse on the same day and it changes at 00:00 UTC (07:00 in Vietnam). A language with no
  rows falls back to the default language. **Cache:** `services/verseService.ts` keeps each language's list in memory (one
  in-flight read per language), re-reads it at most every 10 minutes and keeps serving the last good copy when a read fails (next
  try after 30 s); the chosen verse is remembered per UTC date. All time comes from an injected `now`. Logs hold the language and
  an error name, never verse text. Client: `net/verseApi.ts` (`ensureTodaysVerse`, once per page load per UTC day, also run after
  a join), `stores/verseStore.ts`. Tests: `shared/verse.test.ts`, `verseService.test.ts`, `api/verse.test.ts`,
  `verseStore.prisma.test.ts` (runs with `TEST_DATABASE_URL`).
- **Lighting moods and effects (Spec 36, client only).** `settings/lightingMoods.ts` holds two moods as data
  (`day` default, `evening`: sun, hemisphere, fog, sky, baked-light scale, lamp scale, shaft scale; colors
  from `palette.ts`). The choice is `settingsStore.lighting`, stored on the device under `church.lighting`
  (read with a fallback to `day`, never throws) and never sent to the server (invariant 5). `LightingRig`
  (`game/scenes/`) owns the sun, hemisphere light, fog and sky and moves them toward the target over 1.5 s in
  one `useFrame` with `moodBlend.ts` (pure math, writes into `moodRuntime.values`, no allocation, no `set`);
  reduced motion makes it instant. `moodRuntime` is plain module state read by effects; the baked
  `lightMapIntensity` is `base * lightmapScale` (base kept in `material.userData.lightMapBase`). Effects:
  `CandleGlow` (flame + glow billboards, shader time uniform, 2 draw calls, no flicker or glow on Super
  light), `LightShafts` (one instanced mesh) and `DustMotes` (one `Points`, shader-driven). Counts per preset
  are in `graphicsPresets.ts` (`candleGlow`, `lightShafts`, `dustMotes`: Super light 0, Balanced 6 / 40,
  Beautiful 6 / 120). Shafts and dust draw only while the player is in the nave, courtyard or chapel.
- **Candles (Spec 25).** Client `lightCandle` `{ slotId, intention?, isPublic?, styleId? }` (strict schema in
  `shared/candles.ts`: intention trimmed, whitespace collapsed, at most 4 x 140 characters accepted;
  `isPublic` defaults to false and is false when there is no text) → `ChurchRoom.handleLightCandle`: zod →
  limiter (0.2/s, burst 2, answers `rate_limited`) → player exists → known `candleSlot` and within
  `reach + INTERACT_SERVER_SLACK` of the last accepted position (`too_far`) → style unlocked (Spec 52,
  `locked`) → `services/candleService.light`
  → `candleResult { ok, reason? }` to the sender only, `reason` in `slot_taken`, `limit_reached`, `too_far`,
  `unknown_slot`, `rate_limited`, `unavailable`, `locked`. **Style (Spec 52):** `styleId` is an id from
  `CANDLE_STYLES` (`classic` only); missing means `classic`, unknown is refused by the schema. It is stored in
  `Candle.styleId` and synced; a client draws an unknown id as `classic`. **World-wide registry:** one app-wide `candleService`
  (`services/candles.ts`), in memory with PostgreSQL as the record, so it **assumes one server process**
  (several processes need a database rule "one active candle per slot" and a shared signal). Every room
  mirrors it into `state.candles` (`Candle { id, slotId, ownerName, ownerKey, intention, styleId, expiresAt }`, keyed by
  slot id): a room subscribes (immediate publish after a successful write) and a `this.clock.setInterval`
  (30 s) prunes and **reconciles** `state.candles` with `active()`; both are cleared in `onDispose`.
  **Differs from the plan draft** (`litAt`, no `intention`/`ownerKey`): the client does not need `litAt`; `ownerKey`
  lets it hide a muted or blocked owner's text. **Privacy (invariant 7):** `Candle.intention` holds the
  *public* intention only, `""` otherwise; a private one is stored in the `Candle` table and never put in state
  or any message (a room test scans the state and every message a second client receives). The text is
  masked by `filterText` before it is stored or sent. **Claiming:** `light` checks slot free and the per-guest
  limit (3 active, counted over the whole registry by guest id), claims the slot synchronously, then writes, and
  releases the claim if the write fails; the database is written before rooms are told. **Expiry:**
  `expiresAt` = lit + 24 h (server clock, UTC); a candle is out at `expiresAt <= now`; rows are never deleted.
  **Startup:** a room awaits `ready` (3 s at most); with the database down it opens with no candles and the tick
  retries the load (not sooner than 30 s apart); `light` refuses (`unavailable`) until the saved candles are loaded.
  Without `DATABASE_URL` lighting answers `unavailable`.
- **Sit (Spec 23).** `shared/src/seats.ts` derives `SEATS` from the furniture (pews 6 seats, benches 2,
  one seat per 0.55 m of width): `{ id: "seat:<furnitureId>:<n>", furnitureId, x, y (0.45, the seat
  surface), z, rotY (the furniture's front), exitX, exitZ (1.0 m in front, `SEAT_EXIT_DISTANCE`), area }`.
  Client `sit` `{ furnitureId }` (a pew or bench id from the interactable, **never a seat id**: the
  schema is strict, so a `seatId` field is refused) → `ChurchRoom.handleSit`: zod → one limiter shared
  with `stand` (2/s, burst 3, dropped silently) → player exists → not already seated →
  `services/seatAssignment.assignSeat` (pure: the free seat nearest the player's **last accepted**
  position, ties by lowest index; `full`, `too_far` beyond `SEAT_REACH` 2.0 m, or `unknown`) →
  `services/seatService.occupy`. A refusal is `sitRejected { furnitureId, reason }` with `reason` in
  `full`, `too_far`, `unknown`, `already_seated`; **success has no reply**, the state change is the answer.
  **One writer:** only `services/seatService.ts` (`occupy`, `release`, `seatOf`) writes `state.seats` and
  `Player.seatId`, so they cannot disagree; the room is single threaded and the check-and-set is one
  synchronous call, so two clients cannot take one seat (shown by a 20-client room test and by
  `npm run stress:seats --workspace apps/server`: 20 and 50 clients, 100 runs each, no duplicate).
  **Taking a seat** writes the seat pose into `Player`, makes it the last accepted pose (so the next
  `move` is judged from there), ends any emote and sends that client `positionCorrection` with the seat
  pose: the client teleports through the Spec 12 path. **`Player.seatId` is separate from `Player.anim`**
  (the plan's draft put `sit` into `anim`), for the same reason as `emote`: `anim` stays locomotion and
  is written only by validated `move`s. **Releasing:** (1) `stand` `{}` frees the seat and puts the
  player at the seat's exit point (written to `Player`, made the last accepted pose, sent as
  `positionCorrection`); standing while not seated does nothing. (2) In the accepted-move path only, a
  `move` whose `anim` is not `idle` or that is `SEAT_RELEASE_DISTANCE` (0.6 m) or more from the seat frees
  it, with no teleport (a rejected move never does). The client sends no `move` while seated and sends
  `stand` before it walks. (3) `onLeave` releases it, and `onLeave` runs when the reconnect window
  ends, so a dropped player keeps the seat for 20 s; `onDispose` clears the map. Hidden (blocked)
  players keep their seats. `emote` is ignored while seated. The client mirrors `seatId` into
  `playerStore.seatId` (`net/ownSeat.ts`, restarted after a reconnect) and into the remote registry
  as `seated` (`net/remotePlayers.ts`); the seated pose is `avatarPose.applySeatedPose` (body squashed to
  55 % around the feet, 5° tilt back), drawn while `seatId` is set whatever `anim` says. `sit` pauses the
  movement sender at once so a `move` still in flight cannot reach the server after the seat was
  granted (the seat's `positionCorrection`, a refusal or a 1 s timeout ends the pause). **Holding the
  local body:** while seated, `Player.tsx` makes the Rapier body **fixed** (`setBodyType`) after placing
  it at the seat, and dynamic again on release; a fixed body does not fall, is not moved by forces and
  does not collide with the pew's fixed collider (see progress-tracker for why this was chosen).
- **Report flow (Spec 18).** Client `report` `{ targetId (session id), reason }` →
  `ChurchRoom.handleReport`: zod → per-session limiter (3 per 10 min, answers `rate_limited`) → the
  server resolves the target's guest id from its own `client.auth` → `services/reportService.ts`
  (self, per-guest duplicate within 10 min, 3 stored reports per 10 min per guest, then one write
  through a `ReportStore`) → `reportResult { ok, reason? }` to the sender only, reason one of
  `unavailable`, `not_found`, `self`, `rate_limited`, `duplicate`. The excerpt is the last 10
  messages from the room's `chatHistory` (ring buffer of 50 delivered, filtered messages, memory only,
  cleared on dispose) newer than 5 minutes, any sender, `{ name, text, at, isTarget }`, `isTarget`
  matched by `userKey`. The service is app-wide (`services/reports.ts`), so its limits hold across
  halls; a room test injects an in-memory store. Without `DATABASE_URL` the store is unavailable.
- **Chat flow (Spec 16).** Client `chat` `{ text }` → `ChurchRoom.handleChat`: zod → player
  exists → `chatGuard.checkChat` (clean, length, rate, slow mode, duplicate) → `filterText`
  (masks, never refuses) → `services/chatDelivery.deliverChat`, which `client.send`s
  `chatMessage` `{ id, senderId, name, text, at }` to each recipient. Name, id (per-room
  counter) and time are the server's. The sender receives its own message through the same path
  (so it sees the masked text). A guard rejection goes to the sender only as `chatRejected`
  `{ reason, retryAfterMs? }`, at most one reply per second per client. Invalid payloads are
  dropped silently. **Delivery seam:** `deliverChat(clients, sender, payload, filter?)`; Spec 17
  passes a recipient predicate (mute/block). The log never holds message text.
- **Mute and block (Spec 17).** `Player.userKey` = first 22 chars of base64url(HMAC-SHA256
  (`GUEST_TOKEN_SECRET`, `"userkey:" + guestId`)): a public pseudonym, stable across sessions and
  tabs of one guest (so every client can see who is the same guest across visits). The client sends
  `blockList` `{ entries: { key, mode: "mute"|"block" }[] }`, which **replaces** the server's
  in-memory copy (`services/blockLists.ts`; max 100, own key and bad keys dropped, 1/s burst 5).
  **Chat recipient rule:** a recipient is skipped when its list holds the sender's key (any mode)
  or the sender's list holds the recipient's key as `block`. Nobody is told. The server sends
  `hiddenPlayers` `{ ids }` (session ids with a block in either direction) only when it changed,
  and again after the first list from a client; it never says who blocked whom. The client hides
  those avatars, tags and bubbles. The saved list lives in localStorage `church.blockList`
  (`{ v: 1, entries: { key, name, mode, at }[] }`) and is re-sent after every join and reconnect.

## Models, loading and baked lighting (Spec 30)

- **Layout stays in `shared`.** Models are visual only. Colliders for walls, furniture and decor are
  always built from `shared/world.ts`, `furniture.ts` and `decor.ts`, never from a model mesh. A
  `*_collider` mesh inside a model is hidden. Decor (fountain, trees, lanterns, planters, flower beds,
  the altar table) lives in `shared/src/decor.ts`; its tests check doorway, aisle, spawn and overlap clearance.
- **Manifest.** `public/assets/manifest.json` (schema and never-throwing reader in `shared/src/assetManifest.ts`,
  fetched by `game/assets/assetManifest.ts` into `stores/assetStore.ts`). URLs must be same-origin paths.
  A missing, broken or partial manifest means the grey-box church, with one `console.warn`.
- **Loading.** `game/assets/loaders.ts` uses three's `GLTFLoader` through R3F `useLoader`, with self-hosted
  Draco and KTX2 decoders (`/assets/decoders/...`, from the manifest). drei's `useGLTF` is not used: it
  points at gstatic by default and that string would land in the bundle. The built JS has no CDN URL.
- **Fallback.** `ModelSlot` (Suspense + `ModelBoundary` error boundary) draws the grey-box while a model
  loads, when its manifest entry is missing, or when it fails. `AreaModel` (origin at the area center, floor y = 0)
  wraps it for areas; `Furniture` and `Decor` use it per prop type or decor kind, instanced (`InstancedModel`).
  The unchanged grey-box stays as the permanent fallback.
- **Streaming.** Assets with `group: "initial"` (the courtyard) load with the first screen; the loading screen
  waits for them only (`isInitialAssetPending`, with a 20 s cap). `group: "stream"` assets are released one at a time
  (`assetScheduler.ts`, order nave, garden, chapel, props, decor) after the first frame, the join and the courtyard.
- **Baked lighting.** `applyLightmap` sets `material.lightMap`, `texture.channel = 1` and the manifest intensity on
  meshes with `uv1`; a mesh without `uv1` is skipped with one warning; lit meshes stop receiving the sun's shadow.
- **Fit check.** `npm run assets:fit` (`tools/asset-pipeline/fit-check.ts`, logic in `game/assets/fitCheck.ts`)
  compares shipped GLBs with the layout: area floors within 5 cm, props within 10 cm, pew/bench seat height.
- **Kit converter (Spec 43).** `npm run assets:kits` (`tools/asset-pipeline/kits/`) assembles models from the CC0 pieces
  in `assets-src/kits/` into `assets-src/export/`: palette vertex colors, one material, no textures. The five furniture
  props, five decor kinds and the courtyard and garden come from it (Spec 44); colliders and layout still come only
  from `shared`. The outdoor wall lines live in `game/scenes/outdoorWalls.ts`, read by the colliders and the recipes.
  A model's `floor` mesh casts no shadow (`prepareModel`); anything flat on the ground belongs in it.
- **Church walls (Spec 45).** The nave, chapel, church front and altar are kit-built too, with no lightmap.
  `game/scenes/churchWalls.ts` holds the collider wall lines of the nave and chapel, the runs the models cut into
  bays (window in every second bay) and the nave window positions, which `effects/shaftLayout.ts` reads for the
  light shafts. A test keeps the model runs equal to the collider walls. The courtyard draws the church front, the nave
  the wall it shares with the chapel. The converter has one shape of its own: the box. The sun uses
  `SHADOW_NORMAL_BIAS`, without which lit walls stripe themselves.
- **Church height (Spec 46).** Nave, chapel and church front are `CHURCH_WALL_HEIGHT` (8 m); `WALL_HEIGHT` (4 m) is one
  model tier, and still the height of the courtyard wings and the world boundary. `outdoorWalls.ts` splits the north
  courtyard line into `CHURCH_FRONT_LINE` and `FRONT_WING_LINES`. `scenes/wallBoxes.ts` turns a wall line into the
  boxes used by both the colliders and the grey-box; above 4 m it also closes the wall over each door (from 4 m up).
  `churchWalls.ts` adds `*_UPPER_RUNS` for the second tier of the models.
- **Church roof (Spec 47).** Not a model: `scenes/roofLayout.ts` holds the roof polygons, camera hulls and the inside
  rule (`areaAt` is nave or chapel), and `scenes/ChurchRoof.tsx` draws them, so the roof also covers the grey-box. The
  8 m eaves line is on the **outer** wall face, or the wall tops show through the slopes. From `useFrame` the component
  sets the group's `visible` and enables or disables one fixed `ConvexHullCollider` per roof, only when the state
  changes. The hulls stop the camera ray and ground clicks from outside. Each client decides for itself; nothing is
  sent. It is mounted before `Player`, so the colliders change before the camera ray.
- **Asset pipeline (Spec 33).** `tools/asset-pipeline/` (run with `tsx`; `@gltf-transform/*`, `draco3dgltf`, `sharp`, and
  `toktx` on the PATH for KTX2). `npm run assets:build` reads `assets-src/export/<class>/<name>.glb` and writes
  `public/assets/` (`models/<name>.<hash8>.glb`, `textures/`, `decoders/{draco,basis}` copied from `three`, `manifest.json`),
  deterministically (sorted entries, content hash, no timestamps). The shipped files are committed. `npm run assets:check`
  is the budget (invariant 8): per-class limits in `tools/asset-pipeline/classes.ts`, Draco and KTX2 present, manifest and
  folder agree, decoders present, avatar contract and layout fit, and the initial download (initial models + decoders +
  gzip JS and CSS of the build) at most 15 MB. CI runs it after `build`. `public/assets/**` is generated: never edit it by hand.

## Rigged avatar, clips and LOD (Spec 31)

- **Model contract** in `art-style-guide.md` section 13: one skinned mesh, one material, ≤ 5k triangles, ≤ 30 bones,
  eight clips (`idle walk run sit kneel pray wave bow`, `game/avatar/avatarClips.ts`, a client-only art contract:
  the server never sees clip names, emote names stay in `shared`). `avatarContract.ts` checks it for the fit
  check (glTF JSON) and for the game (loaded scene). A model that breaks it throws inside `ModelSlot`, so the
  `ModelBoundary` warns once and the capsule shows.
- **Clip choice** is the pure `clipFor({ anim, emote, seated })`: seated → `sit`; else an emote only while `anim` is
  `idle`; else the locomotion clip. The clip is a view of `anim`/`emote`/`seatId`, never a source. No new message.
- **Mixer.** `RigController` (`game/avatar/rigController.ts`) owns a `SkeletonUtils.clone`, one `AnimationMixer` and an
  action per clip. It compares the wanted clip with the playing one and cross-fades only on a change (0.2 s, 0.1 s
  walk↔run); no `set`, no allocation per frame. `wave`/`bow` play once, time-scaled to `EMOTE_DURATION_SECONDS`, and
  hold the last frame; a late joiner's emote starts at `startTimeFor(elapsed)` (elapsed comes from the registry's
  "first seen" time). `AvatarModel` is the rig once loaded, `CapsuleAvatar` (the old procedural pose, bob, squash,
  hand box) otherwise; the procedural poses are used only by the fallback.
- **LOD.** The local avatar and the creator preview are always rigs. Remote players: the nearest
  `RIGGED_AVATAR_COUNT[preset]` (6 / 12 / 16) are rigs (`remote/RemoteRigs.tsx`), chosen every 250 ms by
  `lodSelection.selectRigged` (1 m hysteresis; blocked players and the local player never counted) from a
  `setInterval`, not `useFrame`. The rest stay on the instanced capsules of `RemotePlayers`, which skip ids in
  `remote/riggedIds`. Rigs beyond 15 m advance their mixer at 15 Hz; rigs outside the frustum do not advance.
- **Pool.** `SlotPool` (`avatarPool.ts`) makes at most N rigs lazily and hands them from player to player; a
  pooled rig is `reset()` so the new player's clip starts at once, without a fade. Nothing is created after
  warm-up; a preset change resizes the pool; unmount disposes mixers and skeletons (geometry and material are
  shared with the cached model and never freed).
- **Anchors.** `avatarHeights.headHeightFor(preset)` (`PLAYER_HEIGHT` × preset height) places name tags and bubbles for
  both looks. The physics capsule and `PLAYER_HEIGHT` never change with the model.
- **Outfit style and color (Spec 32).** The avatar GLB holds the shared body mesh plus one skinned mesh per style
  (`outfit_1`..`outfit_3`, the style id with `_`) on one skeleton, one material and one atlas; only the chosen style
  is `visible`. Outfit parts carry a per-vertex mask in the custom attribute `_OUTFIT_MASK` (three names it
  `_outfit_mask`; 1 on outfit, 0 on skin and hair; a mesh without it gets a zero mask). `game/avatar/outfitMaterial.ts`
  clones the material per rig (`OutfitLook`, owned by `RigController.look`) and patches it with `onBeforeCompile`:
  `diffuse = mix(base, base * outfitColor, mask)`. Every clone has the same shader source and
  `customProgramCacheKey`, so they share one program; only the `outfitColor` uniform differs. The outfit parts are
  painted in a light neutral. `look.set(style, color)` changes nothing when the ids are the same (no allocation in
  `useFrame`). The far capsule keeps the instance color and shows no style. `checkAvatarJson` / `checkAvatarScene`
  require the three style meshes and the mask; the triangle budget counts the body plus the largest style.

## Touch input and page visibility (Spec 35)

- `stores/inputModeStore` is `mouse` or `touch`, set from the pointer type of the last `pointerdown`
  (`ui/hud/useInputMode`). It only changes what the UI shows (prompt key cap, Controls tab order).
- The virtual joystick (`ui/hud/VirtualJoystick`) writes `{ x, y, magnitude, run, pointerId }` into
  `stores/moveInputStore` by mutating `getState()` (no `set`, no subscribers). `Player` reads it each
  frame and forwards it as ecctrl's camera-space joystick input, the same path click-to-move uses,
  behind the same gates (connected, not typing, seated). The sender, the `move` message and the server
  are unchanged (invariants 1, 5, 6).
- `CameraRig` tracks pointers by id (orbit with one, pinch with two) and ignores the joystick's
  pointer; `GroundClickTarget` turns a touch tap into a move target with `isTap`.
- `game/usePageVisible` sets the R3F `frameloop` to `never` while the page is hidden. R3F resets its
  clock on resume, so no frame sees the pause as time. The socket is not touched: a connection the OS
  closed is handled by the reconnect path (Spec 14).
- `ui/hud/useKeyboardInset` publishes `--keyboard-inset` from `visualViewport`.

- **Friends (Spec 53).** Both sides must be signed-in accounts. **Asking** is a room message, because
  only the room knows who a session is: `friendRequest` `{ targetId: session id }` → zod → both account
  ids from `client.auth` → `services/friendService.ts` (3 per 10 min per user) → `friendRequestResult`
  `{ ok, reason? }` to the sender only. If either side blocks the other the answer is `ok` and nothing is
  stored. Asking someone who already asked you accepts theirs. Limits: 100 friends, 20 sent and waiting.
  **Everything else is REST** (`api/friends.ts`, paths in `shared/friends.ts`): `GET /api/friends`,
  `POST /api/friends/:id/accept`, `DELETE /api/friends/:id` (decline, cancel, remove: the row is
  deleted), `POST /api/friends/:id/hall`. Account only (a guest is `403`), own rows only (others are
  `404`), 60 reads and 30 writes per minute per IP. Items are `{ id, name, userKey, status, incoming,
  hall? }`: no user ids, emails or room ids.
  **Presence** (`services/presenceService.ts`) is in memory: room, hall and blocked keys per joined
  account session, updated on join, `blockList` and leave (a dropped player keeps their place for the
  grace window). Like the candle registry it needs **one server process**. A friend's `hall` is given
  only for an accepted friendship when both are in a hall, both block lists have arrived and neither
  blocks the other; the hall route answers the same way and also returns the `roomId`.
  **Switching halls** (client, `net/hallSwitch.ts` and `connection.ts`): the friend's room is joined by
  id first and the old room is left only once that worked, so a full hall or a friend who has gone
  leaves the player where they are. The old room's listeners are removed before the new one is wired.
  The list is fetched when the panel opens, on "Refresh", after a change and on entering a hall (for
  the count on the button); never on a timer.

## Storage Model

- **PostgreSQL (via Prisma)**: Long-lived data. `User` (guest or account,
  role, ban state), `Avatar`, `Candle` (with `expiresAt`), `PrayerRequest`
  (with moderation status and `prayedCount`), `PrayerAck` (unique per user and
  request), `Report`, `DailyVerse`, `Visit` (one per user and UTC day), `Badge`, `Friendship`. Post-MVP: `Event`.
  **`Report` (Spec 18), the Phase 4 tables `Candle`, `PrayerRequest`, `PrayerAck`, `DailyVerse` (Spec 24), `User`
  (Spec 49), `Avatar` (Spec 50), `Visit` and `Badge` (Spec 51), `Friendship` (Spec 53) exist so far.** `apps/server/prisma/schema.prisma`, Prisma 7.10.1 with
  the `@prisma/adapter-pg` driver adapter and a generated client in `src/generated/prisma`
  (git-ignored; `npm run db:generate -w @church/server`).
  **`User` (migration `add_users`):** `id`, `authProviderId` (unique, null for a guest), `displayName` (the name of the
  last accepted join, Spec 50), `role` (default `user`), `bannedUntil`, `createdAt`, `updatedAt`. **`id` is the guest id**, so signing up
  changes one column and copies nothing. There is no `isGuest` column (`authProviderId == null`). The migration
  backfilled a row for every id already stored, then added foreign keys (no cascade) from `Report` (both ids),
  `Candle.ownerGuestId`, `PrayerRequest.authorGuestId` and `PrayerAck.guestId`; the column names are unchanged.
  A guest's row is made on their first join with a database, and by the candle, prayer and report services
  (`ensureUser`) before anything refers to it. Also added to `Report`: `targetName`, `roomId`,
    `hall`, `chatExcerpt` (JSON). `reason` is a plain string (list in `shared/report.ts`), `status` is
  `open | reviewed | dismissed`. `DATABASE_URL` is server env only: optional in development, required
  in production; the server logs one warning at startup if it is missing or unreachable.
  **`Avatar` (Spec 50, migration `add_avatar`):** `userId` (primary key, foreign key to `User`, cascade),
  `bodyPreset`, `outfitColor`, `outfitStyle` (ids from `shared/avatar.ts`), `unlockedItems` (string list,
  see Unlocks), `updatedAt`. The name is `User.displayName`. `onJoin` saves both for guests and
  accounts, from the validated and moderated `client.auth`, without waiting: a failed save is logged without the
  name and never blocks the join. A join that sends no avatar saves `DEFAULT_AVATAR`. There is no write route
  (`services/profileService.ts`, `profileStore.ts`). A stored id that no longer exists reads as the default,
  field by field (`avatarFromStored` in `shared/profile.ts`, used by the server and the client).
  **`Visit` and `Badge` (Spec 51, migration `add_visits_badges`):** `Visit(userId, date)` with `date` a UTC
  `@db.Date`, `Badge(userId, badgeId, earnedAt)`; both keyed by their first two columns, both cascade with the
  user. `onJoin` records the visit (a reconnect is not a join), then `services/badgeService.ts` evaluates; it
  also runs after a lit candle, after the reply. Neither is awaited: a failure is logged and play goes on. The
  streak is not stored: `streakFor` (`shared/streak.ts`) counts it from the visit days. Badge ids, labels and
  thresholds are only in `shared/badges.ts`. A badge stays once earned. The candle count is every `Candle` row
  of the user, expired ones included. Only the server writes either table; no client input was added.
  **Unlocks (Spec 52, migration `add_candle_style` for `Candle.styleId`):** `shared/unlocks.ts` lists
  `{ itemId, kind: "outfitStyle" | "candleStyle", badgeId }`. **It is empty until reward models exist;** an
  unlisted item is free. Item ids are unique across kinds. `services/unlockService.ts` alone decides: `grant`
  appends the items of the held badges to `Avatar.unlockedItems` (one statement, no duplicates, never removed)
  and returns all of them, also before an `Avatar` row exists; `allows` answers for one item. `grant` runs after
  a badge is awarded, on a profile read and on a check of a locked item, so a reward added later reaches people
  who already have the badge. A free item needs no database; a locked one stays locked without it. The join
  check is in `onAuth` (`invalid_avatar`), the candle check in `handleLightCandle` (`locked`).
  **`Friendship` (Spec 53, migration `add_friendship`):** `id`, `userLowId`, `userHighId` (the pair in
  order, unique), `requestedById`, `status` (`pending | accepted`), `createdAt`. One row per pair,
  whichever side asked; both user keys cascade. `services/friendStore.ts`.
  **Phase 4 tables (Spec 24, migration `add_phase4_tables`) and their deviations:** (1) `DailyVerse` has `(language, position)` unique instead of the plan's `date`: a list that rotates by day; a scheduled-date
  override would be a Phase 7 migration. (2) `PrayerRequest.status` (`pending | approved | rejected`) is a plain string, not a Prisma
  enum, so a new value needs no migration. (3) `Candle` has no unique `slotId` (a slot is reused after expiry): **one active candle
  per slot is kept by the candle service** (single process, Spec 25); several processes would need a database rule. Expired candles
  stay in the table (active = `expiresAt > now`). `PrayerAck` is unique per `(requestId, guestId)` and cascades on delete. `isPublic`
  defaults to `false`. These columns hold already filtered text only. Seed: `prisma/seed.ts` (`npm run db:seed -w @church/server`)
  upserts verses from the user-provided `prisma/seed-data/verses.json` (validated by `services/seedVerses.ts`); dev placeholders only
  outside production.
- **Colyseus room state (in memory)**: Live data only. Player positions,
  animations, seat occupancy and the currently lit candles of that instance.
  Lost when the room closes, except candles, which are loaded from Postgres
  when a room is created.
- **Static assets (client `public/assets/` → CDN)**: Compressed `.glb`
  models, KTX2 textures and audio files. Large binary content never goes in
  the database.
- **Browser localStorage**: Guest token, avatar draft, graphics/audio
  settings, muted/blocked list for guests. Keys in use: `church.guestToken`, `church.account` (`"1"` once this device signed in, so the sign-in code is
  loaded again; no personal data, Spec 49; Clerk keeps its own session data), `church.displayName`,
  `church.blockList` (`{ v: 1, entries }`, Spec 17) and `church.avatar` (`{ v: 1, bodyPreset,
  outfitColor, outfitStyle }`, Spec 21 and 32, read field by field so an old record without `outfitStyle` keeps its body and color; no version bump; key constant `AVATAR_STORAGE_KEY` in `shared`), `church.audio` (`{ v: 1, master, music, effects,
  muted }`, Spec 28; `AUDIO_STORAGE_KEY` in `shared`, saved 300 ms after the last change). Every value is
  zod-checked on read and a broken or blocked storage never stops play. The avatar record is read
  field by field (a stale color keeps a valid body) and falls back to `DEFAULT_AVATAR`; it is
  written by `net/avatarChoice.ts` only after a join the server accepted, never on every click.
  It is only a suggestion: the server validates it like any join option. The server refusing an
  avatar (`invalid_avatar`) clears it and resets the creator to the default. A player changes the
  look by rejoining; there is no in-hall change yet (open question in the tracker). The name keeps
  its own key. The server also saves the name and look in the database (Spec 50, `Avatar` above).
- **Redis (later)**: Colyseus presence and matchmaking across multiple server
  processes.

## Auth and Access Model

- On first visit, the client calls `POST /api/guest` and the server issues a
  **guest token**, stored in localStorage (`church.guestToken`). Until Phase 6
  `base64url(JSON {guestId, issuedAt}).base64url(HMAC-SHA256)`, signed with
  `GUEST_TOKEN_SECRET` (server env only), accepted for 180 days. A guest token alone works; a `User` row
  is added when a database is available, and guest play never depends on it.
- **Accounts (Spec 49).** Sign-up and sign-in use Clerk. Two token kinds reach one place,
  `services/identity.ts` (`resolve`), used by `onAuth` and REST: a guest token (two parts, HMAC) or a
  Clerk session token (verified with `@clerk/backend` `verifyToken`, `authorizedParties` = `CLIENT_ORIGIN`;
  length up to `AUTH_TOKEN_MAX_LENGTH` 4096). Session tokens are short lived: the client asks Clerk for a
  fresh one before each join and REST call and never stores it.
  - `POST /api/account/link` `{ guestToken? }` with the session token as bearer (10/min per IP): the
    account's existing row, else this device's unlinked guest row linked in place, else a new row.
    Idempotent. An existing account wins; the device's guest data is not merged.
  - A guest token whose row has been linked is refused (`invalid_token`), and the client makes a new guest.
  - A session with no row yet is `invalid_token`; the client links and tries once more.
  - Database down or missing: guests play as before, an account join is `account_unavailable` and the
    client offers guest play. A lookup gives up after 2 s. **While the database is down a ban and the
    upgraded-token rule cannot be checked.**
  - **Profile (Spec 50).** `GET /api/profile` (bearer, guest or account; 60/min per IP) answers
    `{ data: { displayName, avatar, unlockedItems, isAccount, streak, badges: [{ id, earnedAt }] } }` (the last two
    since Spec 51), the caller's own only; `displayName` and `avatar`
    may be null. `503 UNAVAILABLE` without a database. The client asks from `net/profileApi.ts` (no token on the
    device: no request, and no guest token is made).
    **Creator prefill order:** signed in, the profile; else (guest, no profile yet, or the request failed)
    localStorage, then `DEFAULT_AVATAR`. A field the player changed while the profile was loading is kept.
    While an account's session or profile is loading, "Enter the church" waits (5 s limit on the request), so a
    join does not overwrite the saved look with this device's. A guest never waits.
  - Sign-out leaves the hall, forgets the guest token and the session; the next join is a new guest.
  - **Boundary exception:** Clerk's own components (`ui/auth/`, a lazy chunk) open their own connections.
    It is the only exception to invariant 5; our own calls stay in `net/`.
- Joining a room requires a valid guest or account token, which is verified
  in `ChurchRoom.onAuth`. After the zod check, the display name goes through
  the moderation filter; a flagged name is refused with
  `ServerError(400, "name_not_allowed")` (`NAME_NOT_ALLOWED_MESSAGE`). It is a
  different code from `invalid_token`, so the client keeps the guest token and
  shows "That name can't be used. Please choose another.". A banned player is refused with `banned`.
- **Server config keys (all optional in development):** `PORT`, `CLIENT_ORIGIN`, `GUEST_TOKEN_SECRET`,
  `MODERATION_LANGUAGES` (default `en,vi`), `CHAT_SLOW_MODE_SECONDS` (0-60, default 0),
  `TRUST_PROXY_HOPS` (0-5, default 0; 2 on Railway, so per-IP limits see the visitor),
  `DATABASE_URL` (required in production), `CLERK_SECRET_KEY` (without it accounts are off, in any
  environment) and the development-only `MAX_PLAYERS_PER_ROOM_OVERRIDE` (the server refuses to start in
  production if it is set). They are documented in `apps/server/.env.example`. The client takes
  `VITE_SERVER_URL` and `VITE_CLERK_PUBLISHABLE_KEY` (without it no sign-in button shows); no secret key
  ever reaches the client.
- **Tests and the database (Spec 56).** Tests never use the development database. `apps/server/vitest.config.ts`
  (also the server project of the root config) runs `src/testSetup.ts`, which sets `DATABASE_URL` to
  `TEST_DATABASE_URL`, or to `""` (not set, and `dotenv` leaves it alone). `TEST_DATABASE_URL` comes from the
  process environment only; with `CI` set and no value the run fails.
- **Avatar in the join options (Spec 20, 32).** `joinOptions.avatar` is `{ bodyPreset, outfitColor, outfitStyle }`
  (`outfitStyle` is optional: missing reads as `outfit-1`, an unknown id is refused like the others; ids from `shared/avatar.ts`, zod `avatarSchema`; extra properties are dropped). Missing means
  `DEFAULT_AVATAR` (an older client or a script still joins). Present but invalid is refused in
  `onAuth` with `ServerError(400, "invalid_avatar")` (`INVALID_AVATAR_MESSAGE`), a code of its own
  so the client keeps its token; a bad token wins over a bad avatar (`invalid_token`). `onJoin`
  writes `Player.bodyPreset`, `Player.outfitColor` and `Player.outfitStyle` from `client.auth` and nothing changes them
  afterwards in Phase 3. Only ids travel; hex values and body scales stay in `shared` and are looked
  up on each side (unknown ids from a newer server read as the default look). **The preset is
  cosmetic:** the physics capsule, `PLAYER_HEIGHT`, speed and bounds are the same for every preset,
  and the drawn capsule is only scaled around the feet. The paths: `onAuth` → `client.auth` →
  `onJoin` → `Player`; the client reads its own look from its own `Player` entry into
  `playerStore.avatar` (same path as remote players).
- Users can only modify their own data: their avatar, delete their own
  candles and prayer requests.
- Roles: `user`, `moderator`, `admin`. Moderator/admin REST routes check the
  role on the server for every request. Moderators can mute, ban and
  approve/reject prayer requests. Admins can also manage verses, events and
  roles.
- Banned users (`bannedUntil` in the future) are rejected in `onAuth` and on
  every REST route that writes data.

## Invariants

1. Every client → server message and REST payload is validated with the zod
   schemas from `packages/shared` and rate limited before any logic runs.
2. All user-written text (chat, prayer requests, candle intentions, display
   names) goes through the moderation service before it is broadcast or
   stored.
3. User-written text is never rendered as HTML. No `dangerouslySetInnerHTML`
   with user content.
4. Message names, payload types and shared constants are defined only in
   `packages/shared`, never duplicated in the client or server.
5. Only `apps/client/src/net/` opens network connections. `game/` and `ui/`
   read from stores and call `net/` helpers. One exception: Clerk's own components
   in `ui/auth/` (Spec 49).
6. The server is the authority for seats, candles, chat delivery, roles and
   bans. Clients never decide these outcomes.
7. Candle intentions are private by default and private intentions are never
   sent to other clients.
8. Assets shipped to the client are compressed (Draco/KTX2) and fit the
   performance budget in `docs/project-plan.md` §6. It is measured with the dev-only
   `window.__churchPerf.sample(seconds)` hook (`game/debug/DevStats.tsx`, `frameSampler.ts`: average fps,
   1 percent low, draw calls and triangles, `renderer.info` geometry and texture counts, JS heap), so every
   spot and preset is recorded the same way (Spec 37). Method and numbers: `progress-tracker.md`.
9. No secrets (DB URL, auth secret keys) are ever bundled into the client.
