# Feature Spec 01 — Monorepo & Tooling (Phase 0, part 1 of 3)

| | |
|---|---|
| **Phase** | 0 — Foundations (`docs/project-plan.md` §5) |
| **Units** | 0.1 Repository & workspace skeleton, 0.2 Lint, format and test tooling |
| **Estimate** | ≈ 2 days |
| **Status** | Complete (see §8 As built) |
| **Depends on** | Nothing (first spec) |
| **Blocks** | Spec 02 — Client & server shells |

Phase 0 is split into three specs:

1. **Spec 01 — Monorepo & tooling** (this spec): units 0.1–0.2
2. Spec 02 — Client & server shells: units 0.3–0.4
3. Spec 03 — Connection & CI: units 0.5–0.6. This holds the phase
   "done when" and the phase definition of done.

## 1. Goal

An empty npm-workspaces monorepo with a working shared package that
installs, typechecks, lints, formats and runs tests. No app code yet.

**Done when:** `npm install`, `npm run typecheck`, `npm run lint`,
`npm run format:check` and `npm test` all pass from the repo root.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — stack, system boundaries, invariants
- `context/code-standards.md` — TypeScript rules (strict, no `any`, no
  `enum`, named exports), testing, file organization
- `context/ai-workflow-rules.md` — unit scoping and the "before moving on"
  checklist
- `docs/project-plan.md` §4.2 (repository layout), §5 Phase 0

## 3. Scope

### In scope

- git repository, npm workspaces monorepo: `apps/client`, `apps/server`,
  `packages/shared`
- Shared strict TypeScript configuration
- `@church/shared` package with the Phase 0 constants
- ESLint, Prettier and Vitest set up for all workspaces
- Root scripts: `typecheck`, `lint`, `format`, `format:check`, `test`

Already done (Phase 0 checklist item "Fill in the files in `context/`"):
the context files are filled in. No work needed.

### Out of scope

- Client and server app code (Spec 02)
- Client ↔ server connection, root `dev`/`build` scripts, CI (Spec 03)
- Any later-phase work: 3D, player state, auth, database, chat

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Node version | Current **active LTS** (24.x at time of writing), pinned in `.nvmrc` and `engines` | One runtime for local dev and CI |
| Package manager | **npm** workspaces | Matches `docs/project-plan.md` §4.2. No extra tool to install. |
| Package names | `@church/client`, `@church/server`, `@church/shared` | `code-standards.md` imports from `@church/shared` |
| Dependency versions | Latest stable at install time. Exact versions are locked by `package-lock.json`. | Avoids pinning outdated versions in a spec |
| How `@church/shared` is consumed | Exported as **TypeScript source** (`"exports": { ".": "./src/index.ts" }`). Apps compile it themselves (details in Spec 02). | No separate build/watch step for the shared package |
| Lint config | ESLint flat config (`eslint.config.js`) with `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` and `eslint-config-prettier` | Standard current setup |
| Tests | Vitest at the root (`vitest.config.ts` with `projects` for each workspace) | Matches `code-standards.md` Testing |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created by this spec

```
ChurchGame/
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
│  ├─ client/package.json       # placeholder, filled in by Spec 02
│  └─ server/package.json       # placeholder, filled in by Spec 02
└─ packages/
   └─ shared/
      ├─ package.json
      ├─ tsconfig.json
      └─ src/
         ├─ index.ts
         ├─ constants.ts
         └─ constants.test.ts
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §7 before the next unit starts (`ai-workflow-rules.md`).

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

## 7. Definition of done

- [x] Units 0.1 and 0.2 complete, each verified as described
- [x] `npm run typecheck`, `npm run lint`, `npm run format:check` and
      `npm test` pass
- [x] Architecture invariant #4 holds: the Phase 0 constants exist only in
      `packages/shared`
- [x] `context/progress-tracker.md` updated with completed units and any
      decisions that changed

## 8. As built

Differences from this spec, recorded in `progress-tracker.md` →
Architecture Decisions:

- Node 24 LTS pinned in `.nvmrc` and `engines` (`>=24`). The dev machine runs
  Node 26, which also works.
- **TypeScript 6.0, not 7:** `typescript-eslint` supports `<6.1` only.
- **ESLint 10 with the core `no-restricted-exports` rule** bans default
  exports instead of `eslint-plugin-import`, which does not support ESLint 10.
  Lint uses `typescript-eslint` recommended, not type-aware rules.
- `.prettierignore` also excludes `docs/` and `context/` (prose, and
  `docs/project-plan.md` is protected).
- `vitest.config.ts` uses inline `projects` (no per-workspace config files).
