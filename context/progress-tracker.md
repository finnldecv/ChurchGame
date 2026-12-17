# Progress Tracker

Update this file after every meaningful implementation
change.

## Current Phase

- Phase 0 — Foundations: Complete (specs 01–03 in `context/feature-specs/`:
  `01-spec-monorepo-tooling.md`, `02-spec-client-server-shells.md`,
  `03-spec-connection-ci.md`). Remote CI not yet run.
  (phases are defined in `docs/project-plan.md` §5)

## Current Goal

- Scaffold the monorepo so that `npm run dev` starts the client and server,
  and the client connects and logs "joined room".

## Completed

- Project plan written (`docs/project-plan.md`).
- Context files filled in from the project plan.
- **Phase 0 — Foundations** (specs 01–03), all units verified:
  - Spec 01: 0.1 repo and workspace skeleton, `packages/shared` constants
  - Spec 01: 0.2 ESLint, Prettier, Vitest
  - Spec 02: 0.3 client shell (Vite + React + Tailwind v4 theme tokens)
  - Spec 02: 0.4 server shell (Express `/health`, empty `ChurchRoom`, room tests)
  - Spec 03: 0.5 client ↔ server connection (`joined room` logged, StrictMode-safe,
    Retry on failure, second tab joins the same room at `(2/50)`)
  - Spec 03: 0.6 GitHub Actions CI workflow
  - `typecheck`, `lint`, `format:check`, `test` (7 tests) and `build` pass
    from a clean `npm ci`.

## In Progress

- None. Phase 0 is complete.

## Next Up

1. Write the Phase 1 spec (`context/feature-specs/04-spec-single-player-prototype.md`).
   Phase 1 may also be split into several specs (05, 06, …).
2. Phase 1 — single-player prototype (grey-box church, character controller,
   camera, graphics presets).
3. Housekeeping: propose ticking the Phase 0 checkboxes in
   `docs/project-plan.md` (protected file, so not edited).

## Open Questions

- Final game name and branding?
- Denomination: non-denominational/ecumenical, or one tradition (Catholic,
  Protestant…)? This affects church design, rituals and content.
- Languages at launch: English only, Vietnamese only, or both? (Affects the
  profanity word lists and i18n setup.)
- Minimum age, and can guests use free-text chat or only preset phrases?
- Auth provider for Phase 6: Clerk or Supabase Auth?
- Livestream source for services: YouTube embed or self-hosted?
- Monetization: none, donations only, or cosmetic supporter items?
- Will partner churches be involved from the start (testers, moderators,
  content)?

## Architecture Decisions

- **React Three Fiber + Three.js for rendering:** most mature web 3D
  ecosystem, small bundles, and the 2D UI and 3D scene share one React
  codebase. Unity/Godot web exports were rejected for heavier downloads and
  weaker mobile-browser support.
- **Colyseus for multiplayer:** room-based model fits "one church instance =
  one room", with built-in state sync, matchmaking and reconnection, all in
  TypeScript.
- **Client-authoritative movement with server sanity checks:** this is a
  non-competitive social game, so this keeps server cost low and movement
  responsive. Seats, candles, chat, roles and bans stay server-authoritative.
- **Room capacity 50, auto-created instances:** keeps bandwidth and
  rendering cost within the performance budget on low-end phones.
- **npm workspaces monorepo with `packages/shared`:** message types, zod
  schemas and constants are defined once and used by both client and server.
- **PostgreSQL + Prisma:** relational data (users, requests, acks, reports)
  with typed queries and migrations.
- **Phase 0 tooling decisions (versions are those locked in `package-lock.json`):**
  - Node 24 LTS pinned in `.nvmrc` and `engines` (`>=24`); dev machine runs
    Node 26, which also works.
  - **TypeScript 6.0, not 7:** `typescript-eslint` supports `<6.1` only.
    Revisit when it supports TS 7.
  - **ESLint 10 with the core `no-restricted-exports` rule** (bans default
    exports) instead of `eslint-plugin-import`, which does not support ESLint
    10. Lint is `typescript-eslint` recommended, not type-aware.
  - **`@colyseus/sdk` instead of `colyseus.js`:** `colyseus.js` stops at
    0.16. `@colyseus/sdk` is the client for Colyseus 0.18. Invariant 5 (only
    `net/` imports the client SDK) applies to it.
  - **`@colyseus/core` + `@colyseus/ws-transport` + `@colyseus/schema`
    instead of the `colyseus` meta-package**, which pulls uWebSockets.js from
    a git URL. The spec allowed this package set.
  - `.prettierignore` also excludes `docs/` and `context/` (prose, and
    `docs/project-plan.md` is protected). Spec listed only `dist`,
    `coverage`, `package-lock.json`.
  - `vitest.config.ts` uses inline `projects` (no per-workspace config
    files). `parseNetConfig` is exported from `net/config.ts` so tests can
    pass different envs.
  - `index.html` has an inline empty favicon to avoid a console 404.
  - Spec decisions kept: npm workspaces, shared package as TS source, `tsx`
    + `tsup` for the server, Tailwind v4 `@theme`, self-hosted Nunito/Lora,
    `concurrently` for `dev`.
- **Guest-first identity:** guests get a signed token so they can play in one
  click. A later upgrade to a full account keeps their data.

## Session Notes

- `docs/project-plan.md` is the source of truth for phases, the performance
  budget, the safety plan and risks. The `context/` files are the working
  specs derived from it.
- **Security gap (accepted for Phase 0):** `ChurchRoom` has no `onAuth` yet
  (`TODO(phase-2)`). Guest tokens arrive in Phase 2. **Do not deploy the
  server publicly until then.**
- CI (`.github/workflows/ci.yml`) has not run remotely: no GitHub remote
  exists and nothing is committed yet. The repo was `git init`ed; committing
  and pushing happen only when the user asks.
- No `.env` files exist. Defaults in the config modules cover local dev; copy
  `.env.example` if you need to override.
- `npm install` blocks some install scripts (`esbuild`, `msgpackr-extract`).
  Everything works without them (prebuilt binaries / optional native speedup).
