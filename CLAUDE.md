# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Church Online: a browser-based 3D social space (virtual church) with real-time multiplayer. npm-workspaces monorepo, Node >= 24 (`.nvmrc`), TypeScript strict.

- `apps/client` — Vite + React 19 + Tailwind v4 + React Three Fiber (rapier, ecctrl), Zustand stores, Colyseus SDK
- `apps/server` — Colyseus 0.18 room (`ChurchRoom`) + Express (`/health`, `POST /api/guest`) in one process
- `packages/shared` (`@church/shared`) — message names, zod schemas, constants, world layout; consumed as TS source by both apps

## Commands

Run from the repo root:

```
npm run dev            # server (node --watch, :2567) + client (vite, :5173) via concurrently
npm test               # vitest run (all three projects: shared, client, server)
npm run typecheck      # tsc --noEmit in each workspace
npm run lint           # eslint .
npm run format:check   # prettier (npm run format to fix)
npm run build          # client: tsc + vite build; server: tsup
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint, format:check, test, build in that order. Run all of them before calling work done.

Tests never use `DATABASE_URL` (`apps/server/src/testSetup.ts`): database tests run only when `TEST_DATABASE_URL` is set in the shell, to a database of its own, and are skipped otherwise. In CI it is required. Setup steps are in `apps/server/.env.example`.

Single test: `npx vitest run apps/server/src/rooms/ChurchRoom.chat.test.ts`, or add `-t "name"`, or `--project server`. Tests sit next to the code (`thing.ts` → `thing.test.ts`). Room tests use `@colyseus/testing`.

Env: copy `apps/server/.env.example` / `apps/client/.env.example`. Never read or commit `.env*` secrets.

## Spec-driven workflow (read before building features)

Development follows `context/`: `project-overview.md`, `architecture.md`, `code-standards.md`, `ui-context.md`, `progress-tracker.md`, `ai-workflow-rules.md`, and numbered specs in `context/feature-specs/` (01–21; the commit history is one commit per spec). Key rules from `ai-workflow-rules.md`:

- Implement against the spec; don't invent product behavior or religious content. Missing requirements go into `progress-tracker.md` as open questions.
- Networked features are built in this order: shared message/schema → server handler + test → client `net/` → UI/3D. Keep one feature unit per step.
- Update the relevant context file (`architecture.md`, `progress-tracker.md`, etc.) when implementation changes.
- `docs/project-plan.md` is the protected master plan: propose changes, don't edit silently. Also don't hand-edit `apps/server/prisma/migrations/**`, `apps/client/public/assets/**` or `assets-src/**` (Prisma, assets and DB are planned, not yet present).

Current status: Phases 0–2 done in code, Phase 3 (social layer: moderation, chat, mute/block) in progress; Spec 20 (avatar creator) is implemented; next is Spec 21 (avatar persistence and phase verification).

## Architecture (big picture)

**Boundaries (enforced by convention, see `context/architecture.md`):**

- Only `apps/client/src/net/` opens network connections; `game/` (3D, inside the R3F Canvas) and `ui/` (2D React over the canvas) read Zustand stores in `stores/` and call `net/` helpers. `ui/` has no Three.js objects.
- Message names, payload types, zod schemas and constants live only in `packages/shared`. Every client → server message is zod-validated and rate limited before any logic. Handlers in `ChurchRoom` stay thin: validate → rate limit → call a service → update state/send.
- Server logic lives in `apps/server/src/services/` (moderation, chat delivery, block lists, movement validation, rate limiting, guest tokens); `rooms/schema/` holds `@colyseus/schema` state.

**Networking model:**

- Room = one copy of the church (cap 50); overflow opens "Hall N" instances.
- Movement is client-authoritative with server sanity checks (`movementValidator.ts`: speed, bounds, rate); a rejected move yields `positionCorrection`. The server does **no wall collision**; don't add server physics. Remote players are interpolated ~100 ms behind (`net/interpolation.ts`).
- Interactions (chat, and later sit/candles/emotes/reports) are server-authoritative.
- Auth: `POST /api/guest` issues an HMAC-signed guest token (stored in localStorage `church.guestToken`, secret `GUEST_TOKEN_SECRET`); verified in `ChurchRoom.onAuth` (also where display names are moderated). No database exists yet; guests have no DB row.
- Chat flow: `chat` → zod → `moderation/chatGuard.checkChat` → `filterText` (masks, never refuses) → `chatDelivery.deliverChat`, which sends per-recipient so mute/block filtering applies. Mute/block: client sends its whole `blockList` (replaces server copy), keyed by pseudonymous `userKey`; the server only sends `hiddenPlayers` ids and never reveals who blocked whom.
- Moderation word lists in `services/moderation/wordlists/` are server-only (never in the client bundle); `MODERATION_LANGUAGES` must each have a list file or the server refuses to start.

**Client performance rules** (`context/code-standards.md`): no `setState`/Zustand `set` or object allocation inside `useFrame` (mutate refs, use `getState()`); respect the active graphics preset (`settings/graphicsPresets.ts`); use `<Instances>` for repeated props. Styling uses theme tokens from `ui-context.md` (no hardcoded hex); UI containers over the canvas are `pointer-events: none` with `auto` only on interactive elements.

**Other invariants:** user text is never rendered as HTML; all user-written text goes through moderation before broadcast/storage; use `this.clock` (not `setInterval`) for room timers; prefer string-literal unions / `as const` over `enum`; named exports only.
