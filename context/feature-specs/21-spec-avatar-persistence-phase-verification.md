# Feature Spec 21 — Avatar Persistence & Phase Verification (Phase 3, part 7 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.13 Persist the avatar choice for guests and send it on join, 3.14 Phase 3 verification and cleanup |
| **Estimate** | ≈ 2 days |
| **Status** | Not started |
| **Depends on** | Spec 20 — Avatar creator |
| **Blocks** | Phase 4 — Church interactions (Specs 22–28, starting with Spec 22) |

Phase 3 is split into seven specs:

1. Spec 15 — Moderation v1: unit 3.1
2. Spec 16 — Chat & speech bubbles: units 3.2–3.4
3. Spec 17 — Mute & block: units 3.5–3.6
4. Spec 18 — Report a player (and the first Prisma setup): units 3.7–3.8
5. Spec 19 — Emote wheel: units 3.9–3.10
6. Spec 20 — Avatar creator: units 3.11–3.12
7. **Spec 21 — Avatar persistence & phase verification** (this spec): units
   3.13–3.14. This spec holds the **phase "done when"** and the **phase
   definition of done**.

## 1. Goal

A returning guest sees their last avatar already chosen when the creator opens,
and it is sent to the server on join. Then verify the whole phase end to end.

**Phase 3 done when:** two players can customize, chat and emote. Bad words are
filtered, and a report shows up in the database (`docs/project-plan.md` §5
Phase 3).

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Storage Model (browser localStorage: "avatar
  draft"), Invariants 1, 4 and 5
- `context/code-standards.md` — TypeScript (validate localStorage with zod at
  the boundary), Testing
- `context/project-overview.md` — Core User Flow steps 2 and 10 ("Next visit,
  their avatar … are remembered"), Success Criteria 3
- `context/ui-context.md`, `context/ai-workflow-rules.md` ("Before Moving to the
  Next Unit")
- `docs/project-plan.md` §5 Phase 3, §6 (budgets), §9 (testing strategy)
- Precedent: `net/displayName.ts` and `net/guestToken.ts` (zod-validated
  localStorage helpers)

## 3. Scope

### In scope

- A localStorage record for the avatar, with a version and tolerant reading
- The creator starts from it, and it is saved after a **successful** join
- Phase 3 verification with numbers, and cleanup
- Doc updates for the whole phase

### Out of scope

- Changing the avatar while in the hall. A player rejoins to change it (the
  creator opens again with the saved choice). Whether to add an in-world "change
  look" action is an **open question** for the tracker.
- Saving to the server or database (Phase 6, `Avatar` table, and the guest to
  account upgrade)
- Syncing across devices
- Saving the name and the avatar together as a "profile" (the name keeps its own
  key from Spec 11)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Storage | localStorage key `church.avatar` (constant `AVATAR_STORAGE_KEY` in `shared`), value `{ v: 1, bodyPreset, outfitColor }` as JSON. | Same pattern as the guest token and display name |
| Where | `net/avatarChoice.ts` (`readSavedAvatar`, `saveAvatar`, `clearSavedAvatar`), beside `displayName.ts`. | Existing precedent for browser storage helpers |
| Reading | zod-parse the JSON. Each field is checked **on its own**: an unknown `outfitColor` (the palette changed) falls back to the default color but keeps a valid body preset, and the other way round. Wrong version, bad JSON or a missing key → `DEFAULT_AVATAR`. Never throws. | Palettes and presets will change later. Do not discard a whole choice for one stale field. |
| When it is saved | After `joinChurch` succeeds (status `connected`), with the avatar that was sent. Not on every click, so an abandoned edit is not stored. | Only saved choices that the server accepted |
| Draft start | `avatarDraftStore` is initialized from `readSavedAvatar()` when the creator opens. | Returning players see their look |
| On join | `joinChurch(name, avatar)` already takes the avatar (Spec 20). The creator passes the draft. | Plan: "send it on join" |
| Reconnect | Nothing to send again. The server kept the `Player`. A rejoin after "Connection lost" goes through the creator again with the saved choice. | Spec 14 behaviour |
| Storage failures | Private mode or a full quota: saving fails silently with one `console.warn` and the game continues. | A broken storage must not block play |
| No server trust | The saved value is only a suggestion. The server validates it as any other join option. | Invariant 1 |
| Version skew | An unknown id sent by an old saved choice is repaired on the client before sending. If it still reaches the server and is refused, the creator shows the generic join error and the draft is reset to defaults. | Avoid a loop of refused joins |

## 5. Files created or changed by this spec

```
packages/shared/src/constants.ts          # + AVATAR_STORAGE_KEY
apps/client/src/
├─ net/
│  ├─ avatarChoice.ts                     # read, save, clear (+ tests)
│  └─ connection.ts                       # save after a successful join
├─ stores/avatarDraftStore.ts             # initialize from saved choice (+ tests)
└─ ui/modals/AvatarCreatorModal.tsx       # reset to defaults on a refused avatar
context/ (docs updated at the end, see §8)
```

## 6. Implementation units

---

### Unit 3.13 — Persist the avatar choice and send it on join

**Boundary:** `packages/shared/`, `apps/client/src/{net,stores,ui}/`

**Tasks**

1. `AVATAR_STORAGE_KEY` in `shared`.
2. `avatarChoice.ts` (+ tests): missing key, valid value, wrong version, bad
   JSON, per-field fallback (valid body + stale color, stale body + valid
   color), extra properties ignored, a storage that throws on read or write.
3. `avatarDraftStore.reset()` reads the saved choice. The creator calls it each
   time it opens.
4. `connection.ts`: after a successful join, `saveAvatar(sentAvatar)`. After a
   refused avatar, `clearSavedAvatar()` and the creator resets the draft.
5. Confirm the avatar is sent in the `joinOrCreate` options and is the one the
   server wrote to `Player`.

**Verify**

- A fresh profile opens the creator on the default look. Choose `child` +
  `forest`, join, reload: the creator opens with `child` + `forest` selected
  and the preview shows it. Joining again shows the same look to a second tab.
- Edit `church.avatar` in DevTools: a stale color id still opens the creator
  with the body preset kept. Garbage JSON opens it on the default with no error.
- A modified client that sends an invalid avatar is refused (SDK script), and
  the creator is not stuck in a loop.
- A second device or browser profile has its own saved choice.
- Close the creator without joining, change nothing in storage: leaving the
  creator after an edit does not overwrite the saved look.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 3.14 — Phase 3 verification and cleanup

**Boundary:** whole repo. **No new code unless something fails.** Record the
results in `progress-tracker.md`.

**Tasks**

1. **The phase "done when", two players:** open two tabs (and, if possible, a
   second device on the same network, with `VITE_SERVER_URL` and
   `CLIENT_ORIGIN` set to the dev machine's address). Each customizes
   differently, joins, chats, emotes. Both see each other's look, messages,
   bubbles and emotes.
2. **Bad words are filtered:** with the real word lists, test a handful of
   cases in English and Vietnamese, with and without diacritics, with
   look-alike characters and separators. Record the **categories** that were
   tested and any misses, **without writing the words in the tracker**. Test a
   few innocent words (place names, common words, Bible book names, Vietnamese
   words without diacritics) to catch false positives, and note any. Test a
   listed word as a display name.
3. **A report shows up in the database:** report a player from the People panel
   and inspect the row (reporter, target, reason, excerpt, UTC `createdAt`).
4. **Mute and block** with three tabs, including a reload and a rejoin of the
   blocked tab (Spec 17).
5. **Rate limit and slow mode:** flood chat from a script and from the UI. Turn
   slow mode on with the server config and check the notice.
6. **Typing never moves the avatar,** and emote and chat keys do not clash.
7. **Bandwidth:** upstream per walking and chatting player from the WS frame
   log against the ≤ 2 KB/s target, and the downstream per client at the chat
   rate limit with 50 simulated senders (script).
8. **Performance:** draw calls and frame rate on *Super light* and *Balanced*
   with 5+ players, bubbles and emotes in view, and with the creator and People
   panel open. Record the numbers next to the Phase 2 ones.
9. **Server:** CPU and memory with 6+ clients chatting and walking, for context
   (not pass/fail), and that no emote timers or per-client maps remain after
   everyone leaves.
10. **Accessibility pass** on the new UI: keyboard-only path through the
    creator, chat, People, report and wheel; names for icon buttons; no
    color-only meaning; 375 px for each new panel.
11. **Text safety:** `<img src=x onerror=alert(1)>` as chat text, as a display
    name and as the excerpt source renders as text everywhere and runs nothing.
12. **Clean install:** a full `npm ci`, then typecheck, lint, format check,
    tests, build, and the Prisma migration on a fresh database.
13. Remove any temporary dev hooks or injected fake players. Keep documented
    dev settings (`CHAT_SLOW_MODE_SECONDS`, `MODERATION_LANGUAGES`,
    `MAX_PLAYERS_PER_ROOM_OVERRIDE`) in `.env.example`.
14. Update the docs (§8) and write the proposals for the protected plan file.

**Verify**

- Everything under tasks 1–13 passes or is recorded as a gap with a reason.
- The phase "done when" from §1 is satisfied.

## 7. Invariants that apply

From `architecture.md`. After this spec, check **all nine** again, with these
Phase 3 focus points:

- **#1** every new client → server message (`chat`, `blockList`, `report`,
  `emote`) is zod-validated and rate limited
- **#2** chat and display names pass the filter. The report excerpt stores only
  filtered text.
- **#3** no `dangerouslySetInnerHTML`, no HTML from user text (task 11)
- **#4** message names, limits, presets and palette live only in `shared`
- **#5** only `net/` talks to the server
- **#6** the server decides chat delivery, emotes, ids in reports and avatar
  fields
- **#7** no private candle intentions exist yet. Nothing here changes it.
- **#8** the avatar and draw-call budgets still hold (task 8)
- **#9** the client bundle has no word list, secret or database code

## 8. Definition of done (phase)

- [ ] Units 3.13 and 3.14 complete, each verified as described
- [ ] Specs 15–20 definitions of done all ticked
- [ ] Phase 3 "done when" satisfied: two players can customize, chat and emote,
      bad words are filtered, and a report shows up in the database
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass from a clean `npm ci`
- [ ] No architecture invariant violated (§7)
- [ ] No new console errors, and no visible frame-rate drop on the *Super light*
      preset with 5+ players
- [ ] `context/architecture.md` updated: all new messages (`chat`,
      `chatMessage`, `chatRejected`, `blockList`, `hiddenPlayers`, `report`,
      `reportResult`, `emote`), `Player` fields (`userKey`, `emote`,
      `bodyPreset`, `outfitColor`), services (moderation, chat delivery, block
      lists, chat history, reports), the `Report` table and its deviation,
      localStorage keys (`church.blockList`, `church.avatar`), new config keys
- [ ] `context/ui-context.md` updated: chat panel, speech bubble, People panel,
      Safety tab, Toast, Report modal, action bar, emote wheel, avatar creator,
      `Swatch`. **Encoding note:** the file currently has damaged characters
      (the `·` and `…` in the status pill text were saved in a legacy encoding),
      so Edit and Write refuse it. Repair it to UTF-8 first (check the pill
      strings), then edit.
- [ ] `context/code-standards.md` updated if a new rule was learned
      (for example: never log user text)
- [ ] `context/project-overview.md` updated if scope changed (languages, age
      rule, preset list)
- [ ] `context/progress-tracker.md` updated: Phase 3 complete, measured results,
      final constants, decisions, open questions. **Propose** (do not make)
      these changes to `docs/project-plan.md`: tick the Phase 3 checkboxes, move
      "Prisma + PostgreSQL set up" from Phase 4 to Phase 3 (partly done here),
      move **sit** out of the Phase 3 emote list (Phase 4), and rename
      `outfitPreset` to `bodyPreset` in the §4.3 draft.
