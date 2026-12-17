# Feature Spec 03 — Connection & CI (Phase 0, part 3 of 3)

| | |
|---|---|
| **Phase** | 0 — Foundations (`docs/project-plan.md` §5) |
| **Units** | 0.5 Client ↔ server connection, 0.6 Continuous integration |
| **Estimate** | ≈ 1–2 days |
| **Status** | Complete. Remote CI not run yet (see §9 As built). |
| **Depends on** | Spec 02 — Client & server shells |
| **Blocks** | Spec 04 — Single-player prototype (Phase 1) |

Phase 0 is split into three specs:

1. Spec 01 — Monorepo & tooling: units 0.1–0.2
2. Spec 02 — Client & server shells: units 0.3–0.4
3. **Spec 03 — Connection & CI** (this spec): units 0.5–0.6. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Connect the client to the server's `ChurchRoom`, run both apps with one
command, and check every change automatically in CI.

**Phase done when:** `npm run dev` starts both apps, the browser page opens,
the client connects to the server, and the browser console logs
`joined room`.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — networking boundary (invariant 5),
  invariants
- `context/code-standards.md` — React, Zustand, styling rules
- `context/ui-context.md` — color tokens, radius, touch targets
- `context/ai-workflow-rules.md` — unit scoping and the "before moving on"
  checklist
- `docs/project-plan.md` §5 Phase 0

## 3. Scope

### In scope

- Client connection to `ChurchRoom` through `apps/client/src/net/`
- Connection status store and status pill with Retry
- Client env validation (`VITE_SERVER_URL`)
- Root `dev` (both apps together) and `build` scripts
- GitHub Actions CI: install, typecheck, lint, format check, test, build

### Out of scope

- Automatic reconnect, guest tokens and `onAuth` (Phase 2)
- Any client → server messages (Phase 2+)
- Any 3D (Phase 1)
- Deployment workflows (Phase 8)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Client SDK | `colyseus.js`, the official client matching the server version | Official Colyseus client |
| Running both apps | `concurrently` in the root `dev` script, with labeled output | npm workspaces cannot run scripts in parallel |
| CI | GitHub Actions on `ubuntu-latest`, Node from `.nvmrc` | Same runtime as local dev. No secrets needed. |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created or changed by this spec

```
ChurchGame/
├─ .github/workflows/ci.yml          # new
├─ package.json                      # dev + build scripts, concurrently
└─ apps/client/
   ├─ .env.example                   # new
   ├─ package.json                   # client SDK dependency
   └─ src/
      ├─ App.tsx                     # connect on mount, render status
      ├─ net/config.ts               # new
      ├─ net/config.test.ts          # new
      ├─ net/connection.ts           # new
      ├─ stores/connectionStore.ts   # new
      └─ ui/ConnectionStatus.tsx     # new
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

---

### Unit 0.5 — Client ↔ server connection

**Boundary:** `apps/client/src/net`, `apps/client/src/stores`,
`apps/client/src/ui`, plus the root `dev` script

**Tasks**

1. Client deps: `colyseus.js` (the official client SDK matching the server
   version). Dev dep at the root: `concurrently`.
2. `src/net/config.ts`: reads `import.meta.env.VITE_SERVER_URL` and
   validates it with zod as a `ws://` or `wss://` URL. Default
   `ws://localhost:${DEFAULT_SERVER_PORT}`. Exports `netConfig`.
   `src/net/config.test.ts` covers: default used when unset, valid URL
   accepted, `http://…` rejected.
3. `apps/client/.env.example`: `VITE_SERVER_URL=ws://localhost:2567`.
4. `src/stores/connectionStore.ts` (Zustand): state
   `status: "idle" | "connecting" | "connected" | "error"`, `roomId?: string`,
   `sessionId?: string`, `errorMessage?: string`, plus setter actions. Use
   selectors when reading the store.
5. `src/net/connection.ts`: **the only module that creates a Colyseus
   `Client`** (architecture invariant 5). It exports:
   - `connectToChurch(): Promise<void>`: sets status `connecting`, calls
     `client.joinOrCreate(ROOM_NAME)`, and on success sets `connected`,
     stores `roomId`/`sessionId` and logs
     `console.info("joined room", room.roomId, room.sessionId)`. On failure
     it sets `error` with a readable message and logs the error.
   - `disconnectFromChurch(): Promise<void>`: leaves the room if joined.
   - Guards against double-joining under React `StrictMode` (a module-level
     in-flight promise or room reference).
   - Registers `room.onLeave` → status `idle`.
   - No automatic reconnect (that comes in Phase 2).
6. `src/ui/ConnectionStatus.tsx`: a small pill (`rounded-full`) on the
   status screen that reads the store:
   - connecting → "Connecting…" (`text-text-muted`)
   - connected → "Connected · room <roomId>" (`text-state-success`)
   - error → "Could not connect to server" (`text-state-error`) plus a
     "Retry" button that calls `connectToChurch()` (touch target ≥ 44 px,
     `rounded-full`, `bg-accent-primary`)
7. `App.tsx` calls `connectToChurch()` once on mount (`useEffect`) and
   `disconnectFromChurch()` on unmount, and renders `<ConnectionStatus />`
   in the placeholder slot from Spec 02.
8. Root `dev` script:
   `concurrently -n server,client -c yellow,cyan "npm run dev -w @church/server" "npm run dev -w @church/client"`.
   Root `build` script: `npm run build --workspaces --if-present`.

**Verify (this is the phase "done when")**

- With the server stopped, the page shows "Could not connect to server".
  Starting the server and pressing Retry shows "Connected".
- From the repo root, `npm run dev` starts both apps. Opening
  `http://localhost:5173` shows "Connected · room …", the browser console
  logs `joined room <roomId> <sessionId>`, and the server logs
  `client joined …`.
- Opening a second tab joins the **same** room (server shows `(2/50)`).
- Closing a tab logs `client left …` on the server.
- In development, `StrictMode` does not cause two joins per tab.
- `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` pass.

---

### Unit 0.6 — Continuous integration

**Boundary:** `.github/workflows`

**Tasks**

1. `.github/workflows/ci.yml`:
   - Triggers: `push` to any branch, `pull_request`
   - `ubuntu-latest`, `actions/checkout`, `actions/setup-node` with
     `node-version-file: .nvmrc` and npm cache
   - Steps: `npm ci` → `npm run typecheck` → `npm run lint` →
     `npm run format:check` → `npm test` → `npm run build`
2. CI must not need secrets or a `.env` file (defaults in the config modules
   cover it).

**Verify**

- Running the same commands locally in that order passes from a clean
  `npm ci`.
- If a GitHub remote exists, the workflow passes on push. If not, note in
  `progress-tracker.md` that CI hasn't run remotely yet. Committing and
  pushing only happen when the user asks.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** there are no client → server messages yet. Client env
  vars are validated with zod.
- **#3 No HTML injection:** no `dangerouslySetInnerHTML` anywhere.
- **#4 Shared constants:** the room name and default port come only from
  `@church/shared`.
- **#5 Networking boundary:** only `apps/client/src/net/` imports the
  Colyseus client SDK.
- **#9 No secrets in the client:** only `VITE_SERVER_URL` is exposed to the
  client. `.env` files are git-ignored.

Known, accepted gap for Phase 0: `ChurchRoom` has no `onAuth` (guest tokens
arrive in Phase 2). The server is for local development only until then.

## 8. Definition of done (whole Phase 0)

- [x] Specs 01 and 02 complete
- [x] Units 0.5 and 0.6 complete, each verified as described
- [x] Phase done-when: `npm run dev` → page connects → console logs
      `joined room`
- [x] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` all pass from a clean `npm ci`
- [x] No architecture invariant violated (§7 here, and §7 of Spec 02)
- [x] No console errors in the browser or server during the done-when check
- [x] `context/progress-tracker.md` updated: Phase 0 complete, completed
      units listed, decisions recorded (including any versions or tools that
      changed), Phase 2 `onAuth` gap noted in Session Notes, Next Up → Spec
      04 (Phase 1)
- [x] `context/architecture.md` updated where tools differ from the specs
      (TypeScript 6, Colyseus 0.18 + `@colyseus/sdk`, tsx/tsup)
- [ ] `docs/project-plan.md` Phase 0 checkboxes: propose ticking them to the
      user (protected file, so don't edit it silently)
- [ ] CI has run green on GitHub (needs a remote and a push, which happen
      only when the user asks)

## 9. As built

Differences from this spec, recorded in `progress-tracker.md` →
Architecture Decisions:

- **Client SDK is `@colyseus/sdk`, not `colyseus.js`:** `colyseus.js` stops at
  0.16, and `@colyseus/sdk` is the client for Colyseus 0.18. Invariant 5
  applies to `@colyseus/sdk`.
- `parseNetConfig` is exported from `net/config.ts` so tests can pass
  different envs.
- CI workflow exists but has not run remotely. There is no GitHub remote
  yet.

## 10. Open questions affecting this spec

None blocking. Product open questions in `progress-tracker.md` (name,
denomination, languages, age policy) don't affect Phase 0. The title
"Church Online" on the status screen is the working title and changes when
the name is decided.
