# Feature Spec 13 — Remote Players & Name Tags (Phase 2, part 5 of 6)

| | |
|---|---|
| **Phase** | 2 — Multiplayer core (`docs/project-plan.md` §5) |
| **Units** | 2.5 Remote player rendering with interpolation and animation sync, 2.6 Name tags |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 12 — Local movement sync & server validation |
| **Blocks** | Spec 14 — Presence, reconnect & room capacity |

Phase 2 is split into six specs:

1. Spec 09 — Shared protocol & room state: unit 2.1
2. Spec 10 — Guest identity & room auth: unit 2.2
3. Spec 11 — Join flow & spawn: unit 2.3
4. Spec 12 — Local movement sync & server validation: unit 2.4
5. **Spec 13 — Remote players & name tags** (this spec): units 2.5–2.6
6. Spec 14 — Presence, reconnect & room capacity: units 2.7–2.8. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Show every other player in the room as a moving avatar that glides smoothly
instead of jumping at network rate, plays the same idle / walk / run motion as
the local avatar, and carries a readable name tag.

**Done when:** with two tabs open, each tab shows the other player's avatar
walking, running and turning smoothly (rendered about 100 ms in the past), with
matching animation and a name tag above the head. Your own avatar never shows a
tag or a duplicate.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Networking Model ("remote players are
  interpolated, rendered ~100 ms in the past"), System Boundaries (`net/`
  holds interpolation buffers, `game/` renders), Invariants 3, 5 and 8
- `context/code-standards.md` — React (no `set` in `useFrame`, no allocation,
  `<Instances>` for repeated props, respect the graphics preset, dispose),
  Zustand (selectors), 3D Assets (avatar budget)
- `context/ui-context.md` — name tags (`--font-sans`, semibold, outline or
  backdrop), in-world UI uses drei `<Html>` or `<Text>`
- `context/ai-workflow-rules.md` — scoping and the "before moving on" list
- `docs/project-plan.md` §5 Phase 2, §6 (draw-call and triangle budgets,
  "hiding remote avatars beyond a distance")

## 3. Scope

### In scope

- `net/` mirror of `state.players` (add, change, remove) into a non-reactive
  remote-player registry holding interpolation buffers
- Pure interpolation: buffering snapshots, sampling at `now - delay`, angle
  wrapping, teleport snapping
- `game/remote/` rendering of all remote avatars, instanced to fit the
  draw-call budget
- Shared animation pose logic for local and remote avatars
- Name tags with distance culling
- A reactive list of remote player ids/names for React (add/remove only)

### Out of scope

- Real avatar models, outfit presets and colors (Phase 3 / 5). Remote players
  are the same placeholder capsule.
- Speech bubbles (Phase 3) and emote animations (Phases 3–4)
- Collision between players. Avatars are visual only for others and do not push
  each other.
- Handling disconnect, reconnect and room-full (Spec 14). Spec 13 only reacts
  to players appearing and disappearing in state.
- Level-of-detail models and lower update rates for far players. The plan lists
  them as techniques. Only distance hiding is done here.

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| State → client mapping | `net/remotePlayers.ts` subscribes to `state.players` through the SDK's state-callback API (check the installed `@colyseus/sdk` version for the exact name). `onAdd` creates a registry entry and a buffer, `onChange` pushes a snapshot, `onRemove` deletes both. The local session id is skipped. | Only `net/` touches the room (invariant 5). |
| Registry vs store | Positions live in a plain module-level registry (`Map<id, RemotePlayerBuffer>`), **not** Zustand. A small `remotePlayersStore` holds only `{ id, name }[]`, updated on add / remove / rename. | Positions change 20 times a second per player. Code standards forbid `set` for continuous data. Add/remove are discrete. |
| Snapshot time | Each snapshot is stamped with the client's receive time (`performance.now()`). | The server sends no timestamps. With a fixed 20 Hz patch rate and the delay below this is enough. |
| Render delay | `INTERPOLATION_DELAY_MS` (100) from `shared`. Each frame: `renderTime = now - delay`. | Plan §4.3 / architecture. Two patch intervals of headroom. |
| Sampling | Find the two snapshots around `renderTime` and lerp position and `rotY`. If `renderTime` is newer than the last snapshot, hold the last pose (no extrapolation). If older than the first, use the first. Keep a small bounded buffer (initial 10 snapshots), dropping old ones. | Simple, no overshoot when a player stops |
| Rotation | Interpolate by the shortest angle (wrap at ±π) | Avoids spinning the long way round |
| Teleports | If two consecutive snapshots are further apart than `TELEPORT_DISTANCE` (initial 5 m, `settings`-level constant on the client), snap instead of blending | A correction, respawn or first sample must not slide across the map |
| Animation | The latest `anim` string in state selects the pose. It switches at the sampled snapshot, not at receive time, so it matches the motion. | Keeps feet and motion in step |
| Shared pose logic | Extract the `MOTION` table and bob/lean calculation from `PlayerAvatar` into `game/avatar/avatarPose.ts` (pure, tested). `PlayerAvatar` and the remote renderer both use it. | One definition of "walk" and "run" for everyone |
| Rendering cost | Remote avatars are drawn with drei `<Instances>` (one instanced capsule + one instanced nose = 2 draw calls for all of them). Per-instance matrices are written in a single `useFrame`. Bob and lean are applied to the matrix. | Two meshes per avatar × 49 players would be ~100 draw calls, above the 80 *Super light* budget |
| Avatar capacity | The instanced meshes are sized for `MAX_PLAYERS_PER_ROOM - 1` instances | Fixed upper bound from `shared` |
| Shadows | Remote avatars cast shadows only when the active preset has shadows on (existing graphics settings). | Code standards: respect the preset |
| Hiding by distance | Remote avatars farther than the camera `far` of the active preset are not drawn (instance count / scale zero). Name tags hide beyond `NAME_TAG_MAX_DISTANCE` (initial 20 m). | Plan §6 technique. Name tags are DOM elements and must be limited. |
| Name tag implementation | drei `<Html>` (DOM, crisp text, supports Vietnamese diacritics with the app font) with `center`, `distanceFactor` off, `pointer-events: none`, and a dark pill backdrop using theme tokens. At most `NAME_TAG_MAX_COUNT` (initial 12) tags are mounted: the nearest ones. | DOM text is sharpest and uses the real font. The count cap bounds DOM cost on phones. |
| Name tag position | Follows the interpolated avatar position, offset above the head (`PLAYER_HEIGHT` + margin). Updated by moving a ref'd element inside `useFrame`, not by state. | No per-frame React renders |
| Name text safety | The name is rendered as React text, never as HTML (invariant 3). Long names are truncated with an ellipsis by CSS (`max-width`). | Invariant 3 |
| Own avatar | No name tag for the local player. | Not requested. Avoids clutter. |
| Local player in registry | Never added. The server state still contains the local player. The mapping skips its session id. | No duplicate avatar |

## 5. Files created or changed by this spec

```
apps/client/src/
├─ net/
│  ├─ remotePlayers.ts            # state mirror, registry, sampling entry point
│  ├─ interpolation.ts            # pure buffer + sample + angle wrap
│  ├─ interpolation.test.ts
│  └─ connection.ts               # start / stop the mirror on join / leave
├─ stores/remotePlayersStore.ts   # { players: { id, name }[] } add/remove only
├─ settings/
│  └─ remoteSettings.ts           # TELEPORT_DISTANCE, buffer length (client-only tuning)
└─ game/
   ├─ avatar/
   │  ├─ avatarPose.ts            # MOTION table + pose math (extracted from PlayerAvatar)
   │  └─ avatarPose.test.ts
   ├─ player/PlayerAvatar.tsx     # uses avatarPose
   └─ remote/
      ├─ RemotePlayers.tsx        # instanced avatars + per-frame matrices
      ├─ RemoteNameTags.tsx       # nearest N tags
      └─ NameTag.tsx
```

Note: `NAME_TAG_MAX_DISTANCE` and `NAME_TAG_MAX_COUNT` are display tuning, not
shared with the server, so they live in `settings/remoteSettings.ts` and not
in `packages/shared` (invariant 4 covers values both sides use).
`INTERPOLATION_DELAY_MS` is already shared (Spec 09). Use it, do not copy it.

## 6. Implementation units

---

### Unit 2.5 — Remote players with interpolation and animation sync

**Boundary:** `apps/client/src/net/`, `apps/client/src/stores/`,
`apps/client/src/game/remote/`, `apps/client/src/game/avatar/`

**Tasks**

1. `game/avatar/avatarPose.ts`: move the `MOTION` table and the bob / lean
   math out of `PlayerAvatar`. Export a pure function computing
   `{ y, leanX }` from an `AnimationName` and elapsed time, writing into a
   reused output object. Tests for each animation and for time continuity.
   `PlayerAvatar` uses it with no visible change.
2. `net/interpolation.ts` (pure): a `SnapshotBuffer` with `push(time, pose)`
   and `sample(renderTime, out)`, with the rules in §4. `interpolation.test.ts`
   covers: exact snapshot hit, midpoint blend, hold after the newest, clamp
   before the oldest, angle wrap across ±π, teleport snap above the
   threshold, buffer cap dropping old entries, an empty buffer.
3. `net/remotePlayers.ts`: subscribe on join, unsubscribe on leave. On add:
   create a buffer, seed it with the current state, update
   `remotePlayersStore`. On change: push a snapshot. On remove: delete
   buffer, update the store. Expose `sampleRemotePlayers(now, callback)` (or
   an iterator over a reused result object) for the renderer. Skip the local
   session id.
4. `stores/remotePlayersStore.ts`: the id/name list. Name changes are not
   possible yet, but update on a name change for safety.
5. `game/remote/RemotePlayers.tsx`: two `<Instances>` (capsule, nose) sized
   for `MAX_PLAYERS_PER_ROOM - 1`. One `useFrame` samples every remote buffer
   at `now - INTERPOLATION_DELAY_MS`, writes each instance matrix (position,
   yaw, bob, lean) using reused `Object3D` / `Matrix4` scratch values, and
   zeroes the unused instances. No allocation, no store writes.
6. Mount `RemotePlayers` in the scene (inside the physics-free part of
   `World`, since remote avatars have no colliders). Shadows follow the
   preset.
7. Remove any temporary dev code (see Verify).

**Verify**

- Two tabs joined. Walk in tab A: tab B shows A's avatar sliding smoothly
  (no 12 Hz stutter) with a visible lag of about a tenth of a second
  compared with tab A. Run: the lean and bob are stronger. Stop: the avatar
  holds still and returns to the idle motion.
- Orbit and walk around: the avatar faces the way it moves, with no spin the
  long way when crossing north-to-south headings.
- Trigger a correction or respawn on A (Spec 12 dev hook, removed again):
  B shows a snap, not a long slide across the map.
- Throttle tab A's CPU or background it for a few seconds: B's avatar of A
  stays put and then resumes without teleporting.
- Own avatar: tab A shows exactly one avatar for itself (no ghost at the
  server position).
- Performance: use a temporary dev injection that fills the remote registry
  with 49 fake moving players (remove it afterwards). With the dev stats
  overlay, draw calls stay under 80 on *Super light* and 150 on *Balanced*
  (remote avatars add about 2 calls), and the frame rate holds. Record the
  numbers.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 2.6 — Name tags

**Boundary:** `apps/client/src/game/remote/`, `apps/client/src/settings/`

**Tasks**

1. `settings/remoteSettings.ts`: add `NAME_TAG_MAX_DISTANCE` and
   `NAME_TAG_MAX_COUNT` next to the interpolation tuning values.
2. `game/remote/NameTag.tsx`: drei `<Html>` wrapping a small pill. Styling
   with Tailwind and theme tokens only (`--font-sans`, semibold, dark
   backdrop or outline, `rounded-full`, a `max-width` with ellipsis).
   `pointer-events: none`. The text is a React text node.
3. `game/remote/RemoteNameTags.tsx`: choose the nearest `NAME_TAG_MAX_COUNT`
   remote players within `NAME_TAG_MAX_DISTANCE` of the camera. Selection
   runs a few times per second (not every frame) and stores its result in a
   ref. React re-renders only when the set of tagged ids changes. Each tag's
   element position follows the sampled avatar position through a ref.
4. Hide tags for players hidden by the distance rule from Unit 2.5.
5. Update `ui-context.md` with the final name tag style if it adds anything
   to the existing description.

**Verify**

- Two tabs: tab B shows "Name of A" above A's avatar, readable on the sky,
  stone and grass backgrounds. Tab A shows no tag for itself.
- A name with Vietnamese diacritics (for example `Nguyễn Văn An`) renders
  correctly. A 20-character name does not overflow the pill.
- The tag follows a running avatar without lag relative to the body.
- Walk away beyond `NAME_TAG_MAX_DISTANCE`: the tag disappears. With the
  temporary 49-player injection, no more than `NAME_TAG_MAX_COUNT` tags exist
  in the DOM (inspect), and the frame rate holds on *Super light*.
- Tags are not clickable and do not block clicks on the ground behind them
  (click-to-move still works under a tag).
- Camera behind a wall: a tag may stay visible through a wall. This is accepted
  for Phase 2. Occlusion is not required. Note it if it looks bad.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#3 No HTML injection:** names are rendered only as React text inside the
  `<Html>` element, with no `dangerouslySetInnerHTML`.
- **#4 Shared definitions:** `INTERPOLATION_DELAY_MS` and
  `MAX_PLAYERS_PER_ROOM` come from `packages/shared`. Display-only tuning
  stays in `settings/`.
- **#5 Networking boundary:** only `net/` touches the room and the snapshot
  buffers. `game/` reads sampled values through a `net/` function and the
  small store.
- **#8 Budget:** remote avatars are instanced, add no assets and stay inside
  the draw-call and triangle budgets measured above.

Code standards to watch: no `set` or allocation in `useFrame`, instancing for
repeated meshes, graphics preset respected, disposal of manually created
resources on unmount, selectors on stores, named exports.

## 8. Definition of done

- [ ] Units 2.5 and 2.6 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No leftover dev injection, test hooks or debug logging
- [ ] `context/ui-context.md` updated: final name tag style
- [ ] `context/architecture.md` updated if interpolation or `net/` structure
      changed from this spec
- [ ] `context/progress-tracker.md` updated: completed units, measured draw
      calls and frame rate with 49 injected players, final delay, teleport
      threshold and name tag limits
