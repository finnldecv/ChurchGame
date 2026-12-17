# Feature Spec 12 — Local Movement Sync & Server Validation (Phase 2, part 4 of 6)

| | |
|---|---|
| **Phase** | 2 — Multiplayer core (`docs/project-plan.md` §5) |
| **Units** | 2.4 Send local movement at 10–15 Hz, validate speed and bounds on the server |
| **Estimate** | ≈ 2 days |
| **Status** | Implemented (unit 2.4) |
| **Depends on** | Spec 11 — Join flow & spawn |
| **Blocks** | Spec 13 — Remote players & name tags |

Phase 2 is split into six specs:

1. Spec 09 — Shared protocol & room state: unit 2.1
2. Spec 10 — Guest identity & room auth: unit 2.2
3. Spec 11 — Join flow & spawn: unit 2.3
4. **Spec 12 — Local movement sync & server validation** (this spec): unit 2.4
5. Spec 13 — Remote players & name tags: units 2.5–2.6
6. Spec 14 — Presence, reconnect & room capacity: units 2.7–2.8. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Make the local player's position, rotation and animation reach the server at
10–15 Hz, and make the server accept only plausible movement. Accepted values
are written to the player's state (so every client's state mirror updates).
Implausible values are rejected and the sender is told to go back.

**Done when:** moving in one tab updates that player's `x`, `y`, `z`, `rotY` and
`anim` in the server state (visible in a room test and in a second tab's state
log), a message that moves faster than allowed or leaves the world is rejected,
and the offending client is snapped back to its last accepted position.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Networking Model ("movement is
  client-authoritative with server sanity checks"), Invariants 1, 4, 5 and 6
- `context/code-standards.md` — Colyseus (validate → rate limit → service →
  state, thin handlers, never trust client positions), React (no `set` in
  `useFrame`, no per-frame allocation), Testing (room test per message type)
- `context/ai-workflow-rules.md` — networked-feature order, "one new
  client → server message type per step", the "before moving on" list
- `docs/project-plan.md` §4.3, §5 Phase 2, §6 (network ≤ 2 KB/s upstream)

## 3. Scope

### In scope

- Pure server movement validator (speed, world bounds, height, anim value)
- `move` handler in `ChurchRoom`: validate → rate limit → validator → state
- A server → client `positionCorrection` message when a move is rejected
- Client sender in `net/`: a fixed-rate loop reading the local player's pose
- Client handling of a correction: teleport back
- Shared constants and the correction message name in `packages/shared`

### Out of scope

- Rendering other players and interpolation (Spec 13)
- Collision checks on the server (walls). The server checks bounds and speed
  only. Players can in principle walk through walls with a modified client.
  Accepted for a non-competitive game (plan §4.3). Do not add server physics.
- Jump or fly checks beyond the simple height range
- Kicking or banning cheaters. Rejections are only logged for now. Moderation
  tooling comes with Phase 3 and Phase 7.
- Reconnection state recovery (Spec 14)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Send rate | `MOVE_SEND_HZ` (12 initially) from `shared`, using a fixed interval driven by the frame loop (accumulate `delta`, send when the interval is reached). Do not use `setInterval`. | One source of truth. Frame-loop driving avoids sending while the tab is hidden and the loop is paused. |
| Send only on change | Send when position moved more than a small epsilon, rotation changed, or the animation changed. When nothing changed, send nothing. | Saves upstream bandwidth (plan §6: ≤ 2 KB/s) and keeps idle players free |
| Payload size | `{ x, y, z, rotY, anim }`, numbers rounded to 2 decimals (1 cm) before sending | Smaller messages, enough precision. A single `move` is about 60 bytes, so 12 Hz is well under 2 KB/s. |
| Where the sender lives | `net/movementSender.ts` is a plain class/function created by `net/connection.ts` that exposes `tick(delta, pose)`. A tiny component in `game/player/` calls it each frame with a reused pose object. | `game/` cannot open connections (invariant 5). It only hands data to a `net/` helper. |
| Validator | `services/movementValidator.ts`: pure `validateMove(previous, next, elapsedSeconds)` returning `{ ok: true, position }` or `{ ok: false, reason }`. | Handlers stay thin. Testable without a room. |
| Speed rule | Allowed distance = `RUN_SPEED * MAX_SPEED_TOLERANCE * elapsed`, with `elapsed` clamped to a minimum (so a burst of messages cannot teleport in tiny slices) and a maximum (so a long gap allows only a bounded jump). Planar distance (x, z). Initial clamp: min 0.05 s, max 1 s. | Network jitter and Rapier's step make exact speeds impossible. The tolerance absorbs them. The clamp stops "stall then teleport". |
| Elapsed time | The server measures time between messages with its own clock (`this.clock.currentTime` or `Date.now()` in a service, injected for tests). The client timestamp is not used. | Never trust client time |
| Bounds rule | `x`/`z` must be inside `WORLD_BOUNDS` (shared). `y` must be inside `[SPAWN_POINT.y - 1, SPAWN_POINT.y + MAX_PLAYER_Y]` (`MAX_PLAYER_Y` initial 5 m, in `shared`, covers stairs and slopes). | Plan: "out-of-bounds positions" are rejected. Matches `useRespawn` limits on the client. |
| Anim rule | Already validated by zod against `PLAYER_ANIMATIONS`. | One list |
| Rejection | The state is **not** changed. The server sends `positionCorrection` `{ x, y, z, rotY }` (the last accepted pose) to that client only. It counts rejections per client and logs them (rate limited log line). | The client must be told, or its own avatar and its state would diverge. No kick yet. |
| Correction name and shape | `MESSAGE.positionCorrection` (server → client) with `positionCorrectionSchema` in `shared/messages.ts`. Document it in `architecture.md` (the plan lists only client → server messages). | Invariant 4. This is the one new message this spec adds on the server → client side. |
| Rate limit | `MOVE_MESSAGES_PER_SECOND_LIMIT` from Spec 09, enforced per client with the shared limiter. Excess messages are dropped silently (no correction). | Invariant 1. Replying to spam would amplify it. |
| First move after join | The previous position is the spawn position the server wrote in Spec 09, and the "previous time" is the join time. | No special case. The client is teleported to spawn first (Spec 11). |
| Client reaction to a correction | `net/` writes it to `playerStore.correction` (a new object each time). `Player` teleports the body (same code path as spawn) and clears any move target. | One teleport mechanism for spawn, respawn and correction |
| Local respawn (Spec 06) | A respawn teleports the local player to spawn. The next `move` is then a large jump and would be rejected. The sender flags such events so the server accepts them, or the sender sends nothing until the teleport has been acknowledged. Choose the simplest of the two and record it. | Out-of-bounds respawn is rare, but a rejected respawn would fight the player |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ constants.ts              # + MAX_PLAYER_Y
├─ messages.ts               # + positionCorrection name and schema
└─ messages.test.ts
apps/server/src/
├─ services/
│  ├─ movementValidator.ts
│  └─ movementValidator.test.ts
└─ rooms/
   ├─ ChurchRoom.ts          # move handler, per-client last accepted pose and time
   └─ ChurchRoom.test.ts     # + move tests
apps/client/src/
├─ net/
│  ├─ connection.ts          # creates the sender, handles positionCorrection
│  ├─ movementSender.ts      # fixed-rate, change-only, rounded sends
│  └─ movementSender.test.ts
├─ stores/playerStore.ts     # + correction
└─ game/player/
   ├─ MovementBroadcaster.tsx# reads the pose each frame and calls the sender
   └─ Player.tsx             # teleports on a correction
```

## 6. Implementation units

---

### Unit 2.4 — Movement sync and validation

**Boundary:** `packages/shared/src/`, `apps/server/src/{services,rooms}/`,
`apps/client/src/{net,stores}/`, `apps/client/src/game/player/`

This unit adds one client → server message (`move`, already defined in
Spec 09) and one server → client message (`positionCorrection`). Build in
the networked order and verify each layer before the next.

**Tasks**

1. Shared: `MAX_PLAYER_Y`, the `positionCorrection` name and schema (finite
   numbers). Tests extended.
2. Server `services/movementValidator.ts` with tests:
   - Accepts: standing still, walking speed, running speed, running speed
     plus tolerance, a first move right after join.
   - Rejects: speed above the limit, a jump across the map in one message,
     `x`/`z` outside `WORLD_BOUNDS` (each side), `y` too low and too high.
   - Clamps: many messages with a tiny `elapsed` do not allow more total
     distance than real time would. A very long gap allows only the maximum
     bounded distance.
3. `ChurchRoom` `move` handler:
   - Parse with `moveMessageSchema`. Failure drops the message.
   - Check the per-client rate limit.
   - Call the validator with the stored last accepted pose and time.
   - Accepted: write `x`, `y`, `z`, `rotY`, `anim` to the `Player` and store
     the new pose and time.
   - Rejected: send `positionCorrection` with the last accepted pose.
   - Forget the client's rate limiter and pose on leave.
   - Room tests with `@colyseus/testing`: an accepted move changes the state;
     an invalid payload changes nothing; a too-fast move is rejected and the
     client receives the correction with the old pose; an out-of-bounds move
     is rejected; flooding above the rate limit leaves the state at the last
     accepted value and sends no corrections for the dropped extras.
4. Client `net/movementSender.ts`: pure logic with an injected `send`
   function. `tick(delta, pose)` accumulates time, sends at
   `1 / MOVE_SEND_HZ` intervals, skips unchanged poses (epsilon in a named
   constant), rounds values. Tests cover rate, no send when unchanged, send on
   rotation-only or animation-only change, rounding.
5. `net/connection.ts`: create the sender on join, route `tick` calls from
   `net/`, listen for `positionCorrection` (validate with the shared schema)
   and write it to `playerStore`. Dispose the listener and sender on leave.
6. `game/player/MovementBroadcaster.tsx` inside the canvas: `useFrame`
   calls the `net/` helper with a pose built from `ecctrl`'s `currPos`, the
   body rotation and the current animation, in one reused object. No store
   `set` and no allocation per frame.
7. `Player.tsx`: when `playerStore.correction` changes, teleport the body to
   it (reusing the spawn teleport) and clear the move target. Resolve the
   respawn interaction described in §4.
8. Remove temporary logging. A rejected-move server log line stays, rate
   limited so it cannot flood the log.

**Verify**

- Join with two tabs. Use a temporary server log or a throwaway script
  printing the state of tab A's `Player` as tab B watches: it follows A's
  walking and running, rotation and `anim` changes.
- Standing still: the Network tab (WS frames) shows no `move` frames. Walking
  shows about 12 per second. Estimate upstream bandwidth: well under 2 KB/s.
- Temporary dev hook in the browser console sending a `move` 50 m away from
  the current position: the state does not change, the tab receives the
  correction and snaps back. Same for a position outside `WORLD_BOUNDS`.
  Remove the hook afterwards.
- Click-to-move and running still feel unchanged. Walking along walls
  produces no corrections in the log (if it does, tune `MAX_SPEED_TOLERANCE`
  and record the value).
- Alt-tab away for 10 seconds and back: no correction storm, the player
  continues normally.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after this unit:

- **#1 Validation:** the `move` payload is parsed with zod and rate limited
  before it reaches the validator.
- **#4 Shared definitions:** both message names, both schemas and every limit
  are in `packages/shared`.
- **#5 Networking boundary:** `game/` only passes a pose to a `net/` helper.
  It never touches the room.
- **#6 Server authority:** the server decides whether a position is accepted
  and can overrule the client.

Code standards to watch: thin handler, validator as a service, no `set` or
allocation in `useFrame`, room test for the new message type, named exports.

## 8. Definition of done

- [x] Unit 2.4 complete, verified as described
- [x] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [x] No architecture invariant violated (§7)
- [x] `context/architecture.md` updated: the `positionCorrection` server →
      client message, the speed/bounds rules and the "no server wall
      collision" decision
- [x] `context/progress-tracker.md` updated: completed unit, final send rate,
      tolerance and clamp values, how respawn is handled, measured upstream
      bandwidth
