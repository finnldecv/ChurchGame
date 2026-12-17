# Feature Spec 19 — Emote Wheel (Phase 3, part 5 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.9 `emote` message, server state and client `net/`, 3.10 Emote wheel UI and avatar poses |
| **Estimate** | ≈ 2.5 days |
| **Status** | Not started |
| **Depends on** | Spec 16 — Chat & speech bubbles (shared files and the typing-focus gate). Independent of Specs 17 and 18. |
| **Blocks** | Spec 21 — Avatar persistence & phase verification |

Phase 3 is split into seven specs:

1. Spec 15 — Moderation v1: unit 3.1
2. Spec 16 — Chat & speech bubbles: units 3.2–3.4
3. Spec 17 — Mute & block: units 3.5–3.6
4. Spec 18 — Report a player (and the first Prisma setup): units 3.7–3.8
5. **Spec 19 — Emote wheel** (this spec): units 3.9–3.10
6. Spec 20 — Avatar creator: units 3.11–3.12
7. Spec 21 — Avatar persistence & phase verification: units 3.13–3.14

## 1. Goal

A player can open an emote wheel and choose **wave**, **bow**, **pray** or
**kneel**. Everyone in the hall sees the avatar act it out.

**Done when:** in two tabs, A picks "pray" from the wheel and B sees A's avatar
in a praying pose within a moment. Moving cancels it. "Wave" and "bow" end by
themselves after a couple of seconds. B's own avatar is unaffected.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Emotes: wave, bow, pray, kneel, sit. **Sit
  belongs to Phase 4** (seats are server-assigned) and is not built here.
- `context/architecture.md` — Networking Model ("emotes … validated by the
  server, then applied to state or broadcast"), Invariants 1, 5 and 6
- `context/ui-context.md` — Layout (bottom-center action bar, "the emote wheel
  opens from here"), Icons (Lucide, labels, 44 px targets), Border Radius
- `context/code-standards.md` — Colyseus (`this.clock` for timers, no bare
  `setInterval`), React (no allocation in `useFrame`), Testing
- `context/ai-workflow-rules.md` — "Grey-box first": placeholder poses now, final
  animation in Phase 5
- `docs/project-plan.md` §5 Phase 3 and Phase 5 ("Rigged chibi-style avatar with
  animations: idle, walk, run, sit, kneel, pray, wave, bow")

## 3. Scope

### In scope

- Shared emote names and the `emote` message (client → server)
- A server-owned `Player.emote` field, timers with `this.clock`, cancel on move
- Client mirror into the local and remote avatar poses
- Procedural placeholder poses for the capsule avatar
- Action bar (first version) with an Emote button, and the radial wheel
- Keyboard and touch use of the wheel

### Out of scope

- Sit and stand (Phase 4)
- Rigged animation clips (Phase 5). Poses here are whole-body transforms of
  the capsule.
- Emote sounds, particles, text such as "*waves*" in chat
- Custom or unlockable emotes (post-MVP progression)
- Emote targeting another player
- Hotkeys outside the wheel (none defined by the plan)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Names | `EMOTES = ["wave", "bow", "pray", "kneel"] as const` in `shared`, with `EmoteName`. Each has a `mode`: `timed` (wave, bow) or `held` (pray, kneel). | Plan list |
| `anim` stays locomotion | `Player.anim` keeps `idle`, `walk`, `run` and is still set only by validated `move`s. Emotes are a **separate** field, `Player.emote` (`""` when none). This differs from the plan draft, which put emotes inside `anim`. Record it. | `move` carries `anim` from the client. Letting it also carry emotes would let a client skip the emote rules, and break the Spec 12 validation. |
| Message | `MESSAGE.emote` (client → server) `{ emote }` with `emote` one of `EMOTES`. No other value. No server → client message: the state field is the broadcast. | One new client → server type |
| Rate limit | 2 per second, burst 3. Over the limit is dropped silently. | Human-paced, cheap to ignore |
| Timed emotes | Wave and bow last `EMOTE_DURATION_SECONDS` (wave 2.5, bow 2.5). The server sets `emote`, then clears it with `this.clock.setTimeout`. A new emote replaces the running one and clears its timer. All timers are cleared on leave and on room dispose. | Code standards: `this.clock`. No leaked timers. |
| Held emotes | Pray and kneel stay until the player moves, or sends the same emote again (toggle off), or sends a different one. | Praying is a state, not a gesture |
| Cancel on move | In the `move` handler, after a move is accepted: if the emote is set and the accepted move changed the position by at least `EMOTE_CANCEL_DISTANCE` = 0.3 m from the pose when the emote started, or `anim` is not `idle`, clear the emote. | A small tolerance so physics settling does not cancel a pose |
| Rejected moves | A rejected move does not cancel it. | Cheating cannot clear it, and nothing else depends on it |
| When it can start | Any time after join. A player who is walking can send an emote: it starts and is cancelled by the next accepted move at once. The client therefore only offers emotes while standing still (see below), and the server still accepts the message. | Server stays simple. The client avoids a useless call. |
| Client rule for showing | An avatar plays an emote pose only while its `anim` is `idle` **and** `emote` is set. Otherwise the locomotion pose wins. This is the same for local and remote avatars. | Hides the 80 ms gap before the server cancels a pose, so there is no flicker |
| Local avatar | Reads its own `emote` from the room state through `net/` into `playerStore.emote` (the sender does not set it optimistically). | One path, server authority |
| Remote avatars | `remotePlayers.ts` mirrors `emote` next to `anim`. It is not interpolated: the pose follows the latest value. `sampleRemotePlayer` returns it. | Emote changes are rare events |
| Placeholder poses | Pure functions in `avatarPose.ts` that return transforms on the capsule: **wave** = a side-to-side roll of the body (about 15°, 3 Hz) plus a small raised "hand" box on one side; **bow** = pitch forward 35° and back (ease in and out over the duration); **pray** = pitch 10° and a small hands-together box in front; **kneel** = lower the body by about 40 % of its height and pitch 8°. These are rough on purpose, and reuse the Spec 13 instancing. | Grey-box first |
| Instancing | The hand boxes use a third `instancedMesh` for all remote avatars (count set per frame), so draw calls rise by **at most 1**. Record the measured number. | Draw-call budget |
| Wheel | `EmoteWheel`: four wedge buttons arranged radially around a center close button, opened from the action bar's Emote button, in a Radix Popover. Each wedge shows an icon **and** a text label. `Esc` closes. Arrow keys move focus around the ring, `Enter` or `Space` selects, `1`–`4` select while it is open. Selecting closes the wheel and sends the emote. | Accessible, with no color-only meaning. Number keys only act while it is open. |
| Icons | Lucide icons for the four actions, picked at implementation from what the pinned version has. The label is always shown, since the icons may be ambiguous. | `ui-context.md` rule for icon buttons |
| Action bar | New `ui/hud/ActionBar.tsx` at bottom-center, `pointer-events: none` container, buttons `pointer-events: auto`, 44 px targets. It holds only the Emote button now. Sit/Stand and Interact join it in Phase 4. | Layout from `ui-context.md` |
| Disabled states | The Emote button is disabled while the connection status is not `connected` and while the avatar is moving (`anim` not `idle`). A disabled button keeps its focus ring and `aria-disabled`. | The client avoids pointless messages |
| Typing | The wheel does not open from the keyboard while a text field has focus (Spec 16 gate). | No hotkey conflicts |
| Chat bubble and tag | Name tags and bubbles keep their height. They do not follow a kneeling body down. | Accepted for the placeholder, revisit with the real rig (Phase 5) |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ emotes.ts                    # EMOTES, EmoteName, mode and duration table (+ tests)
├─ messages.ts                  # + emote + schema
└─ constants.ts                 # + EMOTE_CANCEL_DISTANCE, EMOTE_RATE_LIMIT_*
apps/server/src/
├─ rooms/schema/Player.ts       # + emote
├─ services/emoteRules.ts       # pure: next state on emote, should the move cancel it (+ tests)
└─ rooms/ChurchRoom.ts          # emote handler, cancel in move, timers via this.clock, cleanup
apps/server/src/rooms/ChurchRoom.emote.test.ts
apps/client/src/
├─ net/
│  ├─ emoteSender.ts            # sendEmote(emote)
│  ├─ remotePlayers.ts          # mirror emote
│  └─ connection.ts             # own emote into playerStore
├─ stores/playerStore.ts        # + emote
├─ game/
│  ├─ avatar/avatarPose.ts      # + emote poses (pure, + tests)
│  ├─ player/PlayerAvatar.tsx   # use the emote pose
│  └─ remote/RemotePlayers.tsx  # use the emote pose, hand instancedMesh
└─ ui/
   ├─ hud/ActionBar.tsx
   ├─ hud/EmoteWheel.tsx
   └─ hud/emoteWheelLayout.ts   # pure: wedge positions and keyboard order (+ tests)
```

## 6. Implementation units

---

### Unit 3.9 — `emote` message, server state and client `net/`

**Boundary:** `packages/shared/`, `apps/server/src/{rooms,services}/`,
`apps/client/src/{net,stores}/`

**Tasks**

1. Shared: `emotes.ts`, the message and schema (+ tests: all four names pass,
   anything else fails, `sit` is rejected for now).
2. `Player.emote` schema field, default `""`.
3. `emoteRules.ts` (+ tests): start timed, start held, toggle held off, replace
   a running emote, cancel by distance, cancel by non-idle `anim`, do not cancel
   below the distance.
4. `ChurchRoom` handler, thin: zod → rate limit → player exists → rules →
   state + timer. Cancel check inside the accepted-move path only. Per-client
   timer handles cleared in `onLeave` and `onDispose`.
5. Room tests: each emote sets `Player.emote`, wave clears itself after its
   duration (use a short duration through the room's clock), pray stays until
   an accepted move beyond the distance, a small shift does not cancel, a
   rejected move does not cancel, sending pray twice toggles it off, a new emote
   replaces the old one and the old timer does not clear the new emote, a
   player who leaves has no live timers, an invalid payload and a flood are
   dropped, a second client sees `emote` in state.
6. Client `net/`: `sendEmote`, mirror `emote` for remote players (in the
   registry beside `anim`, not in the interpolation buffer), and own `emote`
   into `playerStore`.

**Verify**

- SDK script with two clients: all four emotes appear in the other client's
  state, timed ones clear, held ones clear on a move, nothing leaks after a
  leave (check the server's timer count if exposed in a test hook, otherwise by
  the room test).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 3.10 — Emote wheel UI and avatar poses

**Boundary:** `apps/client/src/ui/hud/`, `apps/client/src/game/{avatar,player,remote}/`

**Tasks**

1. `avatarPose.ts`: pose functions for the four emotes (pure, no allocation,
   tests on key values: start, middle, end, and that the output is finite).
   A function chooses between emote and locomotion with the rule in §4.
2. `PlayerAvatar` and `RemotePlayers` use it. Add the hand boxes as one
   extra `instancedMesh`, with its count set per frame. Respect the draw
   distance and the hidden list from Spec 17.
3. `emoteWheelLayout.ts` (+ tests): the wedge angles and focus order.
4. `EmoteWheel` and `ActionBar` as described. The wheel closes on selection,
   on `Esc` and on an outside click. Focus returns to the Emote button.
5. Disabled states and the "typing" gate.
6. At 375 px the wheel fits, with wedges of at least 44 px, and the action bar
   does not collide with the chat button (they share the bottom edge). Move the
   chat button to the left, the action bar stays centered.

**Verify**

- Two tabs. A opens the wheel and picks each emote. In B: wave sways with a
  raised hand and ends, bow dips and returns, pray holds, kneel lowers and
  holds. In A's own view the same.
- While praying, A presses W: the pose cancels as soon as the avatar moves, with
  no flicker in B's view (watch it a few times).
- Pick "pray" again: it clears. Pick "kneel" then "wave": the wave replaces the
  kneel and ends by itself.
- Keyboard only: Tab to the Emote button, Enter, arrows, Enter or a number key,
  `Esc` to close. Typing in the chat box never opens the wheel.
- The button is disabled while walking and while disconnected.
- Close A's tab while praying: the avatar disappears for B.
- With 12 fake remote players all in an emote (temporary injection, removed
  afterwards): draw calls went up by at most one and frame rate on *Super
  light* is unchanged within noise. Record the numbers.
- No new console errors.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** the `emote` payload is zod-validated and rate limited
  before any logic runs.
- **#4 Shared definitions:** names, durations and limits in `shared`.
- **#5 Networking boundary:** only `net/` sends the emote and reads the field.
  `ui/` calls a `net/` helper, `game/` reads stores and the registry.
- **#6 Server authority:** the server sets and clears the emote. The client
  never writes it.
- **#8 Budget:** at most one extra draw call. Measure it.

Code standards to watch: `this.clock` for timers, no bare `setInterval`, no
allocation in `useFrame`, selectors, named exports.

## 8. Definition of done

- [ ] Units 3.9 and 3.10 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset with 12 avatars
      emoting
- [ ] `context/architecture.md` updated: `emote` message, `Player.emote` and why
      it is separate from `anim`, emote timers
- [ ] `context/ui-context.md` updated: action bar, emote wheel
- [ ] `context/progress-tracker.md` updated with decisions and measured draw
      calls. Note that **sit** moves to Phase 4 and that the plan's draft
      `Player.anim` union differs from this design.
