# Feature Spec 02 — Client & Server Shells (Phase 0, part 2 of 3)

| | |
|---|---|
| **Phase** | 0 — Foundations (`docs/project-plan.md` §5) |
| **Units** | 0.3 Client shell, 0.4 Server shell |
| **Estimate** | ≈ 2 days |
| **Status** | Complete (see §9 As built) |
| **Depends on** | Spec 01 — Monorepo & tooling |
| **Blocks** | Spec 03 — Connection & CI |

Phase 0 is split into three specs:

1. Spec 01 — Monorepo & tooling: units 0.1–0.2
2. **Spec 02 — Client & server shells** (this spec): units 0.3–0.4
3. Spec 03 — Connection & CI: units 0.5–0.6. This holds the phase
   "done when" and the phase definition of done.

## 1. Goal

Two runnable apps that don't talk to each other yet:

- a Vite + React + Tailwind client that shows a themed status screen
- an Express + Colyseus server with a `/health` route and an empty
  `ChurchRoom`

**Done when:** each app runs and builds on its own. The client shows the
themed screen, the server answers `/health`, and the room tests pass.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — stack, system boundaries, invariants
- `context/code-standards.md` — React, Colyseus, styling, API and data rules
- `context/ui-context.md` — color tokens, fonts, radius
- `context/ai-workflow-rules.md` — unit scoping and the "before moving on"
  checklist
- `docs/project-plan.md` §4.2 (repository layout), §5 Phase 0

## 3. Scope

### In scope

- Vite + React + Tailwind client showing a minimal themed status screen
- Express + Colyseus server with a `/health` route and an empty
  `ChurchRoom`
- Env validation with zod on the server
- Room tests with `@colyseus/testing`

### Out of scope

- Client ↔ server connection, connection store/UI, root `dev`/`build`
  scripts, CI (Spec 03)
- Any 3D: R3F canvas, Rapier, ecctrl, models (Phase 1)
- Player state, messages, name tags, guest tokens and `onAuth` (Phase 2)
- Prisma / PostgreSQL (Phase 4)
- Docker, deployment, production hosting (Phase 8)
- UI component library primitives (`Button`, `Modal`, …). Create them when
  a feature first needs them.

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| How `@church/shared` is consumed | Vite compiles the TS source for the client. `tsx` runs it in server dev. `tsup` bundles it into the server build (`noExternal: ["@church/shared"]`). | No separate build/watch step for the shared package |
| Server dev runner | `tsx watch src/index.ts` | Fast TS execution with reload |
| Server build | `tsup` → `apps/server/dist/index.js`, started with `node dist/index.js` | Single bundled file. Includes the shared package. |
| Colyseus schema decorators | Server `tsconfig` sets `experimentalDecorators: true` and `useDefineForClassFields: false` | Required by `@colyseus/schema` decorators |
| Tailwind | **Tailwind CSS v4** with the Vite plugin. Tokens mapped in CSS via `@theme`. | CSS-first config. Tokens live in one CSS file. |
| Fonts | `@fontsource/nunito`, `@fontsource/lora`, self-hosted through the bundle | No third-party font requests. Both support Vietnamese. |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created by this spec

Folders from `architecture.md` that have no code yet (`game/`,
`settings/`, `net/`, `stores/`, `api/`, `services/`, `prisma/`,
`assets-src/`) are **not** created here.

```
apps/
├─ client/
│  ├─ index.html
│  ├─ package.json
│  ├─ tsconfig.json
│  ├─ vite.config.ts
│  └─ src/
│     ├─ main.tsx
│     ├─ App.tsx
│     └─ styles/theme.css
└─ server/
   ├─ .env.example
   ├─ package.json
   ├─ tsconfig.json
   ├─ tsup.config.ts
   └─ src/
      ├─ index.ts
      ├─ config.ts
      ├─ app.ts
      └─ rooms/
         ├─ ChurchRoom.ts
         ├─ ChurchRoom.test.ts
         └─ schema/ChurchState.ts
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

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
   - A placeholder slot where `<ConnectionStatus />` goes in Spec 03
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

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** there are no client → server messages yet. Server env
  vars are validated with zod.
- **#3 No HTML injection:** no `dangerouslySetInnerHTML` anywhere.
- **#4 Shared constants:** the room name, max players, default port and
  health path come only from `@church/shared`. No string literal `"church"`
  or number `2567`/`50` for these in the apps (tests import the constants
  too).
- **#9 No secrets in the client:** `.env` files are git-ignored.

Known, accepted gap: `ChurchRoom` has no `onAuth` (guest tokens arrive in
Phase 2). The server is for local development only until then.

## 8. Definition of done

- [x] Units 0.3 and 0.4 complete, each verified as described
- [x] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and both app builds pass
- [x] No architecture invariant violated (§7)
- [x] `context/progress-tracker.md` updated with completed units, decisions
      that changed, and the Phase 2 `onAuth` gap in Session Notes

## 9. As built

Differences from this spec, recorded in `progress-tracker.md` →
Architecture Decisions:

- **Server uses `@colyseus/core` + `@colyseus/ws-transport` +
  `@colyseus/schema` (Colyseus 0.18)** instead of the `colyseus`
  meta-package, which pulls uWebSockets.js from a git URL. Task 1 allowed
  this package set.
- `index.html` has an inline empty favicon to avoid a console 404.
