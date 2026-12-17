# Feature Spec 09 — Shared Protocol & Room State (Phase 2, part 1 of 6)

| | |
|---|---|
| **Phase** | 2 — Multiplayer core (`docs/project-plan.md` §5) |
| **Units** | 2.1 Shared protocol, `Player` schema and server-side player lifecycle |
| **Estimate** | ≈ 1.5 days |
| **Status** | Implemented and verified |
| **Depends on** | Spec 08 — Graphics presets & performance (Phase 1 complete) |
| **Blocks** | Spec 10 — Guest identity & room auth |

Phase 2 is split into six specs:

1. **Spec 09 — Shared protocol & room state** (this spec): unit 2.1
2. Spec 10 — Guest identity & room auth: unit 2.2
3. Spec 11 — Join flow & spawn: unit 2.3
4. Spec 12 — Local movement sync & server validation: unit 2.4
5. Spec 13 — Remote players & name tags: units 2.5–2.6
6. Spec 14 — Presence, reconnect & room capacity: units 2.7–2.8. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Define, once and in `packages/shared`, everything the client and server must
agree on for multiplayer: the player state fields, the `move` message, the
display-name rules and the networking constants. On the server, make
`ChurchRoom` create and remove one `Player` entry per connected client.
Nothing on the client changes yet.

**Done when:** a room test shows that a joining client gets a `Player` entry in
`state.players` with the server-assigned spawn position, and that the entry is
removed when the client leaves. Shared schemas reject malformed `move`
payloads and invalid names.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Networking Model (room state, messages),
  Invariants 1, 4 and 6
- `context/code-standards.md` — TypeScript (zod, `as const`, no enums),
  Colyseus (state in `rooms/schema/`, minimal state, thin handlers), Testing
- `context/ai-workflow-rules.md` — the networked-feature build order
  (shared schema → server handler + test → client `net/` → UI / 3D) and the
  "before moving on" list
- `docs/project-plan.md` §4.3 (room state schema draft, messages), §4.5
  (invariants), §6 (network budget)

## 3. Scope

### In scope

- Shared constants for networking: send rate, interpolation delay, speed
  tolerance, message rate limit
- Shared zod schemas and inferred types: `move` message payload, display name
- Shared `spawnPositionFor(index)` so the server can spread new players around
  the spawn point
- `Player` schema class on the server and `ChurchState.players`
- `ChurchRoom.onJoin` adds a player, `onLeave` removes it
- A reusable per-client rate limiter (pure, tested)
- Room tests with `@colyseus/testing`

### Out of scope

- Guest tokens and `onAuth` (Spec 10)
- Any client code (Specs 11–14)
- Validation of movement values (Spec 12). This spec only defines the schema.
- `outfitPreset`, `outfitColor` and `seatId` on `Player`. They arrive with the
  avatar creator (Phase 3) and seats (Phase 4). Add fields when the feature
  that uses them is built.
- Other messages (`chat`, `emote`, `sit`, `stand`, `lightCandle`, `report`).
  Later phases.
- Reconnection (Spec 14)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| `Player` fields in Phase 2 | `id` (session id), `name`, `x`, `y`, `z`, `rotY`, `anim` | The draft schema in plan §4.3 minus the fields no Phase 2 feature uses. State holds "only what clients need to render" (code standards). |
| Guest id in state | Not in `Player`. The server keeps `guestId` privately per client (Spec 10). | Clients do not need it. It stays out of broadcast state. |
| `anim` values | `AnimationName` from `shared/movement.ts` (`idle`, `walk`, `run`). Stored as a string in the schema and checked against `PLAYER_ANIMATIONS` on input. | One source of truth. `sit`, `pray`, `kneel`, `wave`, `bow` join the list in Phases 3–4. |
| `move` payload | `{ x, y, z, rotY, anim }`. Numbers must be finite. Zod enforces types only. Range and speed checks are Spec 12. | Plan §4.3: clients send position, rotation and animation |
| Message names | A `MESSAGE` const object in `shared/messages.ts`, starting with `move`. Later phases add keys. | Invariant 4: names are defined once |
| Network constants | `MOVE_SEND_HZ` (initial 12, within the plan's 10–15 Hz), `INTERPOLATION_DELAY_MS` (100), `MAX_SPEED_TOLERANCE` (initial 1.5 × `RUN_SPEED`), `MOVE_MESSAGES_PER_SECOND_LIMIT` (initial 30) in `shared/constants.ts` | Plan §4.3. Tunable. The server and client both read them. |
| Display name rules | `displayNameSchema` in `shared/names.ts`: trimmed, 2–20 characters, Unicode letters (including combining marks, so Vietnamese works), digits, spaces, `-`, `_`, `'` and `.`. No leading, trailing or repeated spaces after normalization. | Names are user text (invariants 2, 3). Profanity filtering waits for the moderation service (Phase 3). See Open item below. |
| Spawn spread | `spawnPositionFor(index)` returns a point on rings around `SPAWN_POINT`, at least `PLAYER_RADIUS * 3` apart, always inside the courtyard. The server passes the number of players currently in the room. | 50 avatars on one point look broken. Pure function, tested. Lives next to the layout data in `shared/world.ts`. |
| Patch rate | Keep the Colyseus default (50 ms, 20 Hz) | Matches the 100 ms interpolation delay (two patches). Revisit with the measurements in Spec 14. |
| Rate limiter | `services/rateLimiter.ts`: token bucket keyed by client, injected clock for tests | Invariant 1. Reused by later messages. |
| Server → client messages | None in this spec. A position correction message is introduced in Spec 12 where it is needed. | Do not add messages before a feature needs them |

**Open item (record in `progress-tracker.md`):** invariant 2 says display
names pass through the moderation service. That service is built in Phase 3.
Phase 2 enforces only the format rules above. Add the profanity filter to the
name check when moderation lands.

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ constants.ts            # + MOVE_SEND_HZ, INTERPOLATION_DELAY_MS, MAX_SPEED_TOLERANCE, MOVE_MESSAGES_PER_SECOND_LIMIT
├─ messages.ts             # MESSAGE names, moveMessageSchema, MoveMessage type
├─ messages.test.ts
├─ names.ts                # displayNameSchema, normalizeDisplayName
├─ names.test.ts
├─ world.ts                # + spawnPositionFor
├─ world.test.ts           # + spawn spread tests
└─ index.ts                # export the new modules
apps/server/src/
├─ rooms/
│  ├─ ChurchRoom.ts        # onJoin adds Player, onLeave removes it
│  ├─ ChurchRoom.test.ts   # + player lifecycle tests
│  └─ schema/
│     ├─ Player.ts
│     └─ ChurchState.ts    # + players: MapSchema<Player>
└─ services/
   ├─ rateLimiter.ts
   └─ rateLimiter.test.ts
```

## 6. Implementation units

---

### Unit 2.1 — Shared protocol, `Player` schema and player lifecycle

**Boundary:** `packages/shared/src/`, `apps/server/src/rooms/`,
`apps/server/src/services/`

**Tasks**

1. `shared/constants.ts`: add the four constants above with a short comment
   each (units, why).
2. `shared/messages.ts`: `MESSAGE = { move: "move" } as const`;
   `moveMessageSchema` = zod object with finite numbers `x`, `y`, `z`,
   `rotY` and `anim` as `z.enum(PLAYER_ANIMATIONS)`; export the inferred
   `MoveMessage`.
3. `shared/names.ts`: `normalizeDisplayName(raw)` (trim, collapse repeated
   spaces) and `displayNameSchema` built on it. Export `DISPLAY_NAME_MIN`
   and `DISPLAY_NAME_MAX`.
4. `shared/world.ts`: `spawnPositionFor(index)` returning `{ x, y, z }`.
   Index 0 is `SPAWN_POINT`. Following indexes fill rings outward. All
   positions stay inside `WORLD_AREAS.courtyard`, even for indexes above
   `MAX_PLAYERS_PER_ROOM` (wrap around instead of leaving the courtyard).
5. `server/rooms/schema/Player.ts`: `@colyseus/schema` class with the fields
   in §4. `ChurchState` gets `players = new MapSchema<Player>()`, keyed by
   session id. Use the schema definition style the installed
   `@colyseus/schema` version supports under this repo's `tsconfig`.
6. `ChurchRoom.onJoin`: create a `Player` with `id = client.sessionId`, a
   placeholder name (`"Guest"`, replaced by the real name in Spec 11), the
   spawn position for the current player count and `anim = "idle"`.
   `onLeave`: delete the entry. Keep both handlers thin.
7. `services/rateLimiter.ts`: `createRateLimiter({ limitPerSecond, now })`
   with `allow(key)` (token bucket, burst equal to one second) and
   `forget(key)`. Pure apart from the injected clock.
8. Tests:
   - `messages.test.ts`: valid payload passes. Missing field, `NaN`,
     `Infinity`, a string coordinate and an unknown `anim` fail.
   - `names.test.ts`: accepts `"Anna"`, `"Nguyễn Văn An"`, `"Mary-Jane"`.
     Rejects too short, too long, only spaces, `<b>x</b>`, emoji-only and
     control characters. Normalization collapses spaces.
   - `world.test.ts`: first spawn is `SPAWN_POINT`. 50 consecutive indexes
     are inside the courtyard, pairwise at least `PLAYER_RADIUS * 3` apart.
     An index beyond 50 still lands inside the courtyard.
   - `rateLimiter.test.ts`: allows up to the limit, blocks beyond it, refills
     over time, keys are independent, `forget` resets a key.
   - `ChurchRoom.test.ts`: joining adds one `Player` with the client's
     session id and a position inside the courtyard. Two clients get
     different positions. Leaving removes the entry.

**Verify**

- All new tests pass. The existing room tests (join/leave, capacity) still
  pass.
- `npm run dev`: the existing client still connects and logs `joined room`
  (the shell is unchanged). The server log shows the room created and the
  client joined.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after this unit:

- **#1 Validation:** `moveMessageSchema` and the rate limiter exist and are
  tested. The handler that uses them is Spec 12.
- **#4 Shared definitions:** message names, payload types, constants and the
  spawn function live only in `packages/shared`.
- **#6 Server authority:** the server sets the initial position. The client
  does not choose where it spawns.

Code standards to watch: schema classes in `rooms/schema/`, minimal state,
`as const` objects instead of enums, named exports, tests beside the code.

## 8. Definition of done

- [x] Unit 2.1 complete, verified as described (tests and dev check)
- [x] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [x] No architecture invariant violated (§7)
- [x] `context/architecture.md` updated if the room state description changed
      (the `players` map fields)
- [x] `context/progress-tracker.md` updated: completed unit, the open item
      about display-name moderation, the chosen constant values
