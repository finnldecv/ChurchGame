# Feature Spec 01 — Foundations (Phase 0)

| | |
|---|---|
| **Phase** | 0 — Foundations (`docs/project-plan.md` §5) |
| **Estimate** | ≈ 1 week |
| **Status** | Complete (see progress-tracker.md for decisions that differ from this spec) |
| **Depends on** | Nothing (first spec) |
| **Blocks** | Spec 02 — Single-player prototype (Phase 1) |

## 1. Goal

An empty monorepo that installs, typechecks, lints, tests and builds, and
runs the client and server together. The client must connect to the server
and join a `ChurchRoom`.

**Phase done when:** `npm run dev` starts both apps, the browser page opens,
the client connects to the server, and the browser console logs
`joined room`.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — product scope
- `context/architecture.md` — stack, system boundaries, invariants
- `context/code-standards.md` — TypeScript, React, Colyseus, styling,
  API, file organization rules
- `context/ui-context.md` — color tokens, fonts, radius
- `context/ai-workflow-rules.md` — unit scoping and the "before moving on"
  checklist
- `docs/project-plan.md` §4.2 (repository layout), §5 Phase 0

## 3. Scope

### In scope

- git repository, npm workspaces monorepo: `apps/client`, `apps/server`,
  `packages/shared`
- Shared strict TypeScript configuration
- ESLint, Prettier and Vitest set up for all workspaces
- Root scripts: `dev`, `build`, `typecheck`, `lint`, `format`, `test`
- Vite + React + Tailwind client showing a minimal themed status screen
- Express + Colyseus server with a `/health` route and an empty
  `ChurchRoom`
- Client connection to `ChurchRoom` through `apps/client/src/net/`
- GitHub Actions CI: install, typecheck, lint, test, build

Already done (Phase 0 checklist item "Fill in the files in `context/`"):
the context files are filled in. No work needed.

### Out of scope (later specs)

- Any 3D: R3F canvas, Rapier, ecctrl, models (Phase 1)
- Player state, movement messages, name tags (Phase 2)
- Guest tokens and `onAuth` (Phase 2)
- Prisma / PostgreSQL (Phase 4)
- Chat, moderation and any client → server messages (Phase 3+)
- Docker, deployment, production hosting (Phase 8)
- UI component library primitives (`Button`, `Modal`, …). Create them when
  a feature first needs them.

## 4. Technical decisions for this phase

| Decision | Choice | Why |
|---|---|---|
| Node version | Current **active LTS** (24.x at time of writing), pinned in `.nvmrc` and `engines` | One runtime for local dev and CI |
| Package manager | **npm** workspaces | Matches `docs/project-plan.md` §4.2. No extra tool to install. |
| Package names | `@church/client`, `@church/server`, `@church/shared` | `code-standards.md` imports from `@church/shared` |
| Dependency versions | Latest stable at install time. Exact versions are locked by `package-lock.json`. | Avoids pinning outdated versions in a spec |
| How `@church/shared` is consumed | Exported as **TypeScript source** (`"exports": { ".": "./src/index.ts" }`). Vite compiles it for the client. `tsx` runs it in server dev. `tsup` bundles it into the server build (`noExternal: ["@church/shared"]`). | No separate build/watch step for the shared package |
| Server dev runner | `tsx watch src/index.ts` | Fast TS execution with reload |
| Server build | `tsup` → `apps/server/dist/index.js`, started with `node dist/index.js` | Single bundled file. Includes the shared package. |
| Colyseus schema decorators | Server `tsconfig` sets `experimentalDecorators: true` and `useDefineForClassFields: false` | Required by `@colyseus/schema` decorators |
| Tailwind | **Tailwind CSS v4** with the Vite plugin. Tokens mapped in CSS via `@theme`. | CSS-first config. Tokens live in one CSS file. |
| Fonts | `@fontsource/nunito`, `@fontsource/lora`, self-hosted through the bundle | No third-party font requests. Both support Vietnamese. |
| Running both apps | `concurrently` in the root `dev` script, with labeled output | npm workspaces cannot run scripts in parallel |
| Lint config | ESLint flat config (`eslint.config.js`) with `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` and `eslint-config-prettier` | Standard current setup |
| Tests | Vitest at the root (`vitest.config.ts` with `projects` for each workspace) and `@colyseus/testing` for rooms | Matches `code-standards.md` Testing |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Target file tree after Phase 0

Only these files are created. Folders from `architecture.md` that have no
code yet (`game/`, `settings/`, `api/`, `services/`, `prisma/`,
`assets-src/`) are **not** created in this phase.

```
ChurchGame/
├─ .github/workflows/ci.yml
├─ .gitattributes
├─ .gitignore
├─ .nvmrc
├─ .prettierrc.json
├─ .prettierignore
├─ eslint.config.js
├─ package.json                 # workspaces + root scripts
├─ package-lock.json
├─ tsconfig.base.json
├─ vitest.config.ts
├─ apps/
│  ├─ client/
│  │  ├─ .env.example
│  │  ├─ index.html
│  │  ├─ package.json
│  │  ├─ tsconfig.json
│  │  ├─ vite.config.ts
│  │  └─ src/
│  │     ├─ main.tsx
│  │     ├─ App.tsx
│  │     ├─ styles/theme.css
│  │     ├─ net/config.ts
│  │     ├─ net/config.test.ts
│  │     ├─ net/connection.ts
│  │     ├─ stores/connectionStore.ts
│  │     └─ ui/ConnectionStatus.tsx
│  └─ server/
│     ├─ .env.example
│     ├─ package.json
│     ├─ tsconfig.json
│     ├─ tsup.config.ts
│     └─ src/
│        ├─ index.ts
│        ├─ config.ts
│        ├─ app.ts
│        └─ rooms/
│           ├─ ChurchRoom.ts
│           ├─ ChurchRoom.test.ts
│           └─ schema/ChurchState.ts
├─ packages/
│  └─ shared/
│     ├─ package.json
│     ├─ tsconfig.json
│     └─ src/
│        ├─ index.ts
│        ├─ constants.ts
│        └─ constants.test.ts
├─ context/ …                  # existing
└─ docs/ …                     # existing
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

---

### Unit 0.1 — Repository & workspace skeleton

**Boundary:** repo root, `packages/shared`

**Tasks**

1. `git init`. Add `.gitignore` (`node_modules/`, `dist/`, `.env`,
   `.env.*` except `.env.example`, `coverage/`, `*.log`, `.DS_Store`,
   `.vite/`). Add `.gitattributes` with `* text=auto eol=lf` (the main dev
   machine is Windows).
2. `.nvmrc` with the active LTS major version.
3. Root `package.json`: `"private": true`, `"type": "module"`,
   `"workspaces": ["apps/*", "packages/*"]`, `"engines": { "node": ">=<LTS major>" }`.
4. `tsconfig.base.json` with at least:
   `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`,
   `noFallthroughCasesInSwitch`, `exactOptionalPropertyTypes: false`,
   `isolatedModules`, `verbatimModuleSyntax`, `skipLibCheck`,
   `target: ES2022`, `module: ESNext`, `moduleResolution: Bundler`,
   `resolveJsonModule`, `esModuleInterop`.
5. `packages/shared`:
   - `package.json`: name `@church/shared`, `"type": "module"`, exports
     `./src/index.ts`, `typecheck` script (`tsc --noEmit`).
   - `src/constants.ts` exports, as `const` values:
     - `ROOM_NAME = "church"`
     - `MAX_PLAYERS_PER_ROOM = 50`
     - `DEFAULT_SERVER_PORT = 2567`
     - `HEALTH_PATH = "/health"`
   - `src/index.ts` re-exports from `constants.ts`.
6. Placeholder `package.json` files for `apps/client` and `apps/server`
   (names `@church/client`, `@church/server`) so the workspaces resolve.
7. Root script `typecheck`: `npm run typecheck --workspaces --if-present`.

**Verify**

- `npm install` succeeds and creates one root `package-lock.json`.
- `npm run typecheck` passes.
- `git status` shows no `node_modules/`.

---

### Unit 0.2 — Lint, format and test tooling

**Boundary:** repo root tooling

**Tasks**

1. `eslint.config.js` (flat config):
   - `typescript-eslint` recommended (type-aware where practical)
   - `@typescript-eslint/no-explicit-any: "error"`
   - `@typescript-eslint/consistent-type-imports: "error"`
   - `no-restricted-syntax` banning `TSEnumDeclaration` (code standards:
     no `enum`)
   - `import/no-default-export`, or an equivalent rule, with overrides for
     config files that need default exports (`vite.config.ts`,
     `tsup.config.ts`, `vitest.config.ts`, `eslint.config.js`)
   - React hooks + react-refresh rules scoped to `apps/client/**`
   - `eslint-config-prettier` last
   - Ignore `dist/`, `coverage/`, `node_modules/`
2. `.prettierrc.json`: `{ "singleQuote": false, "semi": true, "trailingComma": "all", "printWidth": 100 }`.
   Add `.prettierignore` (`dist`, `coverage`, `package-lock.json`).
3. `vitest.config.ts` at the root with one project per workspace.
4. `packages/shared/src/constants.test.ts`: asserts `ROOM_NAME` is a
   non-empty string, and that `MAX_PLAYERS_PER_ROOM` is 50 and
   `DEFAULT_SERVER_PORT` is 2567.
5. Root scripts:
   - `lint`: `eslint .`
   - `format`: `prettier --write .`
   - `format:check`: `prettier --check .`
   - `test`: `vitest run`

**Verify**

- `npm run lint`, `npm run format:check` and `npm test` pass.
- Temporarily adding `const x: any = 1` to a shared file makes `npm run lint`
  fail. Remove it afterwards.

---

### Unit 0.3 — Client shell (Vite + React + Tailwind)

**Boundary:** `apps/client` (UI only, no networking yet)

**Tasks**

1. `apps/client/package.json`: dependencies `react`, `react-dom`,
   `@church/shared` (`"*"` workspace link), `zustand`, `zod`,
   `@fontsource/nunito`, `@fontsource/lora`. Dev dependencies: `vite`,
   `@vitejs/plugin-react`, `tailwindcss`, `@tailwindcss/vite`,
   `@types/react`, `@types/react-dom`, `typescript`.
   Scripts: `dev` (`vite`), `build` (`tsc --noEmit && vite build`),
   `preview`, `typecheck` (`tsc --noEmit`).
2. `tsconfig.json` extends the base, adds `"jsx": "react-jsx"` and
   `"lib": ["ES2022", "DOM", "DOM.Iterable"]` and Vite client types.
3. `vite.config.ts` with the React and Tailwind plugins. Dev server port
   `5173`.
4. `src/styles/theme.css`:
   - `@import "tailwindcss";`
   - `:root` defines **every** color token from `ui-context.md` → Colors,
     with exactly those names and values, plus `--font-sans` (Nunito),
     `--font-serif` (Lora), `--font-mono` (JetBrains Mono, system mono
     fallback; no package needed yet).
   - `@theme` maps them to Tailwind utilities, e.g.
     `--color-bg-base: var(--bg-base);`, `--color-text-primary: var(--text-primary);`,
     `--color-accent-primary: var(--accent-primary);`, `--font-serif: …`.
     Every color token gets a mapping.
   - `html, body, #root { height: 100%; margin: 0; }`
5. `src/main.tsx`: imports the fonts (weights 400/600/700) and `theme.css`,
   then renders `<App />` in `StrictMode`.
6. `src/App.tsx` (named export `App`): full-viewport screen with
   `bg-bg-base`, centered content:
   - Title "Church Online" in `font-serif`, `text-text-inverse`
   - Subtitle "Foundations build" in `text-text-muted`
   - A placeholder slot where `<ConnectionStatus />` goes in Unit 0.5
7. No hardcoded hex values in components. Colors only via the Tailwind
   token utilities.

**Verify**

- `npm run dev -w @church/client` serves `http://localhost:5173` and shows
  the dark warm screen with the serif title.
- DevTools shows the CSS variables from `ui-context.md` on `:root`.
- `npm run build -w @church/client`, `npm run typecheck` and
  `npm run lint` pass.

---

### Unit 0.4 — Server shell (Express + Colyseus + empty ChurchRoom)

**Boundary:** `apps/server`

**Tasks**

1. `apps/server/package.json`: dependencies `colyseus` (or the current
   official package set: `@colyseus/core`, `@colyseus/ws-transport`,
   `@colyseus/schema`, following the official quickstart), `express`,
   `cors`, `zod`, `dotenv`, `@church/shared`. Dev dependencies: `tsx`,
   `tsup`, `@colyseus/testing`, `@types/express`, `@types/cors`,
   `typescript`.
   Scripts: `dev` (`tsx watch src/index.ts`), `build` (`tsup`),
   `start` (`node dist/index.js`), `typecheck` (`tsc --noEmit`).
2. `tsconfig.json` extends the base and adds `experimentalDecorators: true`,
   `useDefineForClassFields: false` and Node types.
3. `tsup.config.ts`: entry `src/index.ts`, format `esm`, target `node<LTS>`,
   `noExternal: ["@church/shared"]`, clean `dist/`.
4. `src/config.ts`: loads `.env` with `dotenv`, then **validates env with
   zod** (code standards: validate env vars at the boundary):
   - `PORT`: coerced number, default `DEFAULT_SERVER_PORT`
   - `CLIENT_ORIGIN`: URL string, default `http://localhost:5173`
   - `NODE_ENV`: `"development" | "test" | "production"`, default
     `"development"`
   On invalid env, print which variable is wrong and exit with code 1.
   Export a typed `config` object.
5. `.env.example` lists `PORT=2567` and
   `CLIENT_ORIGIN=http://localhost:5173`. Do not create `.env`
   (protected file; the user creates it).
6. `src/app.ts`: creates the Express app with `cors({ origin: config.CLIENT_ORIGIN })`
   and `express.json()`, and registers
   `GET HEALTH_PATH` → `200 { "data": { "status": "ok" } }` (the API
   response shape from `code-standards.md`). Unknown routes return
   `404 { "error": { "code": "NOT_FOUND", "message": "Route not found" } }`.
7. `src/rooms/schema/ChurchState.ts`: `ChurchState extends Schema` with **no
   fields yet**. A comment says that players, candles and seats are added in
   Phase 2/4 as described in `architecture.md`.
8. `src/rooms/ChurchRoom.ts`: `ChurchRoom extends Room<ChurchState>`:
   - `maxClients = MAX_PLAYERS_PER_ROOM`
   - `onCreate`: set state to a new `ChurchState`, log `room created <roomId>`
   - `onJoin`: log `client joined <sessionId> (<clients>/<max>)`
   - `onLeave`: log `client left <sessionId>`
   - `onDispose`: log `room disposed <roomId>`
   - **No `onMessage` handlers** (no message types exist yet).
   - **No `onAuth` yet.** It arrives with guest tokens in Phase 2. Add a
     `// TODO(phase-2): onAuth with guest token` comment. Until then the
     server must not be deployed publicly (record this in
     `progress-tracker.md` Session Notes).
9. `src/index.ts`: creates the HTTP server from the Express app, attaches
   the Colyseus server with the WebSocket transport, defines
   `ROOM_NAME` → `ChurchRoom`, and listens on `config.PORT`. Logs
   `server listening on :<port>`. Handles `SIGINT`/`SIGTERM` with graceful
   shutdown.
10. `src/rooms/ChurchRoom.test.ts` using `@colyseus/testing`:
    - a client can join `ROOM_NAME` and the room's client count becomes 1
    - after the client leaves, the count goes back to 0
    - `maxClients` equals `MAX_PLAYERS_PER_ROOM`

**Verify**

- `npm run dev -w @church/server` logs `server listening on :2567`.
- `curl http://localhost:2567/health` → `{"data":{"status":"ok"}}`.
- `curl http://localhost:2567/nope` → 404 with the error shape.
- `PORT=abc npm run dev -w @church/server` exits with a clear env error.
- `npm test` passes (including the room tests).
- `npm run build -w @church/server` then `npm start -w @church/server`
  runs from `dist/` (this proves `@church/shared` is bundled).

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
   `disconnectFromChurch()` on unmount, and renders `<ConnectionStatus />`.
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

## 7. Invariants that apply in this phase

From `architecture.md`. They must hold after every unit:

- **#1 Validation:** there are no client → server messages yet. Env vars
  (server and client) are validated with zod.
- **#3 No HTML injection:** no `dangerouslySetInnerHTML` anywhere.
- **#4 Shared constants:** the room name, max players, default port and
  health path come only from `@church/shared`. No string literal `"church"`
  or number `2567`/`50` for these in the apps (tests import the constants
  too).
- **#5 Networking boundary:** only `apps/client/src/net/` imports
  `colyseus.js`.
- **#9 No secrets in the client:** only `VITE_SERVER_URL` is exposed to the
  client. `.env` files are git-ignored.

Known, accepted gap for Phase 0: `ChurchRoom` has no `onAuth` (guest tokens
arrive in Phase 2). The server is for local development only until then.

## 8. Definition of done (whole phase)

- [ ] Units 0.1 – 0.6 complete, each verified as described
- [ ] Phase done-when: `npm run dev` → page connects → console logs
      `joined room`
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` all pass from a clean `npm ci`
- [ ] No architecture invariant violated (§7)
- [ ] No console errors in the browser or server during the done-when check
- [ ] `context/progress-tracker.md` updated: Phase 0 complete, completed
      units listed, decisions from §4 recorded (including any versions or
      tools that changed), Phase 2 `onAuth` gap noted in Session Notes,
      Next Up → Spec 02 (Phase 1)
- [ ] `context/architecture.md` updated if any tool or boundary differs
      from this spec (e.g. shared package consumption, tsup)
- [ ] `docs/project-plan.md` Phase 0 checkboxes: propose ticking them to the
      user (protected file, so don't edit it silently)

## 9. Open questions affecting this spec

None blocking. Product open questions in `progress-tracker.md` (name,
denomination, languages, age policy) don't affect Phase 0. The title
"Church Online" on the status screen is the working title and changes when
the name is decided.
