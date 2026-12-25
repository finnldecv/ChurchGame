# Feature Spec 56 — Tests Never Use the Development Database (fix)

| | |
|---|---|
| **Phase** | Fix after Phase 6 verification (Spec 53, "Seen, older than this spec") |
| **Units** | F.3 Test database variable |
| **Estimate** | ≈ 0.5 day |
| **Status** | Not started |
| **Depends on** | Spec 24 (database tables) |
| **Blocks** | — |

## 1. Goal

Running tests writes nothing to the development database. Database tests run only against a
database named for tests.

## 2. Problem and root cause

- `apps/server/src/config.ts` imports `dotenv/config`, and the server code and the tests read the
  same variable, `DATABASE_URL`. Nothing tells a test run apart from `npm run dev`.
- `ChurchRoom` uses the app-wide services (users, profiles, visits and badges, candles, reports,
  friends) unless a test replaces them. Most room tests replace only what they assert on, so a join
  writes real `User`, profile and visit rows.
- The `*.prisma.test.ts` files delete their own rows afterwards; the room tests do not.

**Observed (2026-12-25), with `DATABASE_URL` in `apps/server/.env`:**

| Vitest started from | Tests see the database | Nearest Vitest config |
|---|---|---|
| repo root (`npm test`) | no | `vitest.config.ts` |
| `apps/server` | **yes** | the root one is not applied |

So the leak happens when tests are started inside `apps/server` (terminal or editor extension), and
also from anywhere if `DATABASE_URL` is set in the shell. The fix must cover both ways of starting.

## 3. References

- `context/architecture.md` — database, environment variables
- `context/code-standards.md` — testing
- `.github/workflows/ci.yml`, `docker-compose.yml`, `apps/server/.env.example`

## 4. Scope

### In scope

- A test-only variable, `TEST_DATABASE_URL`, and a setup file for the server test project.
- CI and documentation changes that go with it.

### Out of scope

- Removing rows that earlier runs already wrote.
- Replacing the app-wide services in each room test.
- How the running server, Prisma CLI and seed script read `DATABASE_URL`.

## 5. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Rule | In tests, `DATABASE_URL = TEST_DATABASE_URL ?? ""` | One place, covers every current and future test |
| Empty string, not delete | `""` | `dotenv` does not overwrite a variable that exists, and `config.ts` reads `""` as not set |
| Where | `apps/server/src/testSetup.ts`, listed in `setupFiles` of a new `apps/server/vitest.config.ts` | Setup runs before a test imports `config.ts` |
| Both ways of starting | The root `vitest.config.ts` lists `apps/server` as a project so that file is used | One definition of the server project |
| Source of `TEST_DATABASE_URL` | The process environment only, never `.env` | Running tests against a database is a deliberate act |
| CI | Keep `DATABASE_URL` for `db:deploy` and `db:seed`; add `TEST_DATABASE_URL` with the same throwaway URL | Same coverage as today |
| CI without it | The setup file throws when `CI` is set and `TEST_DATABASE_URL` is not | Database tests must not start skipping silently |

## 6. Files created or changed by this spec

```
apps/server/{vitest.config.ts (new), tsconfig.json (include it)}
apps/server/src/testSetup.ts (new), services/testDb.ts (comments and error text)
apps/server/src/services/*.prisma.test.ts (header comments)
vitest.config.ts, .github/workflows/ci.yml, apps/server/.env.example
CLAUDE.md, context/architecture.md, context/progress-tracker.md
```

## 7. Implementation units

### Unit F.3 — Test database variable

**Boundary:** test configuration and CI. No production code changes.

**Tasks**

1. Show the problem first: with a local database, run one room test from `apps/server` and count
   the new `User` rows.
2. Add the setup file and the server Vitest config; point the root config at it.
3. Replace any direct `DATABASE_URL` wording in test helpers and test headers with
   `TEST_DATABASE_URL`.
4. Add the variable to CI.
5. Document how to run the database tests locally, in `.env.example` and `CLAUDE.md`:

   ```powershell
   docker compose up -d
   docker compose exec postgres createdb -U church church_test
   $env:DATABASE_URL = "postgresql://church:church_dev_password@127.0.0.1:5433/church_test"
   npm run db:deploy -w @church/server
   $env:TEST_DATABASE_URL = $env:DATABASE_URL
   Remove-Item Env:DATABASE_URL
   npm test
   ```

**Verify**

- With `DATABASE_URL` in `apps/server/.env` and no `TEST_DATABASE_URL`: run the whole suite from
  the root and from `apps/server`. The database tests are skipped and the development row counts
  (`User`, `Candle`, `Report`, `PrayerRequest`, `Friendship`) are unchanged.
- With `TEST_DATABASE_URL` set: the database tests run, rows appear only there.
- With `CI=1` and no `TEST_DATABASE_URL`: the run fails with a message naming the variable.
- A temporary test printing only `Boolean(config.DATABASE_URL)` confirms the setup applies from both
  folders; remove it afterwards. Never print the URL.

## 8. Invariants that apply

No secret is read into the repository, printed or logged.

## 9. Definition of done

- [ ] Unit F.3 complete, with the before and after row counts recorded
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build` pass
- [ ] Remote CI runs the database tests (none skipped for lack of a database)
- [ ] `CLAUDE.md`, `architecture.md` and `progress-tracker.md` updated (remove the known-problem line)

## 10. Open questions (defaults used)

- Should the rows already written to the development database be removed? Default: no; reset the
  local database by hand if wanted.
- `CLERK_SECRET_KEY` in `.env` also reaches tests run from `apps/server`. Default: not changed here;
  blank it in the same setup file if tests should never see it.
