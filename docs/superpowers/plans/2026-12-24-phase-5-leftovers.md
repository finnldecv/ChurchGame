# Phase 5 leftovers (Specs 40-42): the parts that need no art and no devices

**Spec:** `context/feature-specs/40-spec-real-rigged-avatar.md`, `41-spec-outfit-system-real-avatar.md`,
`42-spec-real-device-performance-phase-5-verification.md`

## Global Constraints

- Do not create art, do not add files under `apps/client/public/assets/**` or `assets-src/**`, do not add licence rows.
- Do not tick a box or mark a unit verified that needs real art, a real phone or a human tester.
- TypeScript strict, named exports, no `enum`. Never read or commit `.env*`.
- CI order must pass: `npm run typecheck`, `lint`, `format:check`, `test`, `build`, then `assets:check`.
- One commit per task. No push.

## Task 1: Atlas size check (Spec 40, unit 5.29)

Spec 40 unit 5.29: "check the atlas is 512×512 (open item from Spec 31)"; "a copy with a missing clip,
wrong height or extra material fails with a clear message".

- `npm run assets:check` (`tools/asset-pipeline/check.ts`) must fail an `avatar` class asset whose texture
  is not exactly `AVATAR_LIMITS.atlasSize` x `AVATAR_LIMITS.atlasSize` (import it from
  `apps/client/src/game/avatar/avatarContract.ts`), or that has no texture at all. Today it only fails
  textures over the limit. Other classes are unchanged.
- The message names the file, the actual size and 512x512.
- Tests in `tools/asset-pipeline/check.test.ts`: 256x256 fails, non-square fails, no texture fails, 512x512 passes.
  `makeAvatarGlb({ atlasSize })` in `fixtures.ts` already exists.
- Confirm tests already cover missing clip, wrong height and extra material failing through `checkAssets`
  or `checkAssetFit`; add only the ones that are missing.
- Update `context/art-style-guide.md` section 13 only if its wording becomes wrong.

## Task 2: Art-independent verification (Spec 42, units 5.33 and 5.35)

No source changes unless a check fails; report a failure instead of fixing product behavior.
Run each and record numbers in the report:

1. Fresh clone of this branch into a new empty temp folder outside the repo, `npm ci`, then typecheck,
   lint, format:check, test, build, assets:check. Tests without a database; with a database only if a
   local PostgreSQL is already running and can be used without reading any `.env*` file (otherwise say so).
2. Upstream bytes per second for 5 walking clients and 0 B/s idle (method in the Spec 28 entry of
   `context/progress-tracker.md` and `context/feature-specs/28-*.md`). Target: <= 2 KB/s per player.
3. XSS strings (`<img src=x onerror=alert(1)>` and similar) in display name, chat and prayer request, in a
   real browser: they show literally or are refused, no script runs.
4. Keyboard-only pass over join, chat, settings, avatar creator and prayer wall: each control reachable,
   focus visible, Escape closes dialogs and returns focus.
5. Leftovers search: `TODO`, `FIXME`, `console.log`, `debugger`, `.only(` in `apps/`, `packages/`, `tools/`.

Start servers on spare ports (see "Gotchas" in the tracker) and stop only processes you started.
Scripts and clones go in a temp folder, not in the repo.

## Task 3: Fix the keyboard misses (Spec 42, units 5.34 and 5.35)

Findings from Task 2 (details in its report, `task-2-report.md`); Spec 42: fix each miss, one change at a time.

- F1: Tab sticks on the "Day" radio in Settings > Graphics (`SettingsModal.tsx` radio group vs. the dialog
  focus loop). Tab must cycle through the whole dialog, forward and backward.
- F2: the focused settings tab panel shows no focus (`Tabs.tsx`, `outline-none`). Show the same focus style
  other controls use (theme tokens only).
- F3: focus drops to `body` after "Post request", "I prayed for this" and "Collapse chat". Focus must stay
  on a sensible control inside the same panel (collapse chat: the control that reopens it).

A regression test per fix, next to the code, following the client's existing test style. Verify each fix in a
real browser with the keyboard. No other behavior changes. If F1-F3 share a cause, fix it once.
