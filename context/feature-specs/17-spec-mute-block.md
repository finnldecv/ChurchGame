# Feature Spec 17 — Mute & Block (Phase 3, part 3 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.5 Block list message, server-side filtering and stable player key, 3.6 People panel, Safety tab and client-side hiding |
| **Estimate** | ≈ 3 days |
| **Status** | Implemented |
| **Depends on** | Spec 16 — Chat & speech bubbles |
| **Blocks** | Spec 18 — Report a player |

Phase 3 is split into seven specs:

1. Spec 15 — Moderation v1: unit 3.1
2. Spec 16 — Chat & speech bubbles: units 3.2–3.4
3. **Spec 17 — Mute & block** (this spec): units 3.5–3.6
4. Spec 18 — Report a player (and the first Prisma setup): units 3.7–3.8
5. Spec 19 — Emote wheel: units 3.9–3.10
6. Spec 20 — Avatar creator: units 3.11–3.12
7. Spec 21 — Avatar persistence & phase verification: units 3.13–3.14

## 1. Goal

A player can stop seeing another player's chat (**mute**) or stop seeing them
at all, with the same applying the other way round (**block**). The choice is
remembered on the device. The server enforces the chat part, so a muted or
blocked player's messages are never sent to the person who muted them.

**Done when:** in two tabs, A mutes B and no longer receives B's chat while B
still sees A's; A then blocks B and neither sees the other's avatar, name tag
or bubble. After a reload both settings are still there. Unblocking from the
Safety tab restores everything.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Safety & Moderation: "Mute/block players.
  Blocking also hides the avatars from each other."
- `context/architecture.md` — Storage Model (muted/blocked list for guests in
  localStorage), Invariants 1, 5 and 6, Auth and Access Model (`guestId` is
  never synced)
- `context/ui-context.md` — Layout (top-right icon buttons, Settings modal with
  a Safety tab for blocked players), Component Library (Popover, Tabs, Toast)
- `context/code-standards.md` — Colyseus, React, Styling, Testing
- `context/ai-workflow-rules.md` — "more than one new client → server message
  type" is a split trigger, so there is exactly one here
- `docs/project-plan.md` §5 Phase 3 ("client-side hide + server-side filter"),
  §8 (risk: harassment by following)

## 3. Scope

### In scope

- A stable, public, non-reversible **player key** that survives rejoining
- One client → server message that replaces the sender's block list
- Server-side chat filtering from both lists, and a server → client list of
  session ids to hide
- Client persistence of the list in localStorage
- A People panel (who is here, with Mute and Block actions), the Safety tab in
  Settings, a `Toast` primitive
- Hiding avatars, name tags and bubbles of hidden players

### Out of scope

- Reporting (Spec 18). The People panel gets a Report action there.
- Blocking from a chat line or by clicking an avatar (the People panel is the
  one entry point for now)
- Stopping the server from syncing a blocked player's position. The server
  keeps one shared state; hiding is client-side, so a modified client could
  still show them. Accepted for this phase and recorded in the tracker.
- Server-side hiding with per-client state views (revisit if abuse shows up)
- Account-linked lists (Phase 6 can move them to the database)
- Moderator mutes and bans (Phase 7)
- A "quiet instance" (mentioned in plan §8 as a mitigation, not in Phase 3)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Mute vs block | **Mute:** you stop receiving their chat (and their bubbles). They still see you. **Block:** mute, plus both of you stop seeing each other's avatars, tags and bubbles, and they stop receiving **your** chat. | Matches "mute/block" in the plan and "blocking also hides the avatars from each other" in the overview |
| Identity | New synced field `Player.userKey`: the first 22 characters of base64url(HMAC-SHA256(`GUEST_TOKEN_SECRET`, `"userkey:" + guestId`)). Stable across sessions and tabs of the same guest, different per guest, and `guestId` cannot be recovered. | Session ids change every join, so a saved block list needs a stable key. Exposing `guestId` is forbidden (Spec 10). |
| Privacy of the key | Every client in the room can read every `userKey`. It is a pseudonym, so another player can recognise the same guest across visits. That is the point, but write it in the tracker as a known property. | Needed for blocking to survive a rejoin |
| Own key | The server also sends the player their own `userKey` (it is in `state.players` under their session id). The client ignores its own key in the list and the server drops it. | You cannot block yourself, and two tabs of one guest share a key |
| Message | One new client → server message: `blockList` `{ entries: { key, mode }[] }` with `mode` in `mute`, `block`. It **replaces** the server's copy for that client. Sent after join (and after reconnect, in `restoreAfterReconnect`) and after every change. | One idempotent message, no add/remove race. It is the only new client → server type. |
| Limits | `BLOCK_LIST_MAX` = 100 entries, key regex `^[A-Za-z0-9_-]{22}$`, rate limit 1 per second, burst 5. | Bounded server memory per client |
| Server storage | In memory per client (`Map<sessionId, Map<key, mode>>`), cleared in `onLeave`. Never persisted by the server in this phase. | The device owns the list (localStorage) |
| Chat filtering | `deliverChat` (the Spec 16 seam) skips a recipient when the recipient's list holds the sender's key with any mode, **or** the sender's list holds the recipient's key with mode `block`. Nobody is told. | Both directions for block, one direction for mute |
| Hidden list | Server → client `hiddenPlayers` `{ ids: string[] }` (session ids): everyone with a **block** relationship in either direction to this client. Recomputed and sent when a block list changes, and when a player joins or leaves. Sent only if it changed. | The blocked player needs a way to hide the blocker without learning why |
| Not revealing blocks | `hiddenPlayers` does not say who blocked whom. A blocked player only sees that someone vanished. Chat from the blocker simply never arrives. | Reduces retaliation (plan §8: harassment) |
| Client hiding | `hiddenPlayersStore` holds the set. `RemotePlayers`, `RemoteNameTags` and `SpeechBubbles` skip ids in it. Interpolation keeps running (cheap) so a later unblock shows the avatar in the right place. | Simplest correct behaviour |
| Muted players | Their avatar stays visible. Their messages are not delivered by the server, so nothing hides them in the log. Their bubbles never arrive either. | The server filter already covers it |
| Persistence | localStorage `church.blockList` (key constant in `shared`): `{ v: 1, entries: { key, name, mode, at }[] }`, zod-validated on read. Invalid data is dropped with no crash. `name` is the last name seen, for display in the Safety tab only. | Architecture: "muted/blocked list for guests" in localStorage |
| People panel | A new top-right icon button (`Users`) opens a popover or sheet listing players in this hall: name, a muted/blocked badge (text, not color only) and a menu with Mute / Unmute / Block / Unblock. Rows come from `remotePlayersStore`, which gains `userKey`. | There is no way to pick an avatar in the 3D scene yet (tags are `pointer-events: none`) |
| Block confirmation | Block asks once inline ("They won't see you and you won't see them. Block?"). Mute does not ask. | Block has a bigger effect |
| Players who blocked me | They are not in `hiddenPlayers`'s meaning for the list: the People panel hides every id in `hiddenPlayers` that is not in my own block list. | You should not see a row for someone who blocked you |
| Safety tab | Settings gets a "Safety" tab: list of saved entries (name, mode, Unblock/Unmute), even when the person is not in the room. Empty state text. | `ui-context.md` says Settings has a Safety tab |
| Toast | New `Toast` primitive in `ui/components/`: top-center, auto-dismiss after 4 s, `role="status"`, stacked. A `toastStore` and `showToast(text)`. | `ui-context.md` lists it; Spec 18 reuses it |
| Name changes | If a known key shows up with a new name, update the saved `name`. | Keeps the Safety tab accurate |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ messages.ts                  # + blockList, hiddenPlayers + schemas
├─ constants.ts                 # + BLOCK_LIST_MAX, BLOCK_LIST_STORAGE_KEY
└─ blockList.ts                 # key schema, entry schema, pure relation helpers (+ tests)
apps/server/src/
├─ rooms/schema/Player.ts       # + userKey
├─ services/userKey.ts          # HMAC derivation (+ tests)
├─ services/blockLists.ts       # per-room store: set, forget, isHiddenBetween, hiddenFor (+ tests)
├─ services/chatDelivery.ts     # recipient predicate uses the store
└─ rooms/ChurchRoom.ts          # blockList handler, hiddenPlayers sends
apps/server/src/rooms/ChurchRoom.blocks.test.ts
apps/client/src/
├─ net/
│  ├─ blockListStorage.ts       # zod-validated localStorage (+ tests)
│  ├─ blockListSender.ts        # sendBlockList(entries)
│  ├─ connection.ts             # receive hiddenPlayers, send list after join and reconnect
│  └─ remotePlayers.ts          # carries userKey into the store
├─ stores/
│  ├─ blockListStore.ts         # the saved entries (+ tests)
│  ├─ hiddenPlayersStore.ts
│  ├─ remotePlayersStore.ts     # + userKey
│  └─ toastStore.ts
├─ game/remote/                 # RemotePlayers, RemoteNameTags, SpeechBubbles skip hidden ids
└─ ui/
   ├─ components/Toast.tsx
   ├─ hud/TopRightButtons.tsx   # + People button
   ├─ hud/PeoplePanel.tsx
   └─ modals/SettingsModal.tsx  # + Safety tab (ui/modals/SafetyTab.tsx)
```

## 6. Implementation units

---

### Unit 3.5 — Player key, block list message and server filtering

**Boundary:** `packages/shared/`, `apps/server/src/{rooms,services}/`,
`apps/client/src/{net,stores}/`

Follow the networked order: shared → server + tests → client `net/` → store.
No panel yet; verify with SDK clients.

**Tasks**

1. Shared: `blockListMessageSchema`, `hiddenPlayersSchema`, entry and key
   schemas, `BLOCK_LIST_MAX`, `BLOCK_LIST_STORAGE_KEY`. Pure helper
   `isBlockedBetween(listA, keyA, listB, keyB)` style functions are tested
   (mute one way, block both ways, self ignored, unknown key).
2. Server: `userKey.ts` (deterministic, 22 chars, differs per guest, differs
   when the secret changes, does not contain the guest id). `Player.userKey`
   set in `onJoin` from `client.auth.guestId`. It is the only place the guest
   id is turned into something visible.
3. `blockLists.ts`: `set(sessionId, entries)` (drops the own key, truncates at
   the max, dedupes by key keeping `block` over `mute`), `forget`,
   `canReceiveChat(recipient, sender)`, `hiddenFor(sessionId, players)`.
4. `ChurchRoom`: `blockList` handler (zod → rate limit → store → recompute
   `hiddenPlayers` for this client and for every client whose set changed). On
   join and on leave, recompute for affected clients. `deliverChat` uses
   `canReceiveChat`.
5. Room tests: A mutes B: B's chat does not reach A, A's chat reaches B, a
   third client C gets both. A blocks B: neither receives the other's chat and
   both get each other in `hiddenPlayers`, C is unaffected. Unblocking restores.
   Same guest in two sessions share a key. B rejoining with a new session id is
   still blocked after A's list is re-sent (the key is the same, `hiddenPlayers`
   holds the new id). An oversize list, a bad key and own key are handled
   (truncated, dropped, ignored). A `hiddenPlayers` is not sent when nothing
   changed. Nothing in either message names who blocked whom.
6. Client `net/`: `blockListStorage.ts` (+ tests: valid, wrong version,
   garbage, over the max), `blockListSender.sendBlockList`, receive
   `hiddenPlayers` into `hiddenPlayersStore`, send the stored list after the
   join succeeds and after a reconnect. `remotePlayers.ts` writes `userKey`
   into `remotePlayersStore` and refreshes the saved name for known keys.
7. `blockListStore` actions `setMode(key, name, mode)` and `remove(key)`
   write through storage and call `sendBlockList` (through `net/`, never from
   a component).

**Verify**

- SDK script with three clients covers every case above, including a rejoin
  with a new session id.
- Logs show session ids only. No keys, no names, no text.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 3.6 — People panel, Safety tab and client-side hiding

**Boundary:** `apps/client/src/ui/`, `apps/client/src/game/remote/`,
`apps/client/src/stores/`

**Tasks**

1. `Toast` primitive and `toastStore` (+ tests for the store: auto-dismiss
   timing with fake timers, stacking, max 3 at a time).
2. `PeoplePanel`: top-right `Users` icon button (`aria-label`, tooltip),
   popover on desktop and a bottom sheet under 640 px. Rows from
   `remotePlayersStore`, excluding ids that are in `hiddenPlayers` but not in
   my own block list. Each row has a menu (Radix Popover or Dropdown) with
   Mute / Unmute and Block / Unblock, keyboard reachable, 44 px targets. The
   mode shows as text ("Muted", "Blocked"). Empty state: "No one else is here
   yet." Names render as text only. A toast confirms each change.
3. `SafetyTab` in Settings: the saved entries with the last seen name, mode and
   an Unblock / Unmute button, empty state text. Works when the person is not in
   the hall.
4. Hide hidden players: `RemotePlayers` (skip instance), `RemoteNameTags` and
   `SpeechBubbles` (skip). Check that the instance `count` and the nearest-N
   selection ignore them, so a hidden player does not use up a tag slot.
5. Muted players stay visible. Their chat never arrives (server). No client
   code filters the log.
6. Re-send the list on every change (already via the store) and on reconnect.

**Verify**

- Two tabs, A and B. A opens People, mutes B: B types, A sees nothing in the
  log and no bubble, B sees A's messages. B's avatar is still visible to A.
- A blocks B (confirm step shown): B's avatar, tag and bubble vanish in A's
  tab, A's vanish in B's tab, and neither receives the other's chat. B's People
  panel has no row for A. Walk both avatars to the same place: nothing is drawn.
- Reload A: the saved list is sent after join and the blocks still apply
  without opening any panel. Rejoin B (close and open the tab): still blocked.
- Settings → Safety shows B with Unblock. Unblock: avatars and chat return.
- Third tab C sees everything from both A and B throughout.
- A tab with `church.blockList` set to garbage in DevTools still joins and
  shows an empty Safety tab.
- Keyboard: the People button, row menus, Block confirm and Safety buttons are
  reachable with Tab and Enter, and Esc closes the panel.
- 375 px: the sheet fits, no horizontal scroll.
- Draw calls and tag count unchanged with a hidden player.
- No new console errors.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** `blockList` is zod-validated and rate limited. Keys are
  checked by regex.
- **#4 Shared definitions:** message names, schemas, limits, storage key in
  `shared`.
- **#5 Networking boundary:** only `net/` sends the list. Components call store
  actions, and the store calls `net/`.
- **#6 Server authority:** the server decides who receives a message. The
  client only chooses what to render.
- **#9 Secrets:** `userKey` derives from the secret on the server. The secret
  and `guestId` never reach a client.

Code standards to watch: selectors, no allocation in `useFrame`, `pointer-events`
pattern, named exports, files next to tests.

## 8. Definition of done

- [ ] Units 3.5 and 3.6 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] Known limitation recorded in the tracker: hidden players are still
      synced and hidden on the client
- [ ] `context/architecture.md` updated: `Player.userKey`, `blockList` and
      `hiddenPlayers` messages, the localStorage key, the chat recipient rule
- [ ] `context/ui-context.md` updated: People panel, Safety tab, Toast
- [ ] `context/progress-tracker.md` updated with decisions and gaps
