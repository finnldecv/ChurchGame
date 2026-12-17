# Feature Spec 25 — Candle Stand (Phase 4, part 4 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.7 Candle service, store, expiry and restart survival, 4.8 `lightCandle` message, room mirror and client `net/`, 4.9 Candle visuals and the light-a-candle modal |
| **Estimate** | ≈ 3.5 days |
| **Status** | Not started |
| **Depends on** | Spec 22 — Interaction system (the slots), Spec 24 — Database tables and seed data (the `Candle` table) |
| **Blocks** | Spec 28 — Ambient audio and Phase 4 verification (candle crackle, the phase "done when") |

Phase 4 is split into seven specs:

1. Spec 22 — Interaction system: units 4.1–4.2
2. Spec 23 — Sit: units 4.3–4.4
3. Spec 24 — Database tables and seed data: units 4.5–4.6
4. **Spec 25 — Candle stand** (this spec): units 4.7–4.9
5. Spec 26 — Prayer wall: units 4.10–4.12
6. Spec 27 — Daily verse: units 4.13–4.14
7. Spec 28 — Ambient audio and Phase 4 verification: units 4.15–4.17

## 1. Goal

A player lights a candle in a free slot on the candle stand in the chapel, with an optional
intention that is **private by default**. Everyone in every hall sees the flame and its glow
for 24 hours. The candle is still there after a server restart and disappears when it expires.

**Done when:** A lights a candle in the chapel and B, in the same hall and in another hall, sees
it. After the server is restarted, both still see it. A candle whose 24 hours are over goes out
for everyone. A private intention never appears in any message a second client receives (checked
in a test and by looking at the traffic), and a public one is shown only to players who have not
muted or blocked its owner. A slot cannot hold two candles.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Light a candle ("in a free slot on the candle stand, with an
  optional intention (private by default). It expires after 24h."), Goals 4 and 5, Success
  Criteria 4
- `context/architecture.md` — Networking Model (state `candles`, message `lightCandle`,
  candles loaded from Postgres when a room is created), Storage Model (`Candle` with
  `expiresAt`), Invariants 1, 2, 4, 5, 6, 7 and 9
- `context/code-standards.md` — Colyseus (**`this.clock` for candle expiry**, persist through
  services), Data and Storage (UTC, `expiresAt`), React & R3F (`<Instances>`, respect the preset,
  no allocation in `useFrame`), Testing ("candle expiry logic")
- `context/ui-context.md` — Colors (`--accent-candle`), Layout ("candle intention" modal up to
  ~420 px), Component Library
- `context/ai-workflow-rules.md` — networked order, one new message type per step
- `docs/project-plan.md` §2.3 (MVP: "Light a candle"), §4.3 (`Candle` schema draft), §4.4, §5
  Phase 4 and Phase 5 ("candle glow" particles are Phase 5), §8 (privacy: "Candle intentions are
  private by default")
- Spec 18 for the store interface, the app-wide service and the slot-claim pattern, Spec 17 for
  `userKey` and muting, Spec 22 for `candleSlot` interactables

## 3. Scope

### In scope

- `shared`: constants, the `lightCandle` and `candleResult` messages, slot helpers
- A `CandleStore` (Prisma and in-memory) and an app-wide `candleService`: lighting, limits,
  expiry, loading active candles at startup
- Mirroring the service into every room's `state.candles`, so all halls show the same candles
- The candle stand slots as interactables, free slots offering "Light a candle"
- Flame and glow visuals (grey-box), the intention modal, reading a public intention

### Out of scope

- Candle styles, colors, unlockables (post-MVP progression, Phase 6)
- Extinguishing, moving or relighting a candle early. The owner cannot remove a candle in Phase 4
- The owner reading their own private intention back, or a "my candles" list
- Notifications when a candle is about to expire
- Particles, dust, light beams (Phase 5), real point lights on weak presets
- Several candle stands (the data supports it, the layout has one)
- Deleting expired rows (housekeeping, noted in the tracker)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Scope of candles | **World-wide, not per hall.** One app-wide registry; every room mirrors it. A slot lit in Hall 1 is lit in Hall 2. **Open question** in the tracker. | "Others see it" and "the world feels alive" (plan §10). Per-hall candles would show a different church in each hall. |
| One process | The registry is in memory, with the database as the record. This assumes **one server process** (plan §5: Redis and several processes are post-launch). The tracker records that several processes need a database rule for "one active candle per slot" and a shared signal. | Honest limit, cheap now |
| Constants | In `shared/src/candles.ts`: `CANDLE_LIFETIME_HOURS` = 24, `CANDLE_INTENTION_MAX_LENGTH` = 140, `CANDLES_PER_GUEST_MAX` = 3 (**open question**: the plan sets no limit), `CANDLE_RATE_LIMIT_PER_SECOND` 0.2, `CANDLE_RATE_LIMIT_BURST` 2, `CANDLE_EXPIRY_CHECK_SECONDS` = 30. | Initial values, named, tunable |
| Messages | Client → server `MESSAGE.lightCandle` `{ slotId, intention?, isPublic? }`. Server → client `MESSAGE.candleResult` `{ ok, reason? }` with `reason` in `slot_taken`, `limit_reached`, `too_far`, `unknown_slot`, `rate_limited`, `unavailable`. | One new client → server type. A fixed vocabulary. |
| Payload rules | `slotId` a known id (checked by the service, the schema only bounds its length). `intention` optional string, trimmed, whitespace collapsed, at most 4 × `CANDLE_INTENTION_MAX_LENGTH` accepted by the schema and cut by length after filtering (as chat does). `isPublic` optional boolean, default `false`. A public flag with no intention is treated as private. | Private by default, simple rules |
| Moderation | The intention goes through `filterText` (masks, never refuses) **before it is stored or sent**, for private and public alike. The stored and sent text is the masked one. | Invariant 2. A masked word does not block lighting a candle. |
| Candle state | `Candle` schema: `id`, `slotId`, `ownerName`, `ownerKey` (the owner's `userKey`), `intention` (**the public intention only, otherwise `""`**), `expiresAt` (ms). **Differs from the plan draft**, which has `litAt` (the client does not need it) and no `intention`/`ownerKey`. Record it. | The private text never enters room state (invariant 7). `ownerKey` lets a client hide a muted or blocked owner's text. |
| Private text | A private intention is stored in the database (as the plan's `Candle.intention` says) and is **never** put in room state or in any message. A room test checks every message and the whole state. | Invariant 7 |
| Muted and blocked owners | The client hides a public intention whose `ownerKey` is in its mute or block list (the candle still burns). | Same rule as chat |
| Store | `CandleStore` interface: `insert`, `loadActive(now)`. Prisma and in-memory implementations, as with `ReportStore`. The room tests use the in-memory one. | Fast tests, one Prisma integration test |
| Service | `services/candleService.ts`, app-wide (`services/candles.ts` holds the instance): `ready` (loads active candles once, retried at most every 30 s after a failure), `light(...)`, `active()`, `pruneExpired(now)`, `subscribe(listener)`. All time through an injected `now`. | Persist through services |
| Claiming a slot | `light` checks "slot free and under the per-guest limit", **claims the slot in memory synchronously**, then writes to the database, and releases the claim if the write fails. | Two simultaneous requests cannot both take a slot (as with report limits) |
| Order | Write the database first, publish to rooms after success. | A failed write leaves no phantom candle |
| Expiry | `expiresAt` = lit time + 24 h, server clock, UTC. A room runs `this.clock.setInterval(…, CANDLE_EXPIRY_CHECK_SECONDS)` that calls `pruneExpired(now)` and **reconciles** its `state.candles` with `candleService.active()` (adds missing, removes gone). Rows are never deleted by the feature. | `this.clock`, no bare `setInterval`. Reconciling is robust against a missed event. |
| Immediate publish | The service notifies subscribed rooms right after a successful light, so others see it at once, not at the next tick. A room unsubscribes in `onDispose`. | Responsiveness |
| Startup | A room's `onCreate` awaits `candleService.ready` (with a timeout of 3 s) so that a restart shows the saved candles to the first players. If the database is down the room still opens with no candles, and the service keeps retrying. | Restart survival without blocking the game |
| Without a database | `lightCandle` replies `candleResult { ok: false, reason: "unavailable" }`. Nothing else is affected. | As Spec 18 |
| Range | The player's last accepted position must be within the slot's `reach + INTERACT_SERVER_SLACK` of the slot (Spec 22). | Cannot light from across the room |
| Limits | Rate: the per-client limiter above. Per guest: at most `CANDLES_PER_GUEST_MAX` active candles at once, counted over the **whole registry by `ownerGuestId`**, so a second tab or a rejoin cannot dodge it. | Stops hogging the stand |
| Slot interactables | Each slot is a `candleSlot` interactable (Spec 22). The registered action is `{ isAvailable, verb, run }`: a **free** slot offers "Light a candle" and opens the modal. A taken slot with a visible public intention offers "Read the intention" and opens a small card (owner name, the text, as text only). A taken slot with nothing to read offers nothing. | Prompts only where they do something |
| Which free slot | The nearest free slot (Spec 22 selection, taken slots are filtered out by `isAvailable`). The modal names the slot by its number on the stand. | Simple and predictable |
| Modal | `CandleModal` (the shared `Modal`, `rounded-3xl`, max-w ~420 px, full-screen sheet under 640 px): heading "Light a candle", an optional multi-line field for the intention (16 px, a counter from 100 characters, 140 maximum), a checkbox "Let other players read it" **unchecked by default**, and one line: "Private: other players can't see it." Buttons: Cancel, "Light the candle" ("Lighting…"). Success closes it. Each failure reason has one fixed friendly line. A 10 s timeout shows "unavailable". | Plan: optional, private by default. No claim beyond what the code does. |
| Visuals | `game/interactables/Candles.tsx` reads a `candleStore` (slotId → candle) filled by `net/`. Instanced candle bodies, instanced flames (an emissive box or cone), instanced additive glow quads that face the camera. **Preset rules:** *Super light*: bodies and flames only, no glow, no flicker. *Balanced*: plus glow and a small flicker (one scale/offset update per candle in one `useFrame`, written into the instance matrices, no allocation). *Beautiful*: plus bloom (already on that preset) and **at most one** point light above the stand, its strength following the candle count. No per-candle lights. | Budget and code standards |
| Draw calls | At most +3 on every preset (bodies, flames, glow), +0 lights on weak presets. Measure with the stand full (12 candles). | Plan §6 |
| Client state | `stores/candleStore.ts` is written only from `net/` events (add, remove), never from `useFrame`. | Boundaries and the performance rule |
| Reconnect | The mirror lives on the same room object, so callbacks survive the SDK's own reconnect. After `resumeChurch` (a new room object) `net/` starts the mirror again, as it does for players. | Spec 14 |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ candles.ts                    # constants, reasons, lightCandleSchema (+ tests)
├─ messages.ts                   # + lightCandle, candleResult
└─ index.ts                      # exports
apps/server/src/
├─ rooms/schema/Candle.ts        # id, slotId, ownerName, ownerKey, intention, expiresAt
├─ rooms/schema/ChurchState.ts   # + candles
├─ services/candleStore.ts       # interface, Prisma store, in-memory store
├─ services/candleStore.prisma.test.ts   # runs only with DATABASE_URL
├─ services/candleService.ts     # light, limits, active, prune, subscribe (+ tests)
├─ services/candles.ts           # the app-wide instance
└─ rooms/ChurchRoom.ts           # lightCandle handler, subscribe/unsubscribe, expiry tick, onCreate load
apps/server/src/rooms/ChurchRoom.candles.test.ts
apps/client/src/
├─ net/
│  ├─ candleSender.ts            # sendLightCandle
│  ├─ candles.ts                 # mirror state.candles into the store; candleResult receiver
│  └─ connection.ts              # start/stop the mirror
├─ stores/candleStore.ts         # candles by slot, last result, modal state (+ tests)
├─ game/interactables/Candles.tsx
└─ ui/
   ├─ hud/interactionActions.ts  # register the candleSlot action
   ├─ modals/CandleModal.tsx
   ├─ modals/CandleReadCard.tsx
   └─ modals/candleText.ts       # fixed failure lines (+ tests)
```

## 6. Implementation units

---

### Unit 4.7 — Candle service, store, expiry and restart survival

**Boundary:** `packages/shared/` (constants and schema only), `apps/server/src/services/`

No message and no gameplay yet. This is the logic that must be right, built and tested first.

**Tasks**

1. Shared: `candles.ts` with the constants and the `lightCandle` payload schema (+ tests: valid
   payloads, private by default, trimming, oversize and extra fields refused, a public flag with
   no text).
2. `candleStore.ts`: the interface, the in-memory store and the Prisma store. The Prisma store
   writes the filtered intention, `isPublic`, the owner id and name, `litAt` and `expiresAt` (UTC).
   `candleStore.prisma.test.ts`: insert, `loadActive` returns only unexpired rows, an expired row
   stays in the table but is not returned.
3. `candleService.ts` (+ tests with the in-memory store and an injected clock): light a free slot,
   a taken slot is refused, the per-guest limit across several sessions of one guest, the slot
   claim (two simultaneous calls: one wins), a store failure releases the claim and returns
   `unavailable`, `pruneExpired` removes exactly the candles whose time is up (the boundary
   instant included, 23 h 59 min 59 s still lit), `active()` is stable, `subscribe` and
   unsubscribe, `ready` loads saved candles and retries after a failure, a **restart** (a second
   service on the same store) shows the same active candles, and the filter is applied before the
   store sees the text.
4. `candles.ts` builds the instance with the real filter and the real or absent store, as
   `reports.ts` does. Logs hold counts, slot ids and reasons, never intention text.

**Verify**

- Service tests, plus the Prisma test against a real database.
- Light a candle through a throwaway script, stop and restart the process, load again: the
  candle is returned. Check the `Candle` row (columns, UTC times, the filtered text).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.8 — `lightCandle` message, room mirror and client `net/`

**Boundary:** `packages/shared/`, `apps/server/src/rooms/`, `apps/client/src/{net,stores}/`

One new client → server message (`lightCandle`) and one server → client (`candleResult`).

**Tasks**

1. Shared: the two messages and their schemas (+ tests).
2. `Candle` schema and `ChurchState.candles`. `ChurchRoom`: `onCreate` awaits `ready` and loads
   `state.candles`, subscribes to the service, runs the expiry tick with `this.clock`,
   unsubscribes and clears the interval in `onDispose`. `handleLightCandle`, thin: zod → rate
   limit → player exists → slot range check → service → reply `candleResult` to the sender. The
   state is updated by the subscription, so every room (including this one) gets it the same way.
3. Room tests: lighting puts a candle in `state.candles` for a second client, the owner's name and
   `ownerKey` are right, a private intention is in **no** state field and in **no** message any
   client receives (scan them all), a public one is in the state, a flagged word in an intention
   arrives masked, a taken slot gets `slot_taken`, the fourth active candle of one guest gets
   `limit_reached` (also from a second session of the same guest), a far player gets `too_far`, an
   unknown slot `unknown_slot`, a flood is `rate_limited` or dropped, no database gives
   `unavailable`, a candle lit in a room in another hall appears in this room's state, expiry (by
   the injected clock and a short tick) removes it from every room, a room created after a restart
   (a new service on the same store) starts with the saved candles, `onDispose` leaves no timer
   and no subscription.
4. Client `net/`: `sendLightCandle`, `candles.ts` mirroring `state.candles` into `candleStore`
   (add and remove events, not polling), the `candleResult` receiver (zod, then the store).
   Start and stop it with the connection, restart it after `resumeChurch`.

**Verify**

- Two SDK clients in two halls (use the dev capacity override): a candle lit in one shows in the
  other's state, a private intention is nowhere in the second client's state or messages
  (dump them), expiry removes it in both.
- Stop and restart the server: a new client sees the candle in its first state.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.9 — Candle visuals and the light-a-candle modal

**Boundary:** `apps/client/src/{game/interactables,ui}/`

**Tasks**

1. `Candles.tsx`: the three instanced meshes as in §4, driven by `candleStore`, per-preset rules,
   disposed on unmount, no allocation per frame. A candle stays at its slot's position from
   `shared`.
2. Register the `candleSlot` action with `{ isAvailable, verb, run }`: free slots open the
   modal, taken slots with a visible public intention open the read card. The interaction hook
   re-evaluates when the candle store changes.
3. `CandleModal` and `CandleReadCard`, with `candleText.ts` for the fixed failure lines (+ tests).
   Names and intentions are rendered as text only. Focus goes to the intention field and returns
   to the Interact button (or the page) on close. `Esc` cancels.
4. A muted or blocked owner's public intention is not shown in the read card (and such a slot
   offers no "Read" prompt).
5. At 375 px the modal is a full-screen sheet, the field is 16 px and the buttons are 44 px.

**Verify**

- Two tabs in the chapel. A walks to the stand: "Light a candle" shows at a free slot. A writes
  an intention, leaves it private and lights: the candle burns in both tabs with a flame and a
  glow. B walks up: the slot offers nothing to read. A lights a second one with the box ticked:
  B reads it in the card, as text (try `<b>x</b>`: it shows literally).
- A tries a fourth candle: the friendly "limit" line. A tries a taken slot (script): "taken".
- B mutes A: the public intention is hidden from B.
- Restart the server while both stay: after they reconnect or rejoin, the candles are there.
- Move the clock or use a short lifetime in dev: a candle goes out in both tabs.
- Draw calls and frame rate on *Super light*, *Balanced* and *Beautiful* with all 12 slots lit:
  at most +3 calls, no visible drop on *Super light*. Record the numbers.
- Keyboard only: Tab to the Interact button, Enter, type, Tab to the checkbox, Enter on the
  button; `Esc` cancels. Typing `E` in the field does nothing else.
- No new console errors.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** `lightCandle` is zod-validated and rate limited before any logic.
- **#2 Moderation before storage:** the intention is filtered before it is stored or sent.
- **#3 No HTML from user text:** names and intentions render as text.
- **#4 Shared definitions:** constants, reasons, slot ids and message names in `shared`.
- **#5 Networking boundary:** only `net/` sends and mirrors. `game/` and `ui/` read stores.
- **#6 Server authority:** the server picks time, owner, name and checks the slot and range.
- **#7 Private intentions:** never in state, never in a message. Tested by scanning everything a
  second client receives.
- **#8 Budget:** at most +3 draw calls, no per-candle lights.
- **#9 Secrets:** nothing new in the client bundle.

Code standards to watch: `this.clock` for expiry and cleanup on dispose, UTC and `expiresAt`, no
text in logs, no allocation in `useFrame`, `<Instances>`-style instancing, named exports.

## 8. Definition of done

- [ ] Units 4.7, 4.8 and 4.9 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass, and the Prisma test runs in CI
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset with 12 candles
- [ ] `context/architecture.md` updated: `lightCandle` and `candleResult`, the `Candle` schema and
      its difference from the plan draft, the world-wide registry and the one-process assumption,
      expiry by `this.clock`, the privacy rule
- [ ] `context/ui-context.md` updated: candle modal and read card
- [ ] `context/progress-tracker.md` updated with decisions, the measured draw calls and the open
      questions (candle limit per guest, world-wide versus per hall, can the owner read a private
      intention back, what happens when all slots are full for a long time)
