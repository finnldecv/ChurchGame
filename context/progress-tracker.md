# Progress Tracker

Update this file after every meaningful implementation
change.

## Current Phase

- Phase 0 — Foundations: Complete (specs 01–03 in `context/feature-specs/`:
  `01-spec-monorepo-tooling.md`, `02-spec-client-server-shells.md`,
  `03-spec-connection-ci.md`). Remote CI not yet run.
- Phase 1 — Single-player prototype: in progress. Spec 04 (units 1.1–1.2)
  implemented. Specs 05–08 remain.
  (phases are defined in `docs/project-plan.md` §5)

## Current Goal

- Phase 1, Spec 05: grey-box church and colliders (units 1.3–1.4).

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

- **Phase 1 — Spec 04 Scene foundation & loading**, both units verified in the
  browser (sky, sun, ground, loading screen fade, status pill, no errors):
  - 1.1 R3F canvas, lighting, sky, ground (`game/GameCanvas.tsx`,
    `game/scenes/World.tsx`, `game/scenes/sceneConstants.ts`,
    `stores/sceneStore.ts`); `ConnectionStatus` is now a top-left HUD pill
  - 1.2 Loading screen (`ui/LoadingScreen.tsx`, `ui/loadingTips.ts`,
    `ui/loadingState.ts` + 4 tests)
  - `typecheck`, `lint`, `format:check`, `test` (11 tests) and `build` pass.
  - Client bundle: 388 kB gzip JS (1,390 kB raw), 5.3 kB gzip CSS. No assets
    added; fonts as before.
  - Not manually checked: 375 px layout of the loading screen, server-stopped
    scene, shadow look with a test box.

## In Progress

- None. Spec 04 is complete.

## Next Up

1. Phase 1 specs are written (`context/feature-specs/`): `04`–`08`. Spec 04
   is done. Continue with `05-spec-greybox-church.md` (units 1.3–1.4), then
   06, 07, 08 in order.
2. Phase 1 — single-player prototype (grey-box church, character controller,
   camera, graphics presets). Its "done when" is in Spec 08.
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
- **Phase 1 / Spec 04 decisions (pinned in `package-lock.json`):**
  - `three` 0.187, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9,
    `@types/three` 0.187 (R3F 9 / drei 10 support React 19).
  - Canvas uses `shadows="percentage"` because three removed
    `PCFSoftShadowMap` (R3F's default `shadows` warns).
  - Visibility rule extracted to `ui/loadingState.ts` (`isLoadingVisible`) for
    testing. The loading screen unmounts on `transitionend` after a 250 ms fade.
  - HUD container lives inside `ConnectionStatus` (not `App`) so the pill
    owns its `pointer-events` handling.
  - Connected label uses inverse text instead of the success green for
    contrast on the translucent pill over the bright sky.
  - Known console warning: `THREE.Clock deprecated`, emitted by R3F internals.
    Not fixable in app code. Revisit on R3F upgrade.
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
