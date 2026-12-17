# Feature Spec 11 — Join Flow & Spawn (Phase 2, part 3 of 6)

| | |
|---|---|
| **Phase** | 2 — Multiplayer core (`docs/project-plan.md` §5) |
| **Units** | 2.3 Name entry, join or create a room, spawn in the courtyard |
| **Estimate** | ≈ 2 days |
| **Status** | Implemented |
| **Depends on** | Spec 10 — Guest identity & room auth |
| **Blocks** | Spec 12 — Local movement sync & server validation |

Phase 2 is split into six specs:

1. Spec 09 — Shared protocol & room state: unit 2.1
2. Spec 10 — Guest identity & room auth: unit 2.2
3. **Spec 11 — Join flow & spawn** (this spec): unit 2.3
4. Spec 12 — Local movement sync & server validation: unit 2.4
5. Spec 13 — Remote players & name tags: units 2.5–2.6
6. Spec 14 — Presence, reconnect & room capacity: units 2.7–2.8. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Replace the automatic connection on page load with a deliberate join step: the
visitor enters a display name, presses "Enter the church", joins (or creates)
a room and appears at the server-assigned spawn position in the courtyard.

**Done when:** the page shows the scene and a name modal. Entering a valid name
and pressing the button joins a room, the player is placed at the position the
server assigned, and the server state holds a `Player` with that name. Two tabs
get different, non-overlapping spawn positions.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Core User Flow steps 1–3
- `context/architecture.md` — Networking Model, Storage Model (localStorage),
  Invariants 1, 2, 3, 5 and 6
- `context/code-standards.md` — React (selectors, one store per concern),
  Styling (tokens, 44 px targets, 375 px), TypeScript (zod for localStorage)
- `context/ui-context.md` — Modals (~420 px card, full-screen sheet on
  mobile), buttons, inputs, motion, typography (16 px inputs on mobile)
- `context/ai-workflow-rules.md` — scoping and the "before moving on" list
- `docs/project-plan.md` §5 Phase 2 ("Join flow")

## 3. Scope

### In scope

- `JoinModal` with a name field, validation messages and the primary button
- Remembering the last name in `localStorage` (prefilled next time)
- `net/` exposes `joinChurch(name)`. The automatic connect in `App` goes away.
- The server uses the validated name and the spawn position for the new player
- The client teleports the local player to the server-assigned position
- Input is ignored until the join completes
- A "Connecting…" state on the button and a clear error with Retry

### Out of scope

- Avatar presets and outfit color in the join modal. The avatar creator is a
  Phase 3 item. Today the modal asks for a name only, and Phase 3 extends it.
- Account login, "Log in" link (Phase 6)
- Choosing a specific hall (Spec 14 shows which hall you are in)
- Profanity filtering of names (Phase 3, recorded in Spec 09)
- Sending movement (Spec 12) and rendering other players (Spec 13)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Join trigger | Explicit button press. The page does not connect on load. | The user must supply a name first. Project overview flow step 2. |
| When the modal shows | After the loading screen has faded (scene ready, `sceneStore`) | Flow step 1 then step 2. The visitor sees the church behind the modal. |
| Modal behavior | Not dismissible (no close button, Esc and overlay clicks do nothing) until joined. Uses the existing `Modal` primitive (add a `dismissible` prop if it does not have one). | There is nothing to return to before joining |
| Name field | Uses `displayNameSchema` from `shared`. Validated on submit and on blur. Error text under the field. Prefilled from `localStorage` key `church.displayName`. | Invariants 2 and 3: validated text, rendered only as React text |
| Name on the server | `joinOptionsSchema` (Spec 10) already validates it in `onAuth`. `onAuth` returns the normalized name along with `guestId`. `onJoin` writes it to `Player.name`. The client's copy is never trusted. | Server authority (invariant 6) |
| Join API | `net/connection.ts` exports `joinChurch(name)` and `leaveChurch()`. `connectToChurch` / `disconnectFromChurch` are replaced. The StrictMode epoch logic is kept for the leave path. | Invariant 5. One join entry point. |
| Spawn state | The server-assigned spawn is read from the room state once on join and stored in `playerStore` as `spawn: { x, y, z } \| null`. `connectionStore` is unchanged. | A discrete event, not per-frame data (code standards) |
| Teleport on join | `Player` reads `playerStore.spawn` when it changes, teleports the body (same way `useRespawn` does) and sets facing to default. | Reuses the Spec 06 teleport. No second mechanism. |
| Input gate | `Player` ignores keyboard and click-to-move input while `connectionStore.status !== "connected"`. The camera still works. | The avatar must not walk around before it exists for others. Check the Spec 06/07 code. If the gate needs a different place, record the choice. |
| Remembered name | `church.displayName` in localStorage, validated with `displayNameSchema` on read. Invalid stored values are ignored. | localStorage is external input |
| Errors | Network failure or server refusal shows the message in the modal with a Retry button. `invalid_token` retry logic stays in `net/` (Spec 10). | Existing Retry pattern from Spec 03 |
| Enter key | Pressing Enter in the field submits | Basic form behavior |

## 5. Files created or changed by this spec

```
apps/server/src/rooms/
├─ ChurchRoom.ts          # onAuth returns the name too; onJoin uses it
└─ ChurchRoom.test.ts     # + name and spawn tests
apps/client/src/
├─ App.tsx                # no auto-connect; renders JoinModal
├─ net/
│  ├─ connection.ts       # joinChurch(name), leaveChurch(), spawn read on join
│  ├─ displayName.ts      # get / save the remembered name (zod validated)
│  └─ displayName.test.ts
├─ stores/
│  └─ playerStore.ts      # + spawn
├─ ui/
│  ├─ components/Modal.tsx    # + dismissible prop
│  ├─ components/Button.tsx   # primary / secondary, only if one does not exist yet
│  ├─ components/TextField.tsx# labeled input with error text, only if none exists
│  ├─ modals/JoinModal.tsx
│  ├─ joinState.ts        # pure: when the modal is visible, submit rules
│  └─ joinState.test.ts
└─ game/player/
   └─ Player.tsx          # teleport to spawn, input gate
```

## 6. Implementation units

---

### Unit 2.3 — Join modal, join request and spawn

**Boundary:** `apps/server/src/rooms/`, `apps/client/src/{net,ui,stores}/`,
`apps/client/src/game/player/`

Follow the networked order: server → client `net/` → UI → 3D.

**Tasks**

1. Server: `onAuth` returns `{ guestId, name }` with the normalized name.
   `onJoin` sets `Player.name` from `client.auth.name`. Update the room test:
   the player's name matches, an invalid name is refused at `onAuth`, and the
   spawn position still comes from `spawnPositionFor`.
2. Client `net/displayName.ts`: `getStoredName()`, `storeName(name)`, both
   validating with `displayNameSchema`. Tests: valid, invalid, missing.
3. Client `net/connection.ts`:
   - `joinChurch(name)` stores the name, joins, reads the player's own entry
     from `state.players` (wait for it with the SDK's state callbacks if it
     has not arrived yet) and writes the spawn position to `playerStore`.
   - `leaveChurch()` replaces `disconnectFromChurch` and keeps the
     StrictMode-safe behavior.
   - Remove the `connectToChurch()` call from `App.tsx`.
4. `ui/joinState.ts`: pure `isJoinModalVisible({ sceneReady, status })` and
   `canSubmit(name)` helpers with tests (hidden while loading, shown when
   ready and not connected, hidden once connected, shown again after an
   error).
5. `ui/components`: add `Button` and `TextField` if they do not exist,
   following `ui-context.md` (tokens, radius scale, 44 px targets, 16 px
   input text on mobile). `Modal` gets `dismissible` (default true).
6. `ui/modals/JoinModal.tsx`: title in `--font-serif`, one name field with
   label, help text showing the allowed length, the primary "Enter the
   church" button, the connecting state (button disabled, label "Joining…")
   and the error + Retry state. Autofocus the field. Focus stays trapped in
   the modal while it is open.
7. `game/player/Player.tsx`: when `playerStore.spawn` becomes set, teleport
   the capsule there and zero its velocity, then clear any move target.
   Gate keyboard and click-to-move input on `status === "connected"`.
8. Remove any temporary console logging added during development. Keep the
   one `joined room` info line if Spec 03's verification relies on it.

**Verify**

- Load the page: loading screen, then the scene with the join modal over it.
  Walking keys and ground clicks do nothing yet. The camera can still orbit.
- Empty name, one character, 21 characters and `<b>x</b>` each show an error
  and do not connect (check the Network tab: no WebSocket).
- A valid name: the button shows "Joining…", the modal closes, the player is
  at the spawn point and can walk. The server log shows the join.
- Reload: the name field is prefilled with the last name.
- Open a second tab and join: both players are at different positions on the
  spawn rings (check with a temporary log of `playerStore.spawn`, then remove
  it). The server `state.players` has two entries with the entered names.
- Stop the server, press the button: an error and Retry appear. Start the
  server, press Retry: it joins.
- 375 px width: the modal is a full-screen sheet, no horizontal scroll, the
  input does not trigger iOS zoom (16 px), the button is at least 44 px tall.
- Keyboard only: Tab reaches the field and the button, Enter submits.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after this unit:

- **#1 Validation:** the name is validated by the same shared schema on the
  client (for feedback) and on the server (for trust).
- **#2 Moderation:** a known gap until Phase 3, recorded in Spec 09. Do not
  claim names are moderated.
- **#3 No HTML injection:** the name appears only as React text. Test with
  `<img src=x onerror=alert(1)>` as a name: refused by the schema, and never
  rendered as HTML anywhere.
- **#5 Networking boundary:** only `net/` joins the room. `ui/` calls
  `joinChurch` and reads stores.
- **#6 Server authority:** the spawn position and name come from the server.

Code standards to watch: selectors on stores, tokens instead of hex values,
`pointer-events` pattern (the modal overlay intentionally blocks the canvas),
named exports.

## 8. Definition of done

- [ ] Unit 2.3 complete, verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] `context/ui-context.md` updated: `Button`, `TextField` and the
      `dismissible` Modal option, if added
- [ ] `context/progress-tracker.md` updated: completed unit, where the input
      gate lives, anything deviating from this spec
