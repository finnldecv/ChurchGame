# Feature Spec 54 — Spawn on a Free Slot (fix)

| | |
|---|---|
| **Phase** | Fix after Phase 6 verification (Spec 53, "Seen, older than this spec") |
| **Units** | F.1 Free spawn slot |
| **Estimate** | ≈ 0.25 day |
| **Status** | Not started |
| **Depends on** | Spec 11 (join flow and spawn), Spec 14 (reconnect) |
| **Blocks** | — |

## 1. Goal

A player who joins a hall does not appear inside another player.

## 2. Problem and root cause

`ChurchRoom.onJoin` picks the slot with `spawnPositionFor(this.state.players.size)`. The number of
players is not the number of a free slot:

1. A joins and gets slot 0. B joins and gets slot 1.
2. A leaves. One player remains.
3. C joins. `players.size` is 1, so C gets slot 1, where B was put.

The count also ignores where people are now: a player who walked onto a slot, or stayed on the
spawn point, is not considered.

## 3. References

- `context/architecture.md` — Networking Model
- `context/code-standards.md` — Colyseus, shared package
- `context/feature-specs/11-spec-join-flow-spawn.md`

## 4. Scope

### In scope

- The server picks the first spawn slot with nobody on it.

### Out of scope

- Keeping players apart after they spawn: there is still no player-to-player collision.
- Changing the slot layout, the room capacity or the client.

## 5. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| What counts as taken | A slot with any player in `state.players` closer than `2 × PLAYER_RADIUS` (planar) to it | Two bodies would overlap |
| Which positions | The server's current ones: walked, seated and reconnecting players included | They are what everyone sees |
| Which slot | The first free one in the existing order (`SPAWN_POINT`, then the rings) | Same result as today for players joining one after another |
| No free slot | The slot whose nearest player is farthest away | A join never fails because of spawning |
| Where | A pure `freeSpawnPosition(occupied)` in `packages/shared/src/world.ts`; `spawnPositionFor(index)` stays | Testable without a room; other tests use the slot list |

No schema or message change. An old client works with a new server.

## 6. Files created or changed by this spec

```
packages/shared/src/world.ts (+ world.test.ts)
apps/server/src/rooms/ChurchRoom.ts (+ ChurchRoom.test.ts)
context/architecture.md, context/progress-tracker.md
```

## 7. Implementation units

### Unit F.1 — Free spawn slot

**Boundary:** shared → server

**Tasks**

1. Shared tests first: no players → `SPAWN_POINT`; slot 0 taken → slot 1; slot 0 free and slot 1
   taken → slot 0; a player between two slots blocks both if both are too close; every slot taken →
   still returns a slot inside the courtyard.
2. Add `freeSpawnPosition`, export it, and call it in `onJoin` with the players already in state
   (before the new one is added). The accepted pose uses the same result.
3. Room test: A and B join, A leaves, C joins → C is at least `2 × PLAYER_RADIUS` from B. It must
   fail before the change.
4. Rewrite the room test "uses spawnPositionFor with the current player count" to state the new
   rule.

**Verify**

- The tests above pass, and the decor test "never blocks a spawn slot of a full hall" still passes.
- In two browser tabs: join A and B, close A, join a new tab. The new avatar stands clear of B.

## 8. Invariants that apply

The server decides the spawn position; the client only applies it.

## 9. Definition of done

- [ ] Unit F.1 complete, with the room test seen failing first
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build` pass
- [ ] `architecture.md` and `progress-tracker.md` updated (remove the known-problem line)

## 10. Open questions (defaults used)

- Should a dropped player's place count as taken during the reconnect window? Default: yes.
