# Church Online

A browser-based 3D social space where people visit a virtual church to pray, reflect and be with others. Walk around a peaceful church, chat with other visitors in real time, and (as the project grows) light candles, sit in the pews and join services. It runs in a modern browser with nothing to install.

> Working title. The project is in active development and has not had a public release.

## Design pillars

1. **Peaceful, not competitive.** No combat and no leaderboards.
2. **Together.** You can always see and interact with others who are there at the same time.
3. **Instant and light.** One-click guest play, a fast first load and graphics presets for weak devices.
4. **Safe.** Chat moderation, muting and blocking are core features, not afterthoughts.

## Status

| Phase | Scope                                                                    | State                               |
| ----- | ------------------------------------------------------------------------ | ----------------------------------- |
| 0–2   | Foundation, world, avatars, movement, presence, reconnect, room capacity | Done                                |
| 3     | Social layer: moderation, chat, speech bubbles, mute/block               | In progress (next: report a player) |

The full roadmap is in [docs/project-plan.md](docs/project-plan.md). Current progress is tracked in [context/progress-tracker.md](context/progress-tracker.md).

## Tech stack

- **Client:** Vite, React 19, Tailwind v4, React Three Fiber (Rapier physics, ecctrl), Zustand, Colyseus SDK
- **Server:** Colyseus 0.18 room plus Express (`/health`, `POST /api/guest`) in one process
- **Shared:** `@church/shared` holds message names, zod schemas, constants and world layout, used as TypeScript source by both apps
- **Tooling:** TypeScript (strict), Vitest, ESLint, Prettier, GitHub Actions CI

## Repository layout

```
apps/
  client/        Vite + React + R3F front end
  server/        Colyseus + Express back end
packages/
  shared/        Types, zod schemas and constants shared by both apps
context/         Architecture, code standards, UI context and numbered feature specs
docs/            Master project plan
```

## Getting started

### Prerequisites

- Node.js 24 or newer (see [.nvmrc](.nvmrc))
- npm

### Setup

```bash
npm install
cp apps/server/.env.example apps/server/.env
cp apps/client/.env.example apps/client/.env
```

Edit the `.env` files as needed. Never commit them.

### Run in development

```bash
npm run dev
```

This starts the server on http://localhost:2567 and the client on http://localhost:5173.

## Scripts

Run these from the repository root.

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm run dev`          | Runs the server and client together               |
| `npm test`             | Runs all Vitest projects (shared, client, server) |
| `npm run typecheck`    | Type-checks every workspace                       |
| `npm run lint`         | Runs ESLint                                       |
| `npm run format:check` | Checks formatting (`npm run format` fixes it)     |
| `npm run build`        | Builds the client (Vite) and the server (tsup)    |

CI runs typecheck, lint, format check, test and build, in that order, on every push.

To run one test file: `npx vitest run apps/server/src/rooms/ChurchRoom.chat.test.ts`.

## How it works

- **Rooms:** one room is one copy of the church, capped at 50 players. When it is full, another instance ("Hall 2", and so on) opens.
- **Movement:** the client is authoritative, and the server sanity-checks speed, bounds and message rate. Remote players are interpolated slightly behind real time to look smooth.
- **Guest play:** `POST /api/guest` issues a signed guest token, so no sign-up is needed.
- **Chat and safety:** every client message is validated with zod and rate limited. Chat text goes through a server-side word filter, and per-recipient delivery applies mute and block lists. Moderation word lists stay on the server and are never shipped to the browser.

For more detail see [context/architecture.md](context/architecture.md).

## Development workflow

Development is spec-driven. Features are built against the numbered specs in [context/feature-specs/](context/feature-specs/), one commit per spec. Read [context/ai-workflow-rules.md](context/ai-workflow-rules.md) and [context/code-standards.md](context/code-standards.md) before contributing. [CLAUDE.md](CLAUDE.md) gives the same guidance condensed for AI coding assistants.

## License

No license has been chosen yet. All rights reserved until one is added.
