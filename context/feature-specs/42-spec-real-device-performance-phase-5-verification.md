# Feature Spec 42 — Real-Device Performance and Phase 5 Verification (Phase 5 leftovers, part 5 of 5)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5), unticked item "Performance pass against the budget" and the phase "done when" |
| **Units** | 5.33 Measure on real hardware, 5.34 Fix and re-measure, 5.35 Phase 5 sign-off |
| **Estimate** | ≈ 3–5 days, plus device and tester time |
| **Status** | Not started |
| **Depends on** | Specs 38–41 (real art), Spec 37 (method, tooling, partial results) |
| **Blocks** | Phase 6 — Accounts & persistence |

Phase 5 leftovers: 38 Art direction sign-off, 39 Real church and props models, 40 Real rigged avatar,
41 Outfit system on the real avatar, **42 (this)**.

## 1. Goal

Finish what Spec 37 could not: measure and fix the budget with the real art on real phones, and show the
phase "done when". Spec 37 ran only desktop checks on the grey-box (Super light courtyard: 24 calls,
2,094 triangles). Its tooling stays: `window.__churchPerf.sample(30)`, the table template, `assets:check`.

**Phase 5 done when:** a first-time visitor on a phone can load, customize, walk, sit and light a candle
without help, and the art is consistent everywhere.

**Targets (plan §6):** initial download ≤ 15 MB, interactive ≤ 8 s on 4G on a mid phone, 60 fps desktop on
*Balanced*, 30+ fps low-end mobile on *Super light*, draw calls ≤ 150 / ≤ 80, triangles ≤ 300k / ≤ 100k,
upstream ≤ 2 KB/s per player.

## 2. References

- Spec 37 (method, §4 decisions, the "Not checked by hand" list in its tracker entry)
- `context/art-style-guide.md` checklist, `context/ui-context.md`
- `docs/project-plan.md` §6, §9, §10 (read only)
- Spec 35 device matrix (every row still "not run"), open Spec 08 / 14 / 28 checks

## 3. Scope

### In scope

- The table: 4 spots × 3 presets on a laptop, a real low-end Android, an iPhone and a mid Android
- Fixes for each miss, one change at a time, with before and after
- Slow 4G decision (loading shell split and brotli, Spec 37 open question) and the real mid-phone load time
- 20-minute soak with real avatars; 5-client upstream bytes
- Usability test with three first-time visitors; art consistency review
- Two-device multiplayer, iOS and Android flows (lock, resume, orientation), real audio
- Manual XSS strings, keyboard and screen reader pass, fresh-clone `npm ci` run and CI

### Out of scope

- 200-user load test and deploy (Phase 8), new features, accounts and events

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Method | Exactly the Spec 37 method and table format | Numbers must compare with Phase 4 and Spec 37 |
| Devices | The user names the low-end and mid phones; the matrix records model and browser version | Emulation is not a phone |
| Cut order if a budget is missed | Effects, then rigged count, then texture sizes, then geometry, each with the user's agreement | Spec 37 default |
| Slow 4G | Decide with the real mid-phone number before changing the join flow | The split alters the flow |
| Testers | At least three first-time visitors, consenting, only the URL, an observer who does not help; notes only, no personal data | "Without help" |
| Plan file | Not edited: proposals go in the tracker | Protected |

## 5. Files changed

```
apps/client/src/…           # only fixes the measurements require, each its own change
apps/client/vite.config.ts  # only if the load split is approved
context/
├─ architecture.md, ui-context.md, code-standards.md, project-overview.md
└─ progress-tracker.md      # table, matrix, results, proposals, open questions
```

## 6. Implementation units

### Unit 5.33 — Measure on real hardware

**Tasks**

1. Fill the Spec 37 table for every empty cell, or write why it is empty.
2. Run `npm run assets:check` with the real assets; record the initial download.
3. Upstream bytes for 5 walking clients (Spec 28 method); 4G load on a mid phone, confirmed by transfer
   times.
4. List every miss with its number and suspected cause.

**Verify:** the table is complete; each miss has a fix in 5.34 or an agreed acceptance.

### Unit 5.34 — Fix and re-measure

**Tasks:** apply fixes in the order of Spec 37 §4 (instancing or merging, shadow casters, lightmaps,
texture sizes, `RIGGED_AVATAR_COUNT`, effect counts, preset values); record before and after; run the soak.

**Verify:** *Super light* holds 30+ fps on the low-end phone and *Balanced* 60 fps on the laptop in the
busiest spot; draw calls and triangles within budget on every preset; flat heap and `renderer.info` counts
in the soak.

### Unit 5.35 — Phase 5 sign-off

**Tasks:** the usability test, art review with the user, two-device multiplayer, mobile flows, real
audio, Phase 4 regression (sit with others, a candle that survives a server restart, a prayer prayed for
by another), the XSS strings, accessibility pass, fresh-clone `npm ci` and `typecheck`, `lint`,
`format:check`, `test` (with and without a database), `build`, `assets:check`, remote CI; leftovers
search; docs; proposals for `docs/project-plan.md` (tick Phase 5 boxes that passed, §4.3 `Player`, §6
time-to-interactive profile, §7 asset sources).

**Verify:** each task has a recorded result with numbers, or is listed under "Not checked by hand" with
the reason. The "done when" is shown by the testers' results.

## 7. Invariants that apply

- #1 validation and rate limits unchanged; #3 no HTML from user text; #8 budget; #9 no secrets in bundle
- No `set` or allocation in `useFrame`; dispose what is created; tokens only; named exports

## 8. Definition of done

- [ ] Units 5.33–5.35 verified
- [ ] The Phase 5 "done when" shown by three first-time users on phones
- [ ] All budget targets met on real devices, or each miss has a number and the user's decision
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check` pass from a clean `npm ci`
- [ ] No architecture invariant violated
- [ ] Proposals for `docs/project-plan.md` in the tracker, the file untouched
- [ ] Open questions from Specs 29–42 in the tracker with defaults, ready for Phase 6

## 9. Open questions (defaults used)

- Which phones are "low-end" and "mid"? Default: the user names them.
- Who are the three testers? Default: the user finds them, with consent.
- Split a loading shell and serve brotli for Slow 4G? Default: decide after the real phone number.
- Does Spec 36 ship? Default: only if it fits the budget on the low-end phone.
