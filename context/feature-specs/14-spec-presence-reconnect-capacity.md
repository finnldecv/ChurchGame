# Feature Spec 14 — Presence, Reconnect & Room Capacity (Phase 2, part 6 of 6)

| | |
|---|---|
| **Phase** | 2 — Multiplayer core (`docs/project-plan.md` §5) |
| **Units** | 2.7 Join / leave handling and reconnect after a brief disconnect, 2.8 Room full → new instance ("Hall N") and phase verification |
| **Estimate** | ≈ 2.5 days |
| **Status** | Implemented (two-device check open, see progress-tracker.md) |
| **Depends on** | Spec 13 — Remote players & name tags |
| **Blocks** | Phase 3 — Social layer, starting with Spec 15 — Moderation v1 |

Phase 2 is split into six specs:

1. Spec 09 — Shared protocol & room state: unit 2.1
2. Spec 10 — Guest identity & room auth: unit 2.2
3. Spec 11 — Join flow & spawn: unit 2.3
4. Spec 12 — Local movement sync & server validation: unit 2.4
5. Spec 13 — Remote players & name tags: units 2.5–2.6
6. **Spec 14 — Presence, reconnect & room capacity** (this spec): units
   2.7–2.8. This spec holds the **phase "done when"** and the **phase
   definition of done**.

## 1. Goal

Make presence reliable. A closed tab removes its avatar for everyone. A brief
network drop does not lose the player's place. When a room has 50 players the
next visitor lands in a new instance, and each instance is shown as "Hall 1",
"Hall 2" and so on.

**Phase 2 done when:** 5+ browser tabs (and 2 different devices) can all see
each other walking smoothly, and closing a tab removes that avatar for
everyone (`docs/project-plan.md` §5 Phase 2).

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Core User Flow step 3 ("Hall 1, Hall 2…"),
  Goals 2 and 3
- `context/architecture.md` — Networking Model (room = one church, capacity
  50, auto-created instances), Invariants 1, 5 and 6
- `context/code-standards.md` — Colyseus (`onAuth`, `this.clock` for timers,
  no bare `setInterval`), React (selectors), Styling (HUD `pointer-events`)
- `context/ui-context.md` — HUD layout, toasts (top-center, 4 s), the
  connection status pill
- `context/ai-workflow-rules.md` — "multiplayer features are verified with at
  least two browser tabs", the "before moving on" list
- `docs/project-plan.md` §4.3 (rooms and "Hall 1, Hall 2…"), §5 Phase 2,
  §6 (performance and network budgets), §9 (testing strategy)

## 3. Scope

### In scope

- Room-level leave handling: consented leave removes the player at once.
  A non-consented drop keeps the player for a short grace period and allows
  the same client to reconnect.
- Client reconnect: automatic retries, a "Reconnecting…" status, restoration
  of the avatar's place, and a clear failure state with a way to rejoin
- Server hall numbering and the Hall label in the HUD
- Verified room-full behavior (the matchmaker opens a new instance)
- Phase 2 verification: 5+ tabs, 2 devices, bandwidth and performance numbers
- Final cleanup so the room can be used by the next phases

### Out of scope

- Choosing a specific hall, joining a friend's hall, or a hall list UI. The
  plan says the UI shows the halls so friends can pick the same one. Phase 2
  shows which hall you are in. A picker is a later decision. Add it as an open
  question in `progress-tracker.md`.
- Persisting anything across a room closing
- Multiple server processes and Redis (later)
- Duplicate-session rules (the same guest in two tabs is allowed, see
  Spec 10)
- Load testing at 4 rooms × 50 players (Phase 8)
- Banning and kicking (Phases 3 and 7)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Consented leave | `onLeave(client, code)`: a normal client leave (closing the page or `leaveChurch()`) removes the `Player` immediately. | "Closing a tab removes that avatar for everyone" |
| Brief disconnect | For a non-consented close (network drop), call `allowReconnection(client, RECONNECT_GRACE_SECONDS)` (initial 20, in `shared`). The `Player` stays in state, visible to others, until the window ends or the client returns. On timeout, remove it. | The plan asks for "reconnect after a brief disconnect". Check the exact 0.18 API in `@colyseus/core` before coding. |
| Closed tab detection | A closed tab usually sends a normal close code, a lost connection does not. A tab killed abruptly still falls into the grace path. The player disappears after the grace window then. Accepted. Verify what the browser sends in the Playwright check and record it. | Honest trade-off. A shorter grace window shortens ghosts, a longer one survives worse networks. |
| Frozen avatar while away | While a player is in the grace window, their avatar simply stops moving. No special visual. | Do not invent UI that the plan does not define |
| Auth during reconnect | `allowReconnection` re-uses the existing session. `onAuth` is not run again. The guest token was verified at the first join. | The SDK's reconnection token proves the session |
| Client reconnect | `net/connection.ts` keeps the SDK reconnection token for the current room (in memory, plus `sessionStorage` so a page reload within the window can rejoin). On an unexpected leave it retries with a backoff (initial 1 s, 2 s, 4 s, max 3 attempts within the grace window). | Brief drops and quick reloads should keep the player's place |
| Status | `connectionStatus` gains `reconnecting`. The existing HUD pill shows "Reconnecting…". Input stays enabled so the local avatar still moves, but `move` sends are paused. | Matches the Spec 03 status pill pattern |
| After retries fail | Status `error` with the message "Connection lost" and a Rejoin button that opens the join modal again (name prefilled). Remote avatars are cleared. | A clear exit, no silent dead state |
| State resync after reconnect | After a successful reconnect the client re-mirrors `state.players` (Spec 13 mirror restarts), clears stale buffers, and the local player teleports to the position the server holds. | The server's last accepted pose is the truth (invariant 6) |
| Hall numbering | On `onCreate`, the room takes the lowest positive integer not used by another live `ChurchRoom` and sets `{ hall }` as room metadata (`setMetadata`). When a room is disposed its number frees up. The number is only a label, never an id. | Plan §4.3, overview flow step 3. Simple, deterministic. |
| Hall number in the client | `joinChurch` reads the hall from the joined room's metadata (or a state field if metadata is not readable from the SDK) into `connectionStore.hall`. The HUD pill shows "Hall 2 · 3/50"-style text only if a count is cheap to derive from the mirrored player list. Otherwise show "Hall 2". | Keep the HUD useful and small |
| Room full | Rely on Colyseus: `joinOrCreate` skips rooms at `maxClients` and creates a new one. No custom matchmaking in this phase. | Plan and architecture say the matchmaker opens a new instance |
| Testing the cap | A `MAX_PLAYERS_PER_ROOM` override for development only, via a server env var (`MAX_PLAYERS_PER_ROOM_OVERRIDE`, rejected in production by config validation) so the full case can be tested with 2–3 tabs. The room reads the capacity through `config`, defaulting to the shared constant. | Opening 50 tabs to test room-full is unrealistic. Production uses the shared value. |
| Locked rooms | Do not call `lock()` on full rooms by hand. `maxClients` already stops joins. | Less code |
| Server logging | Join, leave, reconnect and dispose lines stay `console.info` with session id and hall. No guest ids or names in logs. | Privacy: minimal data stored and logged |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ constants.ts               # + RECONNECT_GRACE_SECONDS
└─ constants.test.ts
apps/server/src/
├─ config.ts                  # + MAX_PLAYERS_PER_ROOM_OVERRIDE (dev only)
├─ rooms/
│  ├─ ChurchRoom.ts           # onLeave grace + allowReconnection, hall number, capacity from config
│  ├─ hallNumber.ts           # pure: lowest unused positive integer
│  ├─ hallNumber.test.ts
│  └─ ChurchRoom.test.ts      # + leave, reconnect, hall and capacity tests
apps/client/src/
├─ net/
│  ├─ connection.ts           # reconnect flow, token storage, hall, resync
│  ├─ reconnect.ts            # pure: backoff schedule, attempt budget
│  ├─ reconnect.test.ts
│  └─ remotePlayers.ts        # reset on reconnect and on leave
├─ stores/connectionStore.ts  # + "reconnecting" status, + hall
└─ ui/
   ├─ ConnectionStatus.tsx    # reconnecting label and hall text
   └─ modals/JoinModal.tsx    # reused for "Rejoin"
```

## 6. Implementation units

---

### Unit 2.7 — Join / leave handling and reconnect

**Boundary:** `apps/server/src/rooms/`, `apps/client/src/net/`,
`apps/client/src/stores/`, `apps/client/src/ui/`

Follow the networked order: shared → server + tests → client `net/` → UI.

**Tasks**

1. Shared: `RECONNECT_GRACE_SECONDS` with a comment about the trade-off.
2. Server `ChurchRoom.onLeave(client, code)`:
   - Consented leave → delete the `Player`, forget the rate limiter and pose
     state for this client.
   - Otherwise → `await this.allowReconnection(client, RECONNECT_GRACE_SECONDS)`.
     On success keep the `Player` and the per-client state (the new
     connection takes over the same session). On rejection or timeout, delete
     as above. Use the room's own clock helpers for any timers, no bare
     `setInterval`.
3. Room tests: leaving removes the entry. A forced drop followed by
   `reconnect` within the window keeps the same `Player` (same session id and
   position). A drop with no reconnect removes it after the window (use a
   short window in the test). Two simultaneous leaves leave the state
   consistent.
4. Client `net/reconnect.ts` (pure): backoff delays and attempt budget derived
   from `RECONNECT_GRACE_SECONDS`. Tests: schedule values, attempts stop when
   the budget is spent.
5. Client `net/connection.ts`:
   - On `onLeave` with a non-consented code: set status `reconnecting`, pause
     the movement sender, retry using the reconnection token. Retries use
     the schedule above and respect the epoch / StrictMode rules from Spec 03.
   - Success: status `connected`, restart the remote player mirror, resume the
     sender, teleport the local player to the server's position for it
     (using the Spec 12 correction path).
   - Failure after the budget: status `error` ("Connection lost"), clear the
     remote registry and store, show the join modal again (name prefilled).
   - Page reload within the window: if a reconnection token is found in
     `sessionStorage` on start, try it before showing the join modal. If it
     fails, clear it and show the modal. Never store the guest token or name
     in `sessionStorage`.
   - `leaveChurch()` clears the stored reconnection token.
6. `ConnectionStatus`: label for `reconnecting` ("Reconnecting…") and the error
   state with the Rejoin action.
7. Server → remote clients: no new messages. Others see the avatar freeze
   during the grace window and disappear when the entry is removed. The
   Spec 13 mirror already handles removal.

**Verify**

- Two tabs. Close tab B: the avatar of B disappears in tab A within a second
  (consented leave). Reload tab B: it rejoins as a new player (or resumes if
  the reload happened inside the window).
- In tab B DevTools → Network → Offline for 5 seconds, then Online: the pill
  shows "Reconnecting…", then "Connected". B's avatar in tab A freezes, then
  continues from where it was. B's own avatar is placed where the server holds
  it. No duplicate avatar appears in either tab.
- Offline for longer than the grace window: tab A removes B's avatar after the
  window. Tab B ends in the error state with Rejoin. Rejoin works and B
  spawns at a spawn position again.
- Stop the server, wait, restart it: the client ends in the error state and
  Rejoin works (the old room no longer exists).
- Kill the browser process of tab B abruptly (Task Manager): tab A removes
  B's avatar after the grace window at most. Record the observed delay.
- No console errors and no leaked intervals (check by leaving and rejoining
  several times: `getEventListeners` or the Performance monitor shows no
  growth).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 2.8 — Room full → new instance, Hall label, phase verification

**Boundary:** `apps/server/src/rooms/`, `apps/server/src/config.ts`,
`apps/client/src/{net,stores,ui}/`

**Tasks**

1. `rooms/hallNumber.ts`: `lowestFreeHall(usedNumbers: number[])` returning the
   lowest positive integer not in the list. Tests: empty list, gap in the
   middle, contiguous list, duplicates, unsorted input.
2. Server: `onCreate` queries the live rooms of this type (Colyseus
   matchmaker query for rooms named `ROOM_NAME`), picks `lowestFreeHall` and
   calls `setMetadata({ hall })`. Guard the race where two rooms are created at
   once: if the number collides after creation, accept it. Numbers are labels
   only. Tests: a first room is Hall 1; a second concurrent room is Hall 2; after
   disposing Hall 1 the next new room takes Hall 1 again.
3. Server config: `MAX_PLAYERS_PER_ROOM_OVERRIDE` (positive integer, dev and
   test only; config validation fails if it is set when `NODE_ENV` is
   `production`). `ChurchRoom.maxClients` reads the config, defaulting to
   `MAX_PLAYERS_PER_ROOM`. Add it to `.env.example` with a comment. Update
   the existing capacity test to still assert the default is 50.
4. Room tests: with a small override, the Nth+1 client is placed in a second
   room by `joinOrCreate` (use the testing helpers to make two clients join
   through the matchmaker), and rooms never exceed their capacity.
5. Client: `joinChurch` reads the hall number into `connectionStore.hall`. The
   `ConnectionStatus` pill shows "Hall N". Hide the text if the value is
   missing. Keep the status label accessible (no color-only meaning).
6. Open question to record in `progress-tracker.md`: do players need to pick a
   hall to join friends (and how)? Not implemented here.
7. Phase verification (no code unless something fails). Record the results
   in `progress-tracker.md`:
   - **5+ tabs** in one browser plus **2 different devices** (a second
     computer or a phone on the same network pointing at the dev machine's
     address, with `VITE_SERVER_URL` and `CLIENT_ORIGIN` set accordingly)
     all join and see each other walking smoothly.
   - Closing any tab removes that avatar for everyone.
   - Upstream bandwidth per walking player from the WS frame log, against the
     ≤ 2 KB/s target.
   - Server CPU and memory with 5+ clients walking, for context against the
     "1 vCPU / 1 GB handles ≥ 4 rooms × 50 players" target (a single room's
     result only, not a pass/fail).
   - Client draw calls and frame rate with 5+ real players on *Super light*
     and *Balanced*.
   - Interpolation looks smooth on the second device (over Wi-Fi).
   - Room full: set the override to 2 or 3, start enough tabs to exceed it,
     confirm "Hall 2" for the overflow players and that Hall 1 and Hall 2
     players do not see each other.
8. Remove any temporary dev settings. The override stays, documented and
   guarded.

**Verify**

- Everything under task 7 passes or is recorded as a gap with a reason.
- The phase "done when" from §1 is satisfied with 5+ tabs and 2 devices.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass
  from a clean `npm ci`.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** nothing new accepts client input. The reconnect path uses
  the SDK's token, and all handlers from Specs 09–12 still validate.
- **#4 Shared definitions:** `RECONNECT_GRACE_SECONDS` and the default
  capacity are in `packages/shared`. The dev override is server config only.
- **#5 Networking boundary:** reconnect, retries and the hall read live only in
  `net/`. `ui/` reads `connectionStore`.
- **#6 Server authority:** after a reconnect the server's stored pose is the
  truth. The hall number and capacity are server decisions.
- **#9 Secrets:** nothing sensitive is stored in `sessionStorage`. Only the
  reconnection token, which is short-lived.

Code standards to watch: `this.clock` for timers, no bare `setInterval`,
selectors on stores, HUD `pointer-events` pattern, named exports.

## 8. Definition of done (phase)

- [ ] Units 2.7 and 2.8 complete, each verified as described
- [ ] Phase 2 "done when" satisfied: 5+ tabs and 2 devices see each other
      walking smoothly, and closing a tab removes the avatar for everyone
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass from a clean `npm ci`
- [ ] No architecture invariant violated (§7). The known gap on display-name
      moderation (invariant 2) is still recorded for Phase 3.
- [ ] No new console errors, and no visible frame-rate drop on the *Super
      light* preset with 5+ players
- [ ] `context/architecture.md` updated: room lifecycle (grace period,
      reconnect), hall numbering, the dev capacity override
- [ ] `context/ui-context.md` updated if the HUD pill or error state gained
      new elements
- [ ] `context/progress-tracker.md` updated: Phase 2 complete, measured
      results, final network constants, the hall-picker open question,
      decisions. Propose ticking the Phase 2 checkboxes in
      `docs/project-plan.md` (protected file, do not edit)
