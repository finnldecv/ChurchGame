# Feature Spec 53 — Friends, Join Friend's Hall and Phase Verification (Phase 6, part 5 of 5)

| | |
|---|---|
| **Phase** | 6 — Accounts & persistence (`docs/project-plan.md` §5) |
| **Units** | 6.10 Friend requests and list, 6.11 Friend's hall, 6.12 Phase 6 verification |
| **Estimate** | ≈ 2.5 days |
| **Status** | Not started |
| **Depends on** | Specs 49–52; Spec 17 (mute and block), Spec 14 (halls) |
| **Blocks** | Phase 7 |

Phase 6 split: see Spec 49. This spec holds the **phase "done when"**.

## 1. Goal

Signed-in players can become friends and go to the hall a friend is in.

**Phase 6 done when:** a player can sign up from guest, log in on another device and see the same
avatar, candles and badges (`docs/project-plan.md` §5).

## 2. References

- `context/architecture.md` — Networking Model, Mute and block ("never reveals who blocked whom"),
  Invariants
- `context/code-standards.md` — API Routes, Colyseus
- `context/ui-context.md` — People panel, top-right buttons, `Modal`, toasts
- `context/project-overview.md` — "Friends list and 'join friend's hall'"
- `docs/project-plan.md` §5 Phase 6, §8

## 3. Scope

### In scope

- Request from the People panel, accept, decline, remove (user decision, 2026-12-25)
- Friends list with the hall of friends who are present, and "Join"
- Phase 6 verification

### Out of scope

- Private messages (plan §8), friend codes, search by name, adding someone who is not in your hall
- Invite links, notifications outside the game

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Who | Both sides must be signed-in accounts | A guest identity can vanish with the browser |
| `Friendship` | `id`, `userLowId`, `userHighId` (ordered pair, unique), `requestedById`, `status` (`pending` \| `accepted`), `createdAt`. Foreign keys cascade. | One row per pair, whichever side asks |
| Request | New message `friendRequest` `{ targetId: session id }` → zod → limiter (3 per 10 min) → server resolves both ids from `client.auth` → `friendService`. Reply `friendRequestResult { ok, reason? }`: `not_member`, `target_not_member`, `not_found`, `self`, `already`, `limit`, `rate_limited`, `unavailable`. | Same pattern as `report`; the client never sends an account id |
| Blocking | If either side blocks the other, answer `ok` and store nothing | Never reveal a block |
| Crossed requests | A request to someone who already asked you accepts theirs | One row per pair |
| Limits | 100 friends; 20 pending sent | Bounded lists |
| Declined | Delete the row | No record of refusals |
| REST | `GET /api/friends`, `POST /api/friends/:id/accept`, `DELETE /api/friends/:id` (decline, cancel, remove). Account only, own rows only, others get `NOT_FOUND`. Items: `{ id (friendship), name, userKey, status, incoming, hall? }`. No user ids, emails or room ids. | Least data |
| Presence | App-wide in-memory `presenceService`: user id → room id, hall, blocked keys; updated on join, leave, reconnect and `blockList`. **One server process**, like the candle registry. | No new infrastructure |
| Visibility | `hall` appears only for an accepted friend who is present, and only if neither blocks the other | Privacy |
| Join a friend | `POST /api/friends/:id/hall` returns `{ roomId, hall }` under the same rules, else `NOT_FOUND`. The client joins that room by id **first** and leaves the old one only on success. Full or gone → "That hall is full." / "Your friend has left." and you stay where you are. | Never leaves you outside |
| Refresh | Fetched when the panel opens and on "Refresh", no timer | Same as the prayer wall |
| Screen | "Friends" icon button (Lucide `UserPlus`) in the top-right group, popover (bottom sheet under 640 px): incoming requests (Accept / Decline), friends ("Hall N" + Join, or "Not here"), Remove with inline confirm. People panel rows get "Add friend" for signed-in players. A guest sees "Sign in to add friends." An incoming request shows as a count on the button. | `ui-context.md` already reserves the top-right for friends |

## 5. Files created or changed by this spec

```
packages/shared/src/friends.ts (+ test), messages.ts
apps/server/
├─ prisma/schema.prisma, migrations/<ts>_add_friendship/
└─ src/services/{friendService,friendStore,presenceService}.ts (+ tests),
   api/friends.ts, rooms/ChurchRoom.ts, rooms/ChurchRoom.friends.test.ts
apps/client/src/{net/friendsApi.ts, net/connection.ts, stores/friendStore.ts}
apps/client/src/ui/{friends/FriendsPanel.tsx, people panel}
```

## 6. Implementation units

---

### Unit 6.10 — Friend requests and list

**Boundary:** shared → server → `net/` → UI

**Tasks:** schemas and message; migration and verify; service with every reason tested; room test;
REST routes and ownership tests; panel without halls.

**Verify:** two accounts in two browsers request, accept and remove; a guest is refused by a script
as well as by the UI; a blocked request creates no row and looks the same to the sender.

---

### Unit 6.11 — Friend's hall

**Boundary:** shared → server → `net/` → UI

**Tasks:** presence service and hooks; `hall` in the list; hall route; switch in `connection.ts`.

**Verify**

- With `MAX_PLAYERS_PER_ROOM_OVERRIDE=2`, friends in different halls: Join moves you; a full hall
  keeps you where you are with the message.
- After a block, neither sees the other's hall and the route answers `NOT_FOUND`.
- The avatar in the old hall disappears; no presence entry remains after everyone leaves.

---

### Unit 6.12 — Phase 6 verification and cleanup

**Boundary:** whole repo. No new code unless something fails.

**Tasks**

1. The "done when" on two devices or two browser profiles: guest → candle → sign up → sign in
   elsewhere: same look, candle, badges, streak.
2. Guest-only play with no Clerk keys, and with no database.
3. Migrate a copy of a Phase 4 database forward; then a fresh one.
4. Security: each new route and message without a token, with another player's ids, and flooded.
   No secret or email in the bundle, state, messages or logs.
5. Keyboard and 375 px for the new screens.
6. Initial download and load time compared with Spec 37's numbers.
7. Clean `npm ci` and all CI steps. Update the docs.

**Verify:** all of the above passes or is recorded as a gap with a reason.

## 7. Invariants that apply

All nine in `architecture.md`, especially **#1** (new message and routes validated and limited),
**#3** (friend names as text), **#5** (only `net/`, plus Clerk's exception), **#6** (server decides
friendship and hall access) and **#9**.

## 8. Definition of done (phase)

- [ ] Units 6.10–6.12 complete; Specs 49–52 definitions of done ticked
- [ ] Phase 6 "done when" satisfied
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check` pass
- [ ] `context/architecture.md`, `ui-context.md`, `project-overview.md`, `progress-tracker.md`
      updated
- [ ] Proposals for the plan (not edited): tick the Phase 6 items that are done; leave
      "Unlockable outfits and candle styles" open until art ships

## 9. Open questions (defaults used)

- May a player hide which hall they are in from friends? Default: no setting; remove or block.
- Does blocking a friend also remove the friendship? Default: no, it only hides presence.
- Limits of 100 friends and 20 pending requests: assistant's values, change if wanted.
