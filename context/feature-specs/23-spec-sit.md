# Feature Spec 23 — Sit (Phase 4, part 2 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.3 `sit` message, seat assignment, server state and client `net/`, 4.4 `stand` message, seated pose and Sit/Stand UI |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 22 — Interaction system |
| **Blocks** | Spec 28 — Ambient audio and Phase 4 verification (phase "done when") |

Phase 4 is split into seven specs:

1. Spec 22 — Interaction system: units 4.1–4.2
2. **Spec 23 — Sit** (this spec): units 4.3–4.4
3. Spec 24 — Database tables and seed data (Prisma): units 4.5–4.6
4. Spec 25 — Candle stand: units 4.7–4.9
5. Spec 26 — Prayer wall: units 4.10–4.12
6. Spec 27 — Daily verse: units 4.13–4.14
7. Spec 28 — Ambient audio and Phase 4 verification: units 4.15–4.17

## 1. Goal

A player walks up to a pew or a bench, uses it, and their avatar sits in a free seat. The
**server** picks the seat, so two players can never share one. Others see the seated avatar.
Moving, pressing Stand, or leaving frees the seat.

**Done when:** in two tabs, A sits in a pew and B sees A seated. B uses the same pew and gets
a different seat. With every seat of a pew taken, a third player is told it is full. A script
with many clients sending `sit` for one pew at once never produces two players in one seat.
A walks away or presses Stand and the seat is free again. Closing A's tab frees it.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Sit: "pews and benches with server-assigned seats", Success
  Criteria 6 ("Two players can never occupy the same seat")
- `context/architecture.md` — Networking Model (room state `seats`, messages `sit` and `stand`,
  "Interactions are server-authoritative"), Invariants 1, 4, 5 and 6
- `context/code-standards.md` — Colyseus (thin handlers, `this.clock`, persist through
  services), Testing ("Unit tests for … seat assignment")
- `context/ui-context.md` — Layout (action bar: "sit/stand")
- `context/ai-workflow-rules.md` — networked order, "More than one new client → server message
  type" means split
- `docs/project-plan.md` §4.3 (`seatId`, `seats` map, messages `sit` and `stand`), §5 Phase 4
- Spec 19 (emotes) for the same patterns: a separate state field, the cancel-on-move rule,
  timers and cleanup; Spec 12 (`positionCorrection` as the teleport path)

## 3. Scope

### In scope

- Seats derived from the Spec 22 furniture (`SEATS`), with a position, facing and exit point
- `sit` and `stand` messages (client → server), a server → client `sitRejected`
- `Player.seatId` and the `seats` map, kept in step by one service
- Seat assignment: the server picks the free seat nearest the player in the chosen pew or bench
- Auto stand when the player moves away, leaves, or is dropped past the reconnect window
- The seated pose, the Sit action registered with Spec 22, a Stand button
- Emotes are ignored while seated (open question, see §4)

### Out of scope

- Sitting on the floor or anywhere that is not a listed seat
- Choosing a specific seat in a pew (the server picks the nearest free one)
- Reserving seats, "save a seat for a friend", seat swapping
- A seated camera, sitting animations, the sit pose of the final rig (Phase 5)
- Sit-based features such as listening to a service (Phase 7)
- Interacting with other things while seated (stand up first)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Seats | `shared/src/seats.ts`: `SEATS` from the furniture: `{ id, furnitureId, x, y, z, rotY, exitX, exitZ, area }`, id `seat:<furnitureId>:<n>`. `y` is the feet height on the seat. `seatsOfFurniture(id)` returns them in order. Exit point = the seat position `SEAT_EXIT_DISTANCE` (1.0 m) in front of it. | One definition for both sides. A stand point needs no search. |
| What the client sends | `MESSAGE.sit` `{ furnitureId }` (a pew or bench id, from the interactable the player used). **Never a seat id.** | The server assigns. The client cannot ask for a taken or a far seat. |
| Assignment | A pure `seatAssignment.ts`: given the player's last accepted position, the furniture's seats and the occupied set, return the free seat with the smallest planar distance to the player, ties by lowest index, or `full` or `too_far`. | Testable without a room |
| Range | The chosen seat must be within `SEAT_REACH` (2.0 m) of the player's last accepted position. | Cannot sit from across the room |
| Occupancy | `state.seats: MapSchema<string>` seatId → session id (plan §4.3) and `Player.seatId` (`""` when none). Both are written **only** by `services/seatService.ts` (`occupy`, `release`, `seatOf`), so they cannot disagree. | Plan state. One writer. |
| Atomicity | A room is single-threaded and the service does check-and-set in one synchronous call. A test hammers it. | Two players cannot take one seat |
| `anim` stays locomotion | `Player.anim` is unchanged (`idle`, `walk`, `run`). Seated is `Player.seatId !== ""`. The plan's draft `anim` union lists `sit`. This differs, for the reason recorded in Spec 19. Record it again in the tracker. | Same as emotes: validated `move`s are the only writer of `anim` |
| Taking a seat | After success the server writes the seat pose into `Player` (`x`, `y`, `z`, `rotY`), resets its per-client last-accepted pose and time to it (so the next `move` is judged from there), clears any emote, and sends that client `positionCorrection` with the seat pose. The client teleports through the existing Spec 12 path. | Reuses the proven teleport. The body ends on the seat. |
| Seated and moves | While seated the client sends no `move`. An accepted `move` that is `SEAT_RELEASE_DISTANCE` (0.6 m) or more from the seat, or whose `anim` is not `idle`, **releases the seat** without a teleport. | A misbehaving or old client cannot keep a seat while walking about |
| Standing | `stand` `{}` (client → server): if seated, the server releases the seat, writes the exit pose into `Player`, resets the last-accepted pose to it, and sends `positionCorrection` with the exit pose. Pressing a movement key while seated makes the client send `stand` first and then walk. | A walking key is a stand request. One place decides where the player ends up. |
| Leaving | `onLeave` releases the seat (it runs when the reconnect window ends, Spec 14), and `onDispose` clears the map. A dropped player keeps the seat during the grace window. | Consistent with how the player is kept for 20 s |
| Rate limit | `sit` and `stand` share one limiter per client: 2 per second, burst 3, over the limit dropped silently. | Human-paced, cheap |
| Messages | New client → server: `sit`, `stand` (**two types, so two units**, see below). New server → client: `sitRejected` `{ furnitureId, reason }`, `reason` in `full`, `too_far`, `unknown`, `already_seated`. A fixed vocabulary, no text. | Same shape as `chatRejected` and `reportResult` |
| No reply on success | The state change is the answer, as with emotes. | Less traffic |
| Emotes while seated | The server ignores `emote` while `seatId` is set, and the Emote button is disabled (`aria-disabled`) while seated. **Open question** in the tracker: should "pray" be allowed while seated? A seated prayer is natural in a church, but it needs a seated prayer pose. | Do not invent. Ignoring is the simplest safe default. |
| Seated pose | A pure function in `avatarPose.ts`: the body lowered to about 55 % of its height with a slight tilt back of 5°, facing the seat's `rotY`. Whole-body transform of the capsule, like the emote poses, scaled around the feet. | Grey-box first |
| Remote avatars | `remotePlayers.ts` mirrors `seatId` as `seated` beside `anim` and `emote` (not interpolated). A seated remote avatar uses the seated pose. | Same pattern as emotes |
| Holding the local body | While seated the local physics body must not fight the pew collider or fall. The implementation chooses the least invasive way that the pinned `ecctrl` and Rapier allow (for example set the body to fixed or disable it while seated, and restore it on stand), and records the choice. The seated avatar is drawn from the seat pose, not from the body. | A known technical risk. The spec fixes the outcome, not the call. |
| Pew colliders | The pew collider (Spec 22) is not changed. The player is released at the exit point, which is clear of any collider. | Keeps unit 4.1 stable |
| Client rule for showing | An avatar plays the seated pose while `seatId` is set. The 80 ms before a moving seated avatar is released is not hidden (the server clears `seatId` on the accepted move). | Seated is rare to leave by walking, since the client sends `stand` first |
| Interaction | The Sit action is registered for `seatGroup`. While seated, the prompt target is replaced by a **Stand** target: the action bar shows Stand (and `E` stands). | Plan: "sit/stand" in the action bar |
| Hidden players | A hidden player's seat is still occupied in the state. Nothing changes for seats. | Blocking must not free or hide seats from the server's view |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ seats.ts                      # SEATS, seatsOfFurniture, SEAT_* constants (+ tests)
├─ messages.ts                   # + sit, stand, sitRejected + schemas
└─ constants.ts                  # + SEAT_REACH, SEAT_RELEASE_DISTANCE, SEAT_EXIT_DISTANCE, SIT_RATE_LIMIT_*
apps/server/src/
├─ rooms/schema/Player.ts        # + seatId
├─ rooms/schema/ChurchState.ts   # + seats
├─ services/seatAssignment.ts    # pure: nearest free seat (+ tests)
├─ services/seatService.ts       # occupy, release, one writer of seats and seatId (+ tests)
└─ rooms/ChurchRoom.ts           # sit and stand handlers, release in the accepted-move path, onLeave, onDispose
apps/server/src/rooms/ChurchRoom.seats.test.ts
apps/client/src/
├─ net/
│  ├─ seatSender.ts              # sendSit(furnitureId), sendStand()
│  ├─ remotePlayers.ts           # mirror seatId
│  └─ connection.ts              # own seatId into playerStore, sitRejected receiver
├─ stores/playerStore.ts         # + seated
├─ settings/interactionLabels.ts # + verbs, "Stand"
├─ game/
│  ├─ avatar/avatarPose.ts       # + seated pose (pure, + tests)
│  ├─ player/PlayerAvatar.tsx    # seated pose, holds the body
│  ├─ player/Player.tsx          # stand before a movement key while seated
│  └─ remote/RemotePlayers.tsx   # seated pose
└─ ui/hud/
   ├─ ActionBar.tsx              # Stand button, Emote disabled while seated
   └─ interactionActions.ts      # register the Sit action
```

## 6. Implementation units

---

### Unit 4.3 — `sit` message, seat assignment, server state and client `net/`

**Boundary:** `packages/shared/`, `apps/server/src/{rooms,services}/`,
`apps/client/src/{net,stores}/`

One new client → server message (`sit`) and one server → client (`sitRejected`). Seats are
released here by moving, leaving and disposing. The `stand` message comes in unit 4.4.

**Tasks**

1. Shared: `seats.ts`, the `sit` message and the `sitRejected` message with their schemas, the
   constants (+ tests: the schema accepts a furniture id from the layout and rejects an empty
   or oversized id and extra fields, every seat lies inside its area and above its pew, exit
   points are inside the world and not inside any furniture box).
2. `seatAssignment.ts` (+ tests: nearest free seat, ties by index, full, too far, a pew of one
   seat, the player already between two seats).
3. `seatService.ts` (+ tests: occupy, double occupy refused, release, release by session,
   `Player.seatId` and `state.seats` always agree, hundreds of random operations keep the
   invariant "every occupied seat has exactly one owner and every owner has exactly one seat").
4. `Player.seatId` and `ChurchState.seats`. `ChurchRoom.handleSit`, thin: zod → rate limit →
   player exists → not already seated → `seatService` → state, pose reset, clear emote,
   `positionCorrection`. A failure sends `sitRejected`. Release in the accepted-move path,
   `onLeave` and `onDispose`. Ignore `emote` while seated.
5. Room tests: sit takes a seat, the second client gets a different one, a full pew sends `full`,
   a far player gets `too_far`, an unknown furniture id gets `unknown`, sitting twice gets
   `already_seated`, the sitter's `Player` carries the seat pose, an accepted far move releases
   the seat, a rejected move does not, an emote is ignored while seated, `onLeave` frees the
   seat, a drop with the player reconnecting inside the window keeps it, 20 clients sending
   `sit` for one 6-seat pew at once leave exactly 6 seated and 14 refused with no duplicate
   seats, an invalid payload and a flood are dropped.
6. Client `net/`: `sendSit`, mirror `seatId` for remote players (registry, not the interpolation
   buffer), own seat into `playerStore`, receive `sitRejected` (zod, then a toast with one fixed
   friendly line per reason). Restart the own-seat mirror after a reconnect.

**Verify**

- SDK script, two clients: `sit` gives each a different seat of one pew, a third gets `full`,
  `too_far` when the client stands 10 m away, a move releases, leaving frees. Inspect
  `state.seats` after each step.
- A stress script (20 and 50 clients) for the race. Zero duplicate seats over 100 runs.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.4 — `stand` message, seated pose and Sit/Stand UI

**Boundary:** `packages/shared/` (one message), `apps/server/src/rooms/`,
`apps/client/src/{net,game/{avatar,player,remote},ui/hud}/`

**Tasks**

1. Shared and server: the `stand` message (+ schema test), `ChurchRoom.handleStand`: zod → rate
   limit → seated? → release, write the exit pose, reset the last-accepted pose, send
   `positionCorrection` (+ room tests: stand frees the seat and puts the player at the exit
   point, standing while not seated does nothing, the next `move` from the exit point is
   accepted, flood is dropped).
2. Client `net/`: `sendStand`.
3. `avatarPose.ts`: the seated pose (+ tests: finite values, feet stay on the floor).
4. `PlayerAvatar`, `RemotePlayers` and the local body hold: the seated pose, no fighting the
   collider, restore on stand. Record the choice.
5. Register the Sit action for `seatGroup` with Spec 22. While seated: the prompt shows Stand
   instead, `E` and the action bar's Stand button call `sendStand`, and a movement key sends
   `stand` first.
6. The Emote button is disabled (`aria-disabled`) while seated, and an open wheel closes.
7. At 375 px the action bar still fits with Emote, Interact and Stand.

**Verify**

- Two tabs. A walks to a pew and presses E: A sits, B sees A seated in the right spot, facing
  the altar. B walks to the same pew and sits in another seat. A third tab sees both.
- A presses a movement key: A stands at the exit point, B sees it, the seat is free, B can take
  it right away.
- Press Stand in the action bar. Close A's tab while seated: B sees the avatar vanish and the
  seat is free (check the server state).
- Sit, then try the emote wheel: the button is disabled. Sit, then press W: a clean stand and a
  walk, no flicker in B's view.
- A full pew shows the "full" toast. Sitting while a modal is open is not possible.
- Frame rate on *Super light* is unchanged within noise with 12 fake players seated (temporary
  injection, removed afterwards). Record the draw calls.
- No new console errors.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** `sit` and `stand` are zod-validated and rate limited before any logic.
- **#4 Shared definitions:** seats, constants and message names in `shared`.
- **#5 Networking boundary:** only `net/` sends and receives. `ui/` and `game/` read stores.
- **#6 Server authority:** the server picks, grants and frees seats. The client never writes
  `seatId` or `seats`.
- **#8 Budget:** the seated pose adds no draw call. Measure.

Code standards to watch: handlers stay thin, one writer for the seat state, `this.clock` is not
needed here (no timers), no allocation in `useFrame`, named exports.

## 8. Definition of done

- [ ] Units 4.3 and 4.4 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] Success criterion 6 shown by the race scripts, not only by reasoning
- [ ] `context/architecture.md` updated: `sit`, `stand`, `sitRejected`, `Player.seatId` and
      `state.seats`, why `seatId` is separate from `anim`, how seats are released
- [ ] `context/ui-context.md` updated: Stand button, the Interact verbs
- [ ] `context/progress-tracker.md` updated with decisions (including how the body is held while
      seated) and the open question about emotes while seated
