# Feature Spec 49 — Accounts and Guest Upgrade (Phase 6, part 1 of 5)

| | |
|---|---|
| **Phase** | 6 — Accounts & persistence (`docs/project-plan.md` §5) |
| **Units** | 6.1 User table and links, 6.2 Server identity (guest or account), 6.3 Client sign-up, sign-in and upgrade |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 10 (guest identity), Spec 18 (Prisma), Spec 24 (Phase 4 tables). A Clerk development instance provided by the user |
| **Blocks** | Specs 50–53 |

Phase 6 is split into five specs:

1. **Spec 49 — Accounts and guest upgrade** (this spec): units 6.1–6.3
2. Spec 50 — Profile: units 6.4–6.5
3. Spec 51 — Visit streak and badges: units 6.6–6.7
4. Spec 52 — Unlockable outfits and candle styles: units 6.8–6.9
5. Spec 53 — Friends and "join friend's hall", and Phase 6 verification: units 6.10–6.12

**Phase gate:** `ai-workflow-rules.md` says to finish the current phase's "done when" first.
Phase 3 unit 3.14 and the Phase 5 real-device check are still open. Starting this spec before
them is the user's call. Record the decision in the tracker.

## 1. Goal

A guest can turn into a signed-in account without losing anything, and can sign in on another
device.

**Done when:** a guest who lit a candle and posted a prayer request signs up, signs in on a second
browser, and the server treats them as the same person there (their candle counts against the same
limit, the prayer request says "Yours"). Guest play without sign-up still works, with and without a
database.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Auth and Access Model, Storage Model (`User`; Phase 6 links the guest
  id strings), Invariants 1, 4, 5, 6 and 9
- `context/code-standards.md` — API Routes, Data and Storage, Colyseus (`onAuth` for token
  verification and ban checks), Testing
- `context/ai-workflow-rules.md` — migrate first, verify, then build; shared → server → `net/` → UI
- `context/project-overview.md` — Core User Flow step 2, "Accounts & Progression"
- `docs/project-plan.md` §4.4, §5 Phase 6, §8

## 3. Scope

### In scope

- `User` table, and foreign keys from the four tables that hold guest id strings
- Sign-up, sign-in and sign-out with **Clerk** (user decision, 2026-12-25)
- Upgrading a guest in place
- Ban check (`bannedUntil`) on join and on every REST write (the two `TODO(phase-6)` marks)
- `role` column (default `user`)

### Out of scope

- Saving name and avatar to the account (Spec 50)
- Any screen or route that sets a ban or a role (Phase 7)
- Merging the data of two identities
- Deleting an account and exporting data (Phase 8 privacy work)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Stable player id | `User.id` **is** the guest id. Upgrading only fills `authProviderId` on that row. | Candles, requests, acks, reports and `userKey` (block lists) stay valid with no data copy. Architecture: "upgraded in place". |
| `User` | `id` (uuid), `authProviderId` (string, unique, nullable), `displayName` (nullable), `role` (string, default `user`), `bannedUntil` (nullable), `createdAt`, `updatedAt`. `isGuest` is `authProviderId == null`, not a column. | Plan §4.4, without a value that can disagree with another |
| Guest rows | A row is made the first time a guest joins (or writes) while a database is available. A guest token alone still works. | Foreign keys need the row. Guest play never depends on the database. |
| Foreign keys | A new migration (`--create-only`, then add the backfill SQL before it is first applied) inserts a `User` row for every distinct id in `Report`, `Candle`, `PrayerRequest` and `PrayerAck`, then adds the keys. Column names stay (`ownerGuestId` and so on). Applied migrations are not touched. | Architecture: Phase 6 links them. Existing rows must survive. |
| Two token kinds | One `resolveIdentity(token)` service used by `onAuth` and REST: a guest token (two parts, HMAC, Spec 10) or a Clerk session token (verified with `@clerk/backend`). Returns `{ userId, isAccount }`. | One place decides who someone is |
| Token length | New `authTokenSchema` in `shared` (max 4096) for join options and the bearer header. `guestTokenSchema` (512) stays for the guest token. | A Clerk token is longer than 512 |
| Fresh tokens | Clerk session tokens live briefly. The client asks Clerk for one just before each join and REST call and never stores it. Reconnect uses the Colyseus reconnection token as today. | Expiry |
| Old guest token after upgrade | A guest token whose `User` has an `authProviderId` is refused (`invalid_token`). The client drops it and gets a new guest. | A copied or left-behind token must not open an account |
| Database down | Guests play as today. An account join is refused with `account_unavailable`; the client offers guest play. | Invariant 6; chat and movement never depend on the database |
| Link route | `POST /api/account/link` `{ guestToken? }`, bearer = Clerk token. (1) Clerk id already has a `User` → return it, the guest token is ignored. (2) Else the guest token is valid and unlinked → link that row. (3) Else create a row with a new id. Response `{ data: { userId } }`. Idempotent, rate limited 10/min per IP. | One call covers sign-up and sign-in on a new device |
| Existing account, device with guest data | The account wins. The device's guest data stays with the guest id, **not merged**. | Merging is not specified (open question) |
| Sign-out | Leave the hall, clear the Clerk session and the stored guest token, start as a new guest | Shared computers |
| Bans | `bannedUntil > now` → join refused with `banned`; REST writes `403 FORBIDDEN` | Architecture, Auth and Access Model |
| Loading Clerk | The Clerk code is a lazy chunk, loaded only when the player presses "Sign in" or already has a session | Guests pay nothing; Spec 37 already misses the Slow 4G target |
| Boundary | Clerk's own components open their own connections from `ui/`. This is the one exception to "only `net/` connects", written into `architecture.md`. Our own calls stay in `net/`. | Invariant 5 |
| Configuration | `CLERK_SECRET_KEY` (server) and `VITE_CLERK_PUBLISHABLE_KEY` (client), both optional in development. Without them no sign-in button shows. | Tests and CI run without Clerk |
| Tests | `resolveIdentity` takes the Clerk verifier as an argument; tests pass a fake | No network in tests |

Confirm the current Clerk package names and calls against Clerk's documentation while building.

## 5. Files created or changed by this spec

```
packages/shared/src/api.ts                      # authTokenSchema, link route, new error codes
apps/server/
├─ prisma/schema.prisma, migrations/<ts>_add_users/
└─ src/
   ├─ config.ts                                 # CLERK_SECRET_KEY
   ├─ services/{identity,userService,userStore}.ts (+ tests)
   ├─ api/{account.ts,requireUser.ts}           # requireUser replaces requireGuest
   └─ rooms/ChurchRoom.ts                       # async onAuth
apps/client/src/
├─ net/{authSession,accountApi,connection}.ts
├─ stores/authStore.ts
└─ ui/auth/ (lazy), ui/modals/AvatarCreatorModal.tsx
.env.example files (both apps)
```

## 6. Implementation units

---

### Unit 6.1 — User table and links

**Boundary:** `apps/server/prisma/`, `apps/server/src/services/`

**Tasks**

1. `User` model and the migration with its backfill.
2. `userStore` / `userService`: `ensureUser(id)`, `findByAuthId`, `link`; a memory store for tests.
3. Candle, prayer and report services call `ensureUser` before they write. Update the database
   tests that insert rows with made-up guest ids.

**Verify**

- A database holding Phase 4 data migrates forward; every old row has a `User`.
- A fresh database migrates and seeds. `npm test`, `typecheck`, `lint` and `build` pass.
- A new guest can light a candle, post, pray and report as before.

---

### Unit 6.2 — Server identity

**Boundary:** `packages/shared/`, `apps/server/src/`

**Tasks**

1. Shared schema and codes. 2. `resolveIdentity` (+ tests: both kinds, forged, expired, upgraded
guest token, banned, database down). 3. `onAuth` and `requireUser`. 4. Link route (+ tests for the
three cases, repeat calls and two calls at once for one Clerk id: one row).

**Verify**

- Room and API tests cover each refusal. Without Clerk keys the server starts and guests play.
- A `name_not_allowed` or `invalid_avatar` refusal still keeps the token.

---

### Unit 6.3 — Client sign-up, sign-in and upgrade

**Boundary:** `apps/client/src/{net,stores,ui}/`

**Tasks**

1. `authStore` and `authSession` (fresh token or stored guest token).
2. In the avatar creator, a secondary "Sign in or create account" button; signed in, a "Signed in"
   line and "Sign out". Uses theme tokens, 44 px targets, keyboard and 375 px.
3. After Clerk succeeds: link, then join with the Clerk token.
4. Fixed friendly messages for `banned`, `account_unavailable` and a failed link.

**Verify**

- The "done when" of §1, with two browser profiles.
- Sign out, then join: a new guest, the old candle is no longer "yours".
- Guest entry is still one click and downloads no Clerk code (check the network tab).
- The client bundle holds no secret key. No new console errors.

## 7. Invariants that apply

- **#1** the link route is zod-validated and rate limited
- **#4** codes and schemas only in `shared`
- **#5** one recorded exception (Clerk's components)
- **#6** the server decides identity, bans and roles
- **#9** only the publishable key reaches the client
- Never log tokens, emails or names

## 8. Definition of done

- [ ] Units 6.1–6.3 complete and verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check` pass
- [ ] `context/architecture.md` (Clerk, `User`, identity, token rules, Clerk boundary exception,
      config keys), `ui-context.md` (sign-in controls), `code-standards.md` if a rule was learned,
      `progress-tracker.md`
- [ ] Proposal for the plan (not edited): §4.4 `User` has no `isGuest` column

## 9. Open questions (defaults used)

- Which sign-in methods does Clerk offer (email code, Google, others)? Default: email code only.
- Minimum age for an account, and what under-age players may do? Default: nothing added. **Must be
  answered before a public release** (plan §8).
- Should a device's guest data move into an existing account? Default: no.
- Account deletion and data export: left to Phase 8.
