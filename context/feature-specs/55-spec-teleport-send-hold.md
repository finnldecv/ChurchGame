# Feature Spec 55 — No Stale Pose After a Teleport (fix)

| | |
|---|---|
| **Phase** | Fix after Phase 6 verification (Spec 53, "Seen, older than this spec") |
| **Units** | F.2 Teleport acknowledgement |
| **Estimate** | ≈ 0.5 day |
| **Status** | Not started |
| **Depends on** | Spec 11 (spawn teleport), Spec 12 (movement sync and validation) |
| **Blocks** | — |

## 1. Goal

Joining an occupied hall no longer logs `move rejected (too_fast)`, and the client never sends the
position it had before a teleport.

## 2. Problem and root cause

After a spawn or correction the movement sender must wait until the body has been moved. It guesses
this by distance: the body counts as arrived within `ARRIVAL_RADIUS` (1.5 m) of the target
(`apps/client/src/net/movementSender.ts`). A target that is already closer than that looks reached
before the teleport happens.

In an occupied hall this is the normal case:

1. The body waits at the origin. The server assigns a slot in the first ring, 0.945 m away (all six
   first-ring slots are inside 1.5 m).
2. `MovementBroadcaster` runs its frame callback before `useSpawnTeleport` in `Player`. If the
   first send is due in that frame (a frame of 83 ms or more, likely while other avatars load), the
   sender sends the **origin**, flagged `teleport: true`. The server accepts it.
3. The body is teleported. The next send, about 83 ms later, is 0.945 m from the last accepted
   pose. The limit is 9 m/s × 0.083 s = 0.75 m, so the server answers `too_fast` and sends the
   player back to the origin.

A hall with nobody in it spawns at the origin, so nothing moves and nothing is logged.

**Evidence (2026-12-25):** a script driving `createMovementSender` and `validateMove` with a 100 ms
first frame produced the flagged origin send and then `too_fast`. The frame order in the browser is
read from the code (ecctrl 2.0.2 and component order), not yet observed there.

The same guess is used for `positionCorrection`, the reconnect restore and the hall switch.

## 3. References

- `context/architecture.md` — Networking Model
- `context/code-standards.md` — client performance rules, `net/` boundary
- `context/feature-specs/12-spec-movement-sync-validation.md`

## 4. Scope

### In scope

- The sender waits for the teleport to be applied, not for the body to look close enough.

### Out of scope

- The server: speed limit, validator and `teleport` flag rules stay as they are.
- Spawn slot choice (Spec 54). That fix alone does not fix this: any joiner who gets a nearby slot
  still hits it.

## 5. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Release | `expectPose(flagged)` holds all sends until `teleportApplied()` is called | Exact, at any distance |
| Who calls it | `useSpawnTeleport`, right after `teleportBody` for a spawn or a correction, through `net/localPose.ts`; `useRespawn` likewise | `game/` still reaches the network only through `net/` |
| Stale position | Nothing extra: ecctrl refreshes `currPos` in its own frame callback, which runs before the broadcaster's, so the first send after the call reads the new position | No frame counting |
| Safety net | Keep `ARRIVAL_TIMEOUT_SECONDS` (2 s): after it, sending resumes | A missed call cannot mute a player |
| Removed | `ARRIVAL_RADIUS` and the target argument in the sender (click-to-move's own `ARRIVAL_RADIUS` is a different constant and stays) | No longer read |
| Rejected: a smaller radius | A near teleport still passes, or a player holding a key leaves the radius and waits 2 s | Still a guess |

## 6. Files created or changed by this spec

```
apps/client/src/net/movementSender.ts (+ test)
apps/client/src/net/{localPose.ts, connection.ts}
apps/client/src/game/player/{useSpawnTeleport.ts, useRespawn.ts}
context/architecture.md, context/progress-tracker.md
```

## 7. Implementation units

### Unit F.2 — Teleport acknowledgement

**Boundary:** `net/` → `game/`

**Tasks**

1. Sender test first: `expectPose(true)`, then a tick with the old position 0.945 m from the target
   and `delta` 0.1 sends nothing. After `teleportApplied()`, the next tick sends the new position,
   flagged. It must fail on the current code.
2. Change the sender and its existing `expectPose` tests (hold, release, timeout, pause then
   `expectPose`).
3. Add `notifyTeleportApplied()` to `net/localPose.ts` and call it from `useSpawnTeleport`.
4. `useRespawn` keeps flagging its jump: it announces the teleport and, the body being moved
   already, releases it at once.

No allocation or store write is added in `useFrame`.

**Verify**

- Two browser tabs, ten joins into the occupied hall with CPU throttling (4× or 6×): no
  `move rejected` line in the server log. Run the same steps before the change and record the count.
- Sit, stand, respawn (leave the world bounds), a reconnect and a friend's-hall switch still end at
  the right place with no rejection.

## 8. Invariants that apply

Movement stays client-authoritative with server sanity checks; only `net/` talks to the network.

## 9. Definition of done

- [ ] Unit F.2 complete, with the sender test seen failing first
- [ ] Before and after browser counts recorded in `progress-tracker.md`
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build` pass
- [ ] `architecture.md` and `progress-tracker.md` updated (remove the known-problem line)

## 10. Open questions (defaults used)

- If `too_fast` still appears in the browser after this change, there is a second cause: record the
  log lines and investigate. Do not raise the server's speed limit to hide it.
