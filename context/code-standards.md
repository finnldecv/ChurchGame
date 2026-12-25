# Code Standards

## General

- Keep modules small and single-purpose. One component, room or service per
  file.
- Fix root causes, do not layer workarounds.
- Do not mix unrelated concerns in one component, room handler or route
  (e.g. rendering and networking, or chat and candle logic).
- Respect the system boundaries in `architecture.md`. Only `net/` talks to
  the server, and `game/` contains 3D only.
- Prefer clear names over comments. Comment *why*, not *what*.
- No dead code, commented-out blocks or unused exports.

## TypeScript

- Strict mode is required in every package (`"strict": true`,
  `noUncheckedIndexedAccess`).
- Avoid `any`. Use explicit interfaces, zod-inferred types (`z.infer`) or
  `unknown` + narrowing.
- Validate unknown external input (WebSocket messages, REST bodies,
  localStorage, env vars) at the boundary with zod before trusting it.
- Import shared types, message names and constants from `@church/shared`.
  Never redefine them locally.
- Use `const` objects with `as const` or string literal unions instead of
  `enum`.
- Use named exports. Default exports only where a tool requires them.

## React & React Three Fiber (client)

- Function components and hooks only.
- Never call `setState` or Zustand `set` inside `useFrame`. Mutate refs for
  per-frame updates, and read store values with `getState()` inside
  `useFrame`.
- Do not create objects (`new Vector3()`, materials, geometries) inside
  `useFrame` or render bodies. Reuse module-level or `useMemo` instances.
- Load models with drei `useGLTF` and preload them. Reuse geometries and
  materials. Use `<Instances>` for repeated props (pews, lanterns, candles,
  trees).
- Every visual feature must respect the active graphics preset (shadows,
  pixel ratio, post-processing, draw distance).
- Interactables share one interaction component/hook (proximity check →
  prompt → send message through `net/`). Don't write one-off interaction
  logic.
- Zustand: one store per concern (settings, chat, player, connection). Use
  selectors to avoid re-renders.
- Dispose of anything created manually (textures, render targets) on unmount.
- Code that must react over time but is not a render concern (audio, periodic checks) runs on a timer
  in a `useEffect` and reads stores with `getState()`; it writes no store and is cleared on unmount.
  Sound lives in `game/audio/` behind one engine object that never throws into React (Spec 28).

## Colyseus (server rooms)

- Room state is defined with `@colyseus/schema` classes in
  `rooms/schema/`. Keep it minimal: only what clients need to render.
- Every `onMessage` handler: validate with the shared zod schema → check the
  rate limit → call a service → update state or broadcast. Handlers stay
  thin.
- Never trust client positions blindly. Clamp speed and check map bounds.
- Use `onAuth` for token verification and ban checks. Do not authenticate in
  `onJoin`.
- Persist through services (Prisma), never directly from room handlers.
- Use `this.clock` for room timers (candle expiry, autosave). Do not use bare
  `setInterval`.

## Styling

- Use the CSS custom property tokens from `ui-context.md`, exposed as Tailwind
  theme colors. No hardcoded hex values in components.
- Follow the border radius scale in `ui-context.md`.
- UI over the canvas uses `pointer-events: none` on its containers and
  `pointer-events: auto` only on interactive elements, so the game stays
  clickable.
- Every interactive element has a touch target of at least 44×44 px on
  mobile.
- Mobile-first responsive layouts. Test at 375 px width.

## API Routes

- Validate and parse request input with zod before any logic runs.
- Enforce auth, ban status, role and ownership before any mutation.
- Return consistent response shapes: `{ data }` on success, and
  `{ error: { code, message } }` with an appropriate HTTP status on failure.
- Rate limit every write endpoint.
- Keep route handlers focused on one responsibility and put domain logic in
  `services/`.

## Data and Storage

- Long-lived data belongs in PostgreSQL via Prisma. Live positions belong only
  in room state.
- All schema changes go through Prisma migrations. Never edit the database by
  hand.
- Store timestamps in UTC. Use `expiresAt` columns for time-limited data
  (candles) rather than computing expiry in several places.
- Binary assets (models, textures, audio) live in `public/assets/` / CDN,
  never in the database.
- Store user-written text as plain text and escape it when rendering.
- Never log user-written text (chat messages, names in reports, excerpts). Log ids, counts and
  reasons only. The chat history kept for report excerpts is memory only and is never logged.
- Anything read from localStorage is untrusted: parse it with zod at the boundary, check each
  field on its own when a stale value should not discard the rest, never throw, and treat a
  failed write as non-fatal (warn once and carry on).
- A row that refers to a player has a foreign key to `User`: call `ensureUser` in the service before
  writing it (database tests make their users first, `testDb.users`). Give a database lookup that a join
  or request waits for a timeout: the pool has none.
- Seed data (verses, test users) lives in `prisma/seed.ts`. `npm run db:seed` generates the Prisma client first, so it
  works in a fresh clone after `db:deploy`.

## 3D Assets

- Source files live in `assets-src/`. Shipped files are produced only by the
  asset pipeline script (`npm run assets:build`, gltf-transform: Draco + KTX2 + resize).
  Never edit `public/assets/**` by hand. `npm run assets:check` enforces the budget
  and runs in CI. How to run it and install `toktx`: `tools/asset-pipeline/README.md`.
- Export to `assets-src/export/<class>/<name>.glb` (class: `area`, `prop`, `decor`,
  `avatar`, `fx`); the name starts with its class, e.g. `prop-pew.glb`.
- File names in kebab-case, e.g. `pew-wood.glb`, `candle-stand.glb`.
- Avatars ≤ 5k triangles, one material, 512² atlas. Props should share
  texture atlases where possible.
- Collision meshes are simplified separate meshes (named `*_collider`), not
  the render mesh.

## Testing

- Unit tests (Vitest) for shared validation, moderation, seat assignment and
  candle expiry logic.
- Room tests with `@colyseus/testing` for every new message type.
- Test files sit next to the code: `thing.ts` → `thing.test.ts`.

## File Organization

- `apps/client/src/game/` — 3D scene components (`scenes/`, `player/`,
  `remote/`, `interactables/`, `effects/`)
- `apps/client/src/ui/` — 2D React UI (`hud/`, `chat/`, `modals/`,
  `components/` for reusable primitives)
- `apps/client/src/net/` — Colyseus client, REST client, interpolation
- `apps/client/src/stores/` — Zustand stores
- `apps/client/src/settings/` — Graphics presets, input bindings, audio
  settings
- `apps/client/public/assets/` — Compressed shipped models, textures, audio
- `apps/server/src/rooms/` — Colyseus rooms and `schema/`
- `apps/server/src/api/` — Express routes
- `apps/server/src/services/` — Domain logic (moderation, candles,
  prayer wall, verses, users)
- `apps/server/prisma/` — Prisma schema, migrations, seed
- `packages/shared/src/` — Messages, zod schemas, types, constants
- `assets-src/` — Blender sources and raw assets (not shipped)
