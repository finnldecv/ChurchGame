# Feature Spec 15 — Moderation v1 (Phase 3, part 1 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.1 Text filter, length limit, rate limit and slow mode (server services) and display-name filtering |
| **Estimate** | ≈ 2 days |
| **Status** | Not started |
| **Depends on** | Spec 14 — Presence, reconnect & room capacity |
| **Blocks** | Spec 16 — Chat & speech bubbles |

Phase 3 is split into seven specs. The plan lists moderation second, but
invariant 2 says user text goes through moderation *before* it is broadcast.
So moderation is built first and chat (Spec 16) plugs into it.

1. **Spec 15 — Moderation v1** (this spec): unit 3.1
2. Spec 16 — Chat & speech bubbles: units 3.2–3.4
3. Spec 17 — Mute & block: units 3.5–3.6
4. Spec 18 — Report a player (and the first Prisma setup): units 3.7–3.8
5. Spec 19 — Emote wheel: units 3.9–3.10
6. Spec 20 — Avatar creator: units 3.11–3.12
7. Spec 21 — Avatar persistence & phase verification: units 3.13–3.14. That
   spec holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Give the server one place that decides whether a piece of player-written text
may be shown: a profanity filter that works on English and Vietnamese, a
maximum length, a per-player rate limit and a slow mode. Chat will use all of
it in Spec 16. The one text path that exists today, the display name, uses the
filter now (the `TODO(phase-3)` in `names.ts`).

**Done when:** a player who tries to join with a name containing a listed word
is refused with a clear, friendly message, and the pure services (filter,
chat guard) pass their unit tests with a small fake word list. Nothing in this
spec sends chat yet.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Invariants 1 and 2, Auth and Access Model
  (`onAuth`), System Boundaries (`services/`)
- `context/code-standards.md` — Colyseus (`onAuth`, services hold domain
  logic), TypeScript (zod at the boundary), Testing
- `context/project-overview.md` — Goal 5, Safety & Moderation
- `context/ai-workflow-rules.md` — "Handling Missing Requirements". The
  language and age questions are **open** (see the tracker). Do not decide them
  here.
- `docs/project-plan.md` §5 Phase 3, §8 (risks: abusive chat), §9 (testing)

## 3. Scope

### In scope

- `services/moderation/` — text normalization, word-list matching, masking
- Word-list loading from data files, with the language set chosen by config
- Chat guard: length check, rate limit, slow mode, repeat check (pure, with an
  injected clock)
- Filtering display names in `ChurchRoom.onAuth` and a distinct join error for
  a refused name
- Shared constants for the limits (invariant 4)

### Out of scope

- The `chat` message and anything that sends text (Spec 16)
- Prayer request and candle intention filtering (Phase 4 reuses this service)
- A moderator UI to edit word lists or toggle slow mode (Phase 7). Slow mode is
  server config for now.
- Machine-learning or third-party moderation APIs
- Deciding which languages ship. Both lists are supported. Which are enabled
  is a config value (see decisions).

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Where it lives | `apps/server/src/services/moderation/`. The word lists and the matcher are **server only**, never in the client bundle. | A client-side list is readable and trivially bypassed. It would also ship offensive words to every player. |
| Matching | Match on a *normalized* copy of the text, then map hits back to the original characters. Normalization: NFD, strip combining marks, map `đ` to `d`, lowercase, map common look-alikes (`0 1 3 4 5 7 @ $`), drop separators placed *between single letters* (`f.u.c.k`), collapse a letter repeated 3+ times to 2. | Catches the usual evasions and works for Vietnamese with or without diacritics |
| Whole word by default | A list entry matches a whole word. Entries in a separate `substring` list match inside words (for terms that are unambiguous in any position). | Avoids the "Scunthorpe problem" (blocking innocent words). Keep the substring list short. |
| Result | `filterText(text) → { text, flagged }`. `text` has every hit replaced by `*` (same length). `flagged` is true if anything matched. | Chat is delivered masked (the plan says "filtered"). Names are refused instead, because a masked name is not a name. |
| Word list data | `services/moderation/wordlists/en.txt` and `vi.txt`, one entry per line, `#` comments, plus `*.substring.txt` for substring entries. **Tests use a tiny fake list, never the real files.** Where the real lists come from (an established open-source list with a compatible licence, or lists the user provides) is recorded in the tracker with the source and licence. No offensive word is written in a spec, a test or a log line. | Keeps slurs out of the repo history except in data files, and keeps tests readable |
| Languages | Config `MODERATION_LANGUAGES` (comma list, default `en,vi`). Each code needs a `<code>.txt` file or startup fails. | Languages at launch is an open question. Loading both is the safer default for now. |
| Length | `CHAT_MAX_LENGTH = 200` characters (code points, after normalization), in `packages/shared`. | Initial value. The client uses the same constant for `maxLength`. |
| Text cleanup | NFC, strip control characters and zero-width characters, collapse whitespace runs to one space, trim. Applied before every other check. | Zero-width characters are a classic filter bypass |
| Rate limit | `createRateLimiter` per client: 0.5 messages per second with a burst of 5 (`CHAT_RATE_LIMIT_PER_SECOND`, `CHAT_RATE_LIMIT_BURST` in `shared`). | Allows a short back-and-forth, stops floods. Reuses the existing limiter. |
| Slow mode | A minimum gap between one player's messages, in seconds. Server config `CHAT_SLOW_MODE_SECONDS`, default `0` (off), max 60. It is a **room-level setting read at check time**, so Phase 7 can toggle it per room. | The plan lists slow mode, but who switches it on (moderator, automatic) is not defined. Add that as an open question. |
| Repeat check | The same cleaned text twice in a row within 5 seconds is rejected (`duplicate`). | Cheap flood defence. Initial value, named constant. |
| Guard result | `checkChat(client, text) → { ok: true, text } \| { ok: false, reason, retryAfterMs? }` with `reason` in `empty`, `too_long`, `rate_limited`, `slow_mode`, `duplicate`. The filter runs **after** the guard passes, so spam never costs a filter pass. | A fixed vocabulary of reasons lets the client show a friendly line without echoing server text |
| Display names | After `displayNameSchema` passes in `onAuth`, run `filterText`. If flagged, throw `ServerError(400, NAME_NOT_ALLOWED_MESSAGE)`. `NAME_NOT_ALLOWED_MESSAGE` lives in `shared/api.ts`. The `TODO(phase-3)` is removed. | A new error code, so the client does not mistake it for a bad token (which clears the token and retries) |
| Client side | The join modal shows "That name can't be used. Please choose another." for this code and keeps the typed name. No client-side filtering. | The client never decides moderation |
| Logging | Log only the reason and the session id when something is refused. **Never log the text.** | Privacy, and no offensive text in logs |
| Fail mode | If a list file is missing or empty when its language is enabled, the server refuses to start. | A silently empty filter looks like it works |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ constants.ts                # + CHAT_MAX_LENGTH, CHAT_RATE_LIMIT_*, DUPLICATE_WINDOW_MS
├─ api.ts                      # + NAME_NOT_ALLOWED_MESSAGE
└─ names.ts                    # TODO(phase-3) comment removed (the check lives on the server)
apps/server/src/
├─ config.ts                   # + MODERATION_LANGUAGES, CHAT_SLOW_MODE_SECONDS
├─ services/moderation/
│  ├─ normalize.ts             # pure: clean-up and look-alike normalization with index map
│  ├─ normalize.test.ts
│  ├─ textFilter.ts            # pure: createTextFilter(lists) → filterText
│  ├─ textFilter.test.ts
│  ├─ loadWordLists.ts         # reads wordlists/*.txt, validates
│  ├─ chatGuard.ts             # pure: checkChat with injected clock and limiter
│  ├─ chatGuard.test.ts
│  └─ wordlists/
│     ├─ en.txt  vi.txt  (+ substring files)   # data; source and licence in the tracker
├─ services/moderation.ts      # the app-wide instance (filter + guard), built once from config
└─ rooms/ChurchRoom.ts         # onAuth: filter the display name
apps/client/src/
├─ net/connection.ts           # map NAME_NOT_ALLOWED to a join error
└─ ui/modals/JoinModal.tsx     # show the message, keep the field
apps/server/.env.example       # + the two new variables
```

## 6. Implementation units

---

### Unit 3.1 — Text filter, chat guard and name filtering

**Boundary:** `packages/shared/`, `apps/server/src/services/moderation/`,
`apps/server/src/rooms/ChurchRoom.ts`, `apps/server/src/config.ts`, and the
join error path in `apps/client/src/{net,ui}/`

**Tasks**

1. Shared constants and `NAME_NOT_ALLOWED_MESSAGE`, each with a comment on why
   it has that value.
2. `normalize.ts` (+ tests, with a fake list): cleanup, NFC vs decomposed
   Vietnamese, zero-width characters, look-alikes, separators between single
   letters, repeats. The index map must give the original span of every hit.
3. `textFilter.ts` (+ tests): whole-word vs substring, case, diacritics on
   and off (`đ` vs `d`), a hit at the start and end, two hits, an innocent word
   that contains a listed word (not masked), masking length equals the original
   span even when the original had separators, the output keeps all other
   characters unchanged, text with no hit comes back identical, empty input.
4. `loadWordLists.ts`: reads the enabled languages, ignores blank lines and
   `#` comments, lowercases and normalizes entries, throws a clear error if a
   file is missing or has no entries. Test with temp files.
5. `chatGuard.ts` (+ tests): empty after cleanup, too long, rate limit (burst
   then refill, using the injected clock), slow mode on and off, slow mode
   reads the current value on each call, duplicate within and after the window,
   `forget(clientId)`. The guard returns the cleaned text; it does not filter.
6. `services/moderation.ts` builds the instance from `config`. Add the config
   keys with validation (`CHAT_SLOW_MODE_SECONDS` integer 0–60).
7. `ChurchRoom.onAuth`: after the schema passes, `filterText(name).flagged` →
   `ServerError(400, NAME_NOT_ALLOWED_MESSAGE)`. Room tests (fake list through a
   test-only injection point): a clean name joins; a listed name, a listed name
   with a look-alike digit and a listed name without diacritics are all refused
   with no `Player` created; the existing invalid-token tests still pass.
8. Client: `connection.ts` turns this code into a typed join error; `JoinModal`
   shows the fixed message, keeps the name and re-enables the button. Never
   clear the guest token for this error.
9. `.env.example` documents both variables.

**Verify**

- `npm test` passes, and the new tests contain no real offensive words.
- With the real lists loaded, the server starts and logs which languages are
  active (not the list contents).
- Browser: join with a name from the fake/dev list (set `MODERATION_LANGUAGES`
  to a dev list for this check) → the friendly message, no console error beyond
  the failed request, the guest token is still in localStorage, and fixing the
  name lets the player join.
- Server stops with a clear error if `MODERATION_LANGUAGES=xx`.
- `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after the unit:

- **#1 Validation:** the name still goes through zod first, then the filter.
- **#2 Moderation before broadcast or storage:** display names are covered from
  now on. The "known gap" recorded in Spec 14 is closed by this spec.
- **#4 Shared definitions:** limits and the error message live in `shared`.
- **#5 Networking boundary:** the client only maps an error code. It has no list
  and no filter.
- **#9 Secrets:** nothing new. The word lists are data, not secrets, but they
  never reach the client bundle (check the production bundle).

Code standards to watch: services hold the logic, handlers stay thin, named
exports, no `any`, tests next to the code.

## 8. Definition of done

- [ ] Unit 3.1 complete and verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] The production client bundle contains no word-list text (search it)
- [ ] `context/architecture.md` updated: moderation service, the new join
      error, the new config keys
- [ ] `context/progress-tracker.md` updated: where the word lists came from and
      their licence, the final constant values, open question on who controls
      slow mode
