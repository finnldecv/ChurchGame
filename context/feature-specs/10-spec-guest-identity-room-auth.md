# Feature Spec 10 — Guest Identity & Room Auth (Phase 2, part 2 of 6)

| | |
|---|---|
| **Phase** | 2 — Multiplayer core (`docs/project-plan.md` §5) |
| **Units** | 2.2 Guest token issuing, client storage and `ChurchRoom.onAuth` |
| **Estimate** | ≈ 1.5 days |
| **Status** | Implemented |
| **Depends on** | Spec 09 — Shared protocol & room state |
| **Blocks** | Spec 11 — Join flow & spawn |

Phase 2 is split into six specs:

1. Spec 09 — Shared protocol & room state: unit 2.1
2. **Spec 10 — Guest identity & room auth** (this spec): unit 2.2
3. Spec 11 — Join flow & spawn: unit 2.3
4. Spec 12 — Local movement sync & server validation: unit 2.4
5. Spec 13 — Remote players & name tags: units 2.5–2.6
6. Spec 14 — Presence, reconnect & room capacity: units 2.7–2.8. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Give every visitor a server-issued guest identity with no sign-up, keep it in
`localStorage`, and make the room refuse anyone without a valid token. This
closes the "do not deploy publicly" gap recorded in `progress-tracker.md`
(`TODO(phase-2)` in `ChurchRoom`).

**Done when:** a first visit gets a token from the server and stores it, a
later visit reuses it, a client without a valid token is refused by the room,
and a client with an invalid stored token silently gets a fresh one and joins.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — Auth and Access Model (guest tokens, `onAuth`),
  Storage Model (localStorage holds the guest token), Invariants 1, 5 and 9
- `context/code-standards.md` — Colyseus (`onAuth`, not `onJoin`), API Routes
  (zod, `{ data }` / `{ error }` shape, rate limit write endpoints),
  TypeScript (validate localStorage and env with zod)
- `context/ai-workflow-rules.md` — build order and the "before moving on" list
- `docs/project-plan.md` §4.3, §5 Phase 2 ("Guest identity"), §8 (spam / bots:
  "guest token required")

## 3. Scope

### In scope

- `POST /api/guest` on the Express app: issues a signed guest token
- Token signing and verification (pure, tested)
- Server config for the signing secret
- Client `net/` code: token storage, fetching a token, passing it when
  joining, one retry with a fresh token if the room rejects it
- `ChurchRoom.onAuth`: verify the token, keep `guestId` privately per client
- Tests: token logic, the REST route, the room auth

### Out of scope

- A database or `User` rows. Prisma arrives in Phase 6 (accounts and
  persistence). In Phase 2 a guest is only a signed id.
- Bans, roles and `bannedUntil` checks (no data to check yet). Leave a clearly
  marked place in `onAuth` for the ban check when `User` exists.
- Accounts, login, guest → account upgrade (Phase 6)
- Token refresh or expiry UI. Tokens have a long lifetime and are replaced
  only when invalid.
- The join UI (Spec 11). This unit only changes what `net/` does under the
  existing auto-connect.

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Token format | `base64url(payload).base64url(signature)`. Payload `{ guestId, issuedAt }` as JSON. Signature is HMAC-SHA256 over the payload with a server secret (`node:crypto`). | No new dependency. Signed (tamper-proof), not encrypted: it holds nothing secret. |
| `guestId` | `crypto.randomUUID()` | Unguessable, no collisions |
| Lifetime | The token carries `issuedAt`. The server accepts tokens up to `GUEST_TOKEN_MAX_AGE_DAYS` old (initial 180, in `shared/constants.ts`). | Bounded without a database. Tunable. |
| Secret | `GUEST_TOKEN_SECRET` in the server env, validated by the existing zod `config.ts`. Required (≥ 32 chars) when `NODE_ENV=production`. In dev, a fixed development default is allowed. Documented in `.env.example`. | Invariant 9: no secrets in the client. A silent default in production would make tokens forgeable. |
| Endpoint | `POST /api/guest` returns `{ data: { token, guestId } }`. Rate limited per IP. | Plan §8: rate limits per IP. API Routes standard: `{ data }` shape. |
| Per-IP rate limit | Reuse `services/rateLimiter.ts` from Spec 09 with a low limit (initial 10 per minute per IP). Over the limit returns 429 with `{ error: { code: "RATE_LIMITED", message } }`. | Invariant 1. Do not add a second limiter implementation. |
| Where the token is verified | `ChurchRoom.onAuth(client, options)`. Options validated with a shared `joinOptionsSchema` (`{ token: string, name: displayName }` — `name` is used from Spec 11). Failure throws a `ServerError` with a clear code (`invalid_token`). | Code standards: authenticate in `onAuth`, never in `onJoin` |
| Where `guestId` lives | Returned from `onAuth` and read back as `client.auth.guestId`. Never written into `Player` state. | Clients must not see other players' ids |
| Client storage | `localStorage` key `church.guestToken`, read through a zod-validated helper in `net/guestToken.ts`. Corrupt or missing value → treated as no token. | Architecture: localStorage holds the guest token. Validate localStorage at the boundary. |
| REST client | `net/api.ts`: a small `fetch` wrapper that derives the HTTP base URL from `VITE_SERVER_URL` (`ws` → `http`, `wss` → `https`) and parses the `{ data }` / `{ error }` shape with zod. | Invariant 5: only `net/` talks to the server. One REST client reused by later REST features. |
| Rejected token on join | If `joinOrCreate` fails with `invalid_token`, clear the stored token, fetch a new one, retry once. A second failure shows the existing error state. | An old or tampered token must not strand the visitor |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ constants.ts             # + GUEST_TOKEN_MAX_AGE_DAYS, GUEST_TOKEN_STORAGE_KEY
├─ api.ts                   # GUEST_PATH, guestResponseSchema, ApiErrorCode names
├─ joinOptions.ts           # joinOptionsSchema ({ token, name })
├─ joinOptions.test.ts
└─ index.ts
apps/server/
├─ .env.example             # + GUEST_TOKEN_SECRET
└─ src/
   ├─ config.ts             # + GUEST_TOKEN_SECRET (required in production)
   ├─ app.ts                # mounts the guest router
   ├─ api/
   │  ├─ guest.ts           # POST /api/guest
   │  └─ guest.test.ts
   ├─ services/
   │  ├─ guestToken.ts      # issueGuestToken, verifyGuestToken (pure, injected clock)
   │  └─ guestToken.test.ts
   └─ rooms/
      ├─ ChurchRoom.ts      # onAuth
      └─ ChurchRoom.test.ts # + auth tests
apps/client/src/net/
├─ api.ts                   # REST base URL + typed fetch
├─ guestToken.ts            # get / save / clear the stored token (zod validated)
├─ guestToken.test.ts
└─ connection.ts            # fetches the token, passes it on join, retries once
```

## 6. Implementation units

---

### Unit 2.2 — Guest token and `onAuth`

**Boundary:** `packages/shared/src/`, `apps/server/src/{api,services,rooms}/`,
`apps/client/src/net/`

Follow the networked order: shared → server + tests → client `net/`.

**Tasks**

1. Shared: the constants, `GUEST_PATH` (`"/api/guest"`), the response schema
   and `joinOptionsSchema` (`token` non-empty string up to a sane maximum
   length, `name` from `displayNameSchema`). In this unit the client sends a
   placeholder name (`"Guest"`) until Spec 11 supplies the real one.
2. Server `services/guestToken.ts`:
   - `issueGuestToken(secret, now)` → `{ token, guestId }`
   - `verifyGuestToken(token, secret, now)` → `{ guestId } | null`
   - Compare signatures with `crypto.timingSafeEqual`. Reject malformed
     input, wrong signature, and tokens older than the maximum age. Never
     throw on bad input.
3. Server config: add `GUEST_TOKEN_SECRET` with the production rule above.
4. `api/guest.ts` + mount in `app.ts`: `POST /api/guest` with the per-IP
   limit. Keep the handler thin (limit → service → respond).
5. `ChurchRoom.onAuth`: parse options with `joinOptionsSchema`, verify the
   token, and return `{ guestId }`. On any failure throw
   `ServerError(401, "invalid_token")`. Leave a `TODO(phase-6)` comment at the
   ban check location only if it names the missing `User` table. Remove the
   old `TODO(phase-2)`.
6. Client `net/guestToken.ts`: `getStoredToken()`, `storeToken()`,
   `clearToken()`. `net/api.ts`: `requestGuestToken()`.
7. `net/connection.ts`: before `joinOrCreate`, use the stored token or request
   a new one and store it. Pass `{ token, name }`. On an `invalid_token`
   failure clear, request, retry once. Keep the epoch / StrictMode logic from
   Spec 03 intact.
8. Tests:
   - `guestToken.test.ts` (server): round trip; tampered payload; tampered
     signature; wrong secret; malformed strings; expired; boundary of the
     maximum age.
   - `guest.test.ts`: 200 with a verifiable token; 429 after the limit.
   - `ChurchRoom.test.ts`: join with a valid token works; missing token,
     garbage token and a token signed with another secret are rejected and
     no `Player` is created.
   - `net/guestToken.test.ts`: missing, corrupt and valid stored values.

**Verify**

- Fresh browser profile: open the client. Devtools → Application → Local
  Storage shows `church.guestToken` and the connection pill shows connected.
  Reload: the same token is reused (no second `POST /api/guest` in the
  Network tab).
- Edit the stored token by one character and reload: the client still joins
  and the stored token has changed.
- Delete the token while the server runs: reload joins with a new one.
- `curl` the room without a token (or a script using the SDK): refused with
  `invalid_token`. The server log shows no `Player` created.
- Start the server with `NODE_ENV=production` and no `GUEST_TOKEN_SECRET`:
  it exits with a clear config error.
- Open two tabs: they share one `guestId` (same localStorage) but have
  different session ids. Both join. (Duplicate guests per browser are
  accepted. Spec 14 does not dedupe them.)
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after this unit:

- **#1 Validation:** join options and the REST route are validated with zod
  and rate limited before any logic.
- **#4 Shared definitions:** the path, schemas and storage key live in
  `packages/shared`.
- **#5 Networking boundary:** only `net/` calls the REST route and joins the
  room.
- **#9 Secrets:** the signing secret exists only in the server env. The client
  bundle contains no secret (grep the build output for the secret name).

Code standards to watch: `onAuth` not `onJoin`, zod at every boundary,
`{ data }` / `{ error }` response shapes, named exports.

## 8. Definition of done

- [ ] Unit 2.2 complete, verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] `TODO(phase-2)` removed from `ChurchRoom`
- [ ] `context/architecture.md` updated: Auth and Access Model now says guests
      have no database row until Phase 6, and describes the token format
- [ ] `context/progress-tracker.md` updated: completed unit, the "Security gap"
      note removed or rewritten, token decisions recorded
