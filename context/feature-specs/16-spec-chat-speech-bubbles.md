# Feature Spec 16 — Chat & Speech Bubbles (Phase 3, part 2 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.2 Chat message, server handler and client `net/` + store, 3.3 Chat panel, 3.4 Speech bubbles above avatars |
| **Estimate** | ≈ 4 days |
| **Status** | Implemented |
| **Depends on** | Spec 15 — Moderation v1 |
| **Blocks** | Spec 17 — Mute & block |

Phase 3 is split into seven specs:

1. Spec 15 — Moderation v1: unit 3.1
2. **Spec 16 — Chat & speech bubbles** (this spec): units 3.2–3.4
3. Spec 17 — Mute & block: units 3.5–3.6
4. Spec 18 — Report a player (and the first Prisma setup): units 3.7–3.8
5. Spec 19 — Emote wheel: units 3.9–3.10
6. Spec 20 — Avatar creator: units 3.11–3.12
7. Spec 21 — Avatar persistence & phase verification: units 3.13–3.14

## 1. Goal

Let the players in a hall talk. Messages go to everyone in the room through
the server, which cleans, rate limits and filters them first. Each message
appears in a chat panel and as a speech bubble above the sender.

**Done when:** with two tabs open, a message typed in tab A appears in the chat
log of both tabs and as a bubble above A's avatar in both. A listed word
arrives masked. Sending too fast shows a friendly "slow down" line and sends
nothing. Typing in the chat box never moves the avatar.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Networking Model ("chat … validated by the
  server, then applied or broadcast"), Invariants 1, 2, 3, 5 and 6
- `context/code-standards.md` — Colyseus (validate → rate limit → service →
  broadcast, handlers stay thin), React (no `set` in `useFrame`, selectors,
  one store per concern), Styling (HUD `pointer-events`, 44 px targets, 375 px)
- `context/ui-context.md` — Layout Patterns (bottom-left chat panel, collapses
  to a chat button on mobile; in-world UI uses drei `<Html>` and the same
  tokens), name tag spec (bubbles sit above it)
- `context/project-overview.md` — "Room-wide text chat plus speech bubbles"
- `context/ai-workflow-rules.md` — networked order: shared → server + test →
  client `net/` → UI / 3D, and the split rules
- `docs/project-plan.md` §5 Phase 3, §6 (network budget)

## 3. Scope

### In scope

- Shared `chat` message (client → server) and `chatMessage` / `chatRejected`
  (server → client)
- Server handler using the Spec 15 guard and filter; delivery through one
  function with a recipient list (the seam Spec 17 uses)
- Client `net/` sender and receiver, `chatStore`
- Chat panel (log + input + collapse), keyboard focus handling
- Speech bubbles above local and remote avatars, with distance limits

### Out of scope

- Muting and blocking (Spec 17). Delivery is to everyone for now.
- A chat history for late joiners (a new player sees only new messages)
- Private messages, channels, "nearby only" chat. Chat is **room-wide**.
- Join and leave notices in the log (not defined by the plan)
- Markdown, links, images, mentions, commands
- Emoji picker (players may type or paste emoji; they are plain text)
- Mobile joystick and touch layout (Phase 5). The panel only has to work at
  375 px.
- Moderator tools (Phase 7)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Messages | `MESSAGE.chat` (client → server) `{ text }`. `MESSAGE.chatMessage` (server → client) `{ id, senderId, name, text, at }`. `MESSAGE.chatRejected` (server → sender only) `{ reason, retryAfterMs? }`. zod schemas for all three in `shared/messages.ts`. | One new client → server type, as the split rules allow. The reasons are the Spec 15 vocabulary. |
| Server flow | `chat` handler: zod → player exists → `checkChat` (rate limit, slow mode, length, duplicate) → `filterText` → `deliverChat`. A rejected message gets `chatRejected` for the sender. Messages over the rate limit are still answered (one `rate_limited` reply per second at most) because a normal user needs to know why nothing happened. | Unlike `move`, chat is human-paced, so replying cannot amplify a flood much. Cap the reply rate anyway. |
| Name in the message | The server writes the **current** `Player.name` into the broadcast. The client never supplies it. | Server authority. No spoofing. |
| Message id | A per-room counter as a string. | Stable React keys and dedupe, and the report excerpt in Spec 18 |
| Timestamps | `at` is server `Date.now()`. The client shows no clock time in this phase. | Avoids time zone and clock-skew decisions |
| Delivery | `services/chatDelivery.ts`: `deliverChat(room, sender, payload)` computes the recipient clients and `client.send`s to each. Today every client in the room is a recipient, including the sender, so the sender sees the **filtered** text the others see. | The seam for Spec 17. A plain `broadcast` could not skip recipients. 50 sends per message is cheap at the rate limit. |
| The sender sees what others see | The sender's own message arrives through the same path. The client does not add it to the log optimistically. | One code path, and the sender always sees the masked version |
| Client store | `stores/chatStore.ts`: `messages` (newest last, capped at 100), `notices` (rejections), `panelOpen`, `unread`. `net/` calls `addMessage` / `addNotice`. `ui/` and `game/` read with selectors. | One store per concern |
| Text rendering | Plain text nodes in React and `<Html>` text in 3D. No HTML, no `dangerouslySetInnerHTML` (invariant 3). Long unbroken strings wrap with `overflow-wrap: anywhere`. | Invariant 3 |
| Keyboard focus | While a text field has focus, game keys (WASD, arrows, Shift, E, emote keys) must not reach the player controller. Implement it where the controller reads keys (one `isTypingTarget(event.target)` helper). `Enter` focuses the chat input when nothing else is focused. `Esc` blurs it. Sending keeps focus in the box. | Without this, typing "wasd" walks the avatar. Spec 11's join modal already has a field, so check it too. |
| Bubble content | The latest message of a sender, cut to `BUBBLE_MAX_CHARS` = 80 with an ellipsis. A new message replaces the old bubble. | The full text is in the log |
| Bubble lifetime | `BUBBLE_DURATION_MS` = 6000, then fades over 250 ms. A removed player's bubble goes with them. | Initial values in `settings/chatSettings.ts` |
| Bubble culling | Same rule as name tags: only for the nearest `NAME_TAG_MAX_COUNT` players within `NAME_TAG_MAX_DISTANCE`, plus always the local player. Re-select every 250 ms. | Keeps the DOM small (Spec 13 reasoning) |
| Bubble placement | drei `<Html center>` above the name tag (extra offset), `pointer-events: none`, `zIndexRange` [5, 0], so it stays under the HUD and modals. | Same pattern as `NameTag` |
| Panel placement | Bottom-left, translucent `--bg-hud`, `rounded-2xl`. Collapsible. At widths under 640 px it starts collapsed as a chat button and opens as a bottom sheet. | `ui-context.md` layout |
| Accessibility | The log is `role="log"` with `aria-live="polite"`. The input has a visible label for screen readers. Rejection lines are text, not color only. | `ui-context.md` status-pill precedent |
| Unread | When the panel is collapsed, new messages raise an unread count on the button (cap `9+`). | Without it a collapsed panel hides a conversation |
| Spam on the client | The input disables nothing while a rejection is active; it only shows the notice. The server decides. | The client never decides moderation |
| Own bubble while typing | None. No typing indicator. | Not defined by the plan |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ messages.ts                  # + chat, chatMessage, chatRejected and their schemas
├─ constants.ts                 # + CHAT_REJECTION_REPLY_INTERVAL_MS (if not in Spec 15)
└─ messages.test.ts
apps/server/src/
├─ rooms/ChurchRoom.ts          # + chat handler (thin)
├─ services/chatDelivery.ts     # recipient list + send
├─ services/chatDelivery.test.ts
└─ rooms/ChurchRoom.chat.test.ts
apps/client/src/
├─ net/
│  ├─ connection.ts             # receive chatMessage / chatRejected
│  ├─ chatSender.ts             # sendChat(text) (the only code that sends chat)
│  └─ chatSender.test.ts
├─ stores/chatStore.ts          # + tests
├─ settings/chatSettings.ts     # BUBBLE_DURATION_MS, BUBBLE_MAX_CHARS, panel limits
├─ ui/
│  ├─ chat/ChatPanel.tsx        # container, collapse, unread
│  ├─ chat/ChatLog.tsx
│  ├─ chat/ChatInput.tsx
│  ├─ chat/chatText.ts          # pure: truncate for bubble, count helper (+ tests)
│  └─ hud/BottomLeft.tsx        # places the panel
├─ game/
│  ├─ player/Player.tsx         # key gate: ignore keys while typing
│  ├─ remote/SpeechBubble.tsx
│  └─ remote/SpeechBubbles.tsx  # selection + local player's bubble
└─ settings/isTypingTarget.ts   # pure: is this event target a text field? (+ tests)
```

## 6. Implementation units

---

### Unit 3.2 — Chat message, server handler and client `net/`

**Boundary:** `packages/shared/`, `apps/server/src/{rooms,services}/`,
`apps/client/src/{net,stores}/`

Follow the networked order: shared → server + tests → client `net/` → store.
No UI in this unit; verify with two SDK clients.

**Tasks**

1. Shared: the three message names and zod schemas (`text` is a string up to
   `CHAT_MAX_LENGTH * 4` at the schema level, so oversize payloads fail early
   and the guard returns `too_long`). Tests: valid, missing text, non-string.
2. Server `chat` handler as described, thin. Reply limiter for rejections at
   most once per second per client. Per-client state (`forget`) cleared in
   `onLeave`.
3. `chatDelivery.ts` (+ tests): given a room's clients and a sender it returns
   all clients; sends one payload to each. The signature takes a recipient
   filter so Spec 17 adds a predicate, not a rewrite.
4. Room tests (fake word list): a message reaches every client (sender
   included) with the server's name, a masked word arrives masked, too long /
   empty / duplicate / rate limit / slow mode (set through the injected
   config) each produce `chatRejected` for the sender only and nothing for
   others, a client that left sends nothing, a spoofed `name` or `senderId` in
   the payload is ignored, an invalid payload is dropped.
5. Client `net/connection.ts` receives both messages (zod-parse, then the
   store). `chatSender.sendChat(text)` trims, skips empty text and calls
   `room.send`. No other file sends chat.
6. `chatStore` (+ tests): cap at 100, notices expire (a notice is replaced by
   the next one), `unread` rises only while the panel is closed and resets on
   open.

**Verify**

- Two SDK clients (script): A sends "hello", both receive it with A's name.
  A sends a listed word, both receive it masked. A sends 6 messages in a second:
  the first 5 arrive and the rest get `chatRejected` for A only, B sees none.
- Slow mode: with `CHAT_SLOW_MODE_SECONDS=3`, a second message after 1 s is
  rejected with `retryAfterMs` near 2000, one after 3 s passes.
- Server log shows reasons and session ids, never message text.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 3.3 — Chat panel

**Boundary:** `apps/client/src/ui/`, `apps/client/src/settings/`,
the key gate in `apps/client/src/game/player/Player.tsx`

**Tasks**

1. `settings/isTypingTarget.ts` (+ tests): true for `input`, `textarea`, `select`,
   `contenteditable`. Use it in the key gate in `Player.tsx` and in the camera
   or hotkey handlers that read the keyboard. Click-to-move and camera drag
   still work while the input has focus.
2. `ChatInput`: single-line field, `maxLength` = `CHAT_MAX_LENGTH`, 16 px text,
   a counter shown from 150 characters, `Enter` sends and clears, empty text
   sends nothing, `Esc` blurs. Disabled until the status is `connected`.
3. `ChatLog`: renders `messages` and `notices` in order, auto-scrolls to the
   newest line unless the user scrolled up (then shows a "new messages"
   button), `name: text` with the name in `--font-sans` semibold, text via
   React text nodes only.
4. `ChatPanel`: bottom-left container with `pointer-events: none`, panel and
   controls `pointer-events: auto`. Collapse button with `aria-label`,
   remembers its state in memory only. Under 640 px: collapsed chat button
   with unread badge, opens a sheet that does not cover the whole screen (the
   world stays visible above it).
5. `Enter` (outside any field) focuses the input and opens the panel.
6. Notice text per reason: `rate_limited` "You're sending messages too fast.",
   `slow_mode` "Slow mode is on. Try again in N s.", `too_long`, `duplicate`,
   `empty` (no notice). One fixed string per reason in the client, never server
   text.

**Verify**

- Two tabs. Type in A: both logs show the message. Typing `wasd` in the box
  does not move the avatar, and after `Esc` the keys move it again.
- A listed word shows masked in both tabs. A message of 200 characters wraps
  and does not overflow the panel. `<b>hi</b>` shows literally.
- Send quickly: the notice appears, the log does not gain the extra messages.
- 375 px: the chat button opens a sheet, the input is 16 px, targets are at
  least 44 px, no horizontal scroll, the unread badge counts.
- Screen reader check or the accessibility tree shows the log as `log`.
- Clicking the ground and orbiting the camera still work with the panel open.
- No new console errors.

---

### Unit 3.4 — Speech bubbles

**Boundary:** `apps/client/src/game/remote/`, `apps/client/src/settings/`

**Tasks**

1. `chatStore` keeps a `lastBySender` map of `{ id, text, at }` (set by
   `addMessage`, removed when the player leaves). It changes only when a
   message arrives, never per frame.
2. `SpeechBubble`: an `<Html center>` bubble: `rounded-2xl`, `bg-surface` with
   `text-text-primary`, a small tail, max width `max-w-48`, 14 px, wrapped.
   Fades in and out with a CSS transition (150 to 250 ms, ease-out). Its own
   `useEffect` removes it after `BUBBLE_DURATION_MS`, with cleanup.
3. `SpeechBubbles`: for the local player (at the local avatar position from
   `localPose`) and the selected remote players (reuse the tag selection from
   Spec 13, extracted so tags and bubbles share it). Positions follow the
   avatar, with a `useFrame` priority of -1 like the tags. No allocation in the
   frame loop.
4. Bubble offset: above the name tag, so the two never overlap. Local avatar
   has no tag, so its bubble sits at the same height as a remote's would.
5. Respect the graphics preset: on *Super light*, `NAME_TAG_MAX_COUNT` for
   bubbles is the same as for tags (no extra DOM budget). Document the number.

**Verify**

- Two tabs. A sends a message: a bubble appears above A's avatar in B's view
  and above A's own avatar in A's view, then disappears after about 6 s. A
  second message replaces the first.
- A long message is cut with an ellipsis in the bubble and complete in the log.
- Walk away beyond 20 m: B's bubble for A disappears. Walk back while the
  message is still fresh: it returns until it expires.
- Close A's tab: the bubble goes at once.
- With 12+ fake remote players (temporary injection, removed afterwards) the
  number of bubble elements in the DOM stays within the cap, and draw calls and
  frame rate on *Super light* are unchanged within noise.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** the `chat` payload is zod-validated and rate limited
  before any logic runs.
- **#2 Moderation before broadcast:** text goes through the guard and filter
  before `deliverChat`. There is no path that skips it.
- **#3 No HTML from user text:** log, bubbles and notices render text nodes.
  Check with `<img src=x onerror=alert(1)>` in both.
- **#4 Shared definitions:** message names, schemas, limits in `shared`.
  Bubble timing lives in client `settings/`.
- **#5 Networking boundary:** only `net/` sends and receives chat. `ui/` and
  `game/` read `chatStore` and call `sendChat` from `net/`.
- **#6 Server authority:** name, id and time of a message come from the server.

Code standards to watch: selectors on stores, no `set` or allocation in
`useFrame`, HUD `pointer-events` pattern, named exports, 44 px targets, test
files next to code.

## 8. Definition of done

- [ ] Units 3.2, 3.3 and 3.4 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] Downstream bandwidth noted: bytes per chat message and the worst case per
      client at the rate limit with 50 players (compare with the plan §6 network
      budget) recorded in the tracker
- [ ] No new console errors, and no visible frame-rate drop on the *Super
      light* preset with the panel open and bubbles showing
- [ ] `context/architecture.md` updated: `chat`, `chatMessage`, `chatRejected`
      in the message lists, the chat flow, delivery seam
- [ ] `context/ui-context.md` updated: chat panel, speech bubble, notice text
      (see the encoding note in Spec 21 §8)
- [ ] `context/progress-tracker.md` updated with decisions and any gaps
