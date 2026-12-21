# Feature Spec 37 — Performance Pass and Phase 5 Verification (Phase 5, part 9 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.20 Measure against the budget, 5.21 Load time and memory, 5.22 Phase 5 verification and cleanup |
| **Estimate** | ≈ 3–4 days, plus real device and tester time |
| **Status** | Not started |
| **Depends on** | Specs 29–35 (and 36 if it was built) |
| **Blocks** | Phase 6 — Accounts & persistence (specs not yet written) |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. **Spec 37 — Performance pass and Phase 5 verification** (this spec): units 5.20–5.22. This
   spec holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Check the whole phase against the plan's performance budget on real hardware, fix what misses it,
and prove the phase's "done when". Phases 1 to 4 recorded their numbers on a desktop browser with
software or throttled rendering and left the real-device checks open. This is the phase where a
real low-end phone is required.

**Phase 5 done when:** a first-time visitor on a phone can load, customize, walk, sit and light a
candle without help, and the art is consistent everywhere (`docs/project-plan.md` §5 Phase 5).

**Performance targets (plan §6):** initial download ≤ 15 MB, time to interactive ≤ 8 s on 4G on a
mid phone, 60 fps desktop on *Balanced*, 30+ fps low-end mobile on *Super light*, draw calls ≤ 150
(*Balanced*) and ≤ 80 (*Super light*), triangles ≤ 300k and ≤ 100k, avatar ≤ 5k triangles with one
material and a 512² atlas, upstream ≤ 2 KB/s per player.

## 2. References

- `context/architecture.md` — Invariants (8 budget, 9 secrets), Static assets
- `context/code-standards.md` — React & R3F, 3D Assets, Testing
- `context/ui-context.md`, `context/art-style-guide.md` — the consistency checklist
- `context/ai-workflow-rules.md` — "Before Moving to the Next Unit", Keeping Docs in Sync,
  Protected Files
- `docs/project-plan.md` §6 (budget and techniques: instancing, baked lighting, LODs, culling,
  atlas, hiding distant avatars, lower update rates), §9 (manual device matrix, Playwright
  end-to-end), §10 (risk: poor mobile performance)
- `context/progress-tracker.md` — every "Not checked by hand" list from Specs 08, 14, 20, 21, 25,
  26, 27 and 28, and the Phase 4 numbers table (the baseline to compare with)
- Specs 29–36 and their verify steps

## 3. Scope

### In scope

- Measurements on the busiest spots with a repeatable method, recorded per preset
- Fixes for each missed target, as small separate changes
- Load time work: streaming order, bundle splitting, caching and the real 4G measurement that
  Phase 1 could not take
- GPU and heap memory over a long session
- The phase "done when" with real first-time users on real phones
- The art consistency review
- The Phase 5 cleanup and documentation, and the proposals for `docs/project-plan.md`
- The outstanding real-device checks of earlier phases, for the ones that need a phone or a second
  device

### Out of scope

- The 200-user load test, the server memory and CPU targets and deploy (Phase 8)
- New features. Only fixes found by the checks
- Accounts, friends, events (Phases 6 and 7)
- A native or PWA build

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Method | One measurement script and one table template in the tracker: at each **spot** (courtyard with both boards, nave with 12 rigged and 38 far avatars seated or walking, chapel with 12 candles, garden), on each **preset**, record draw calls and triangles (the dev stats overlay, shadow pass included), frame rate average and 1 % low over 30 s, GPU memory estimate (textures + geometries from `renderer.info`), JS heap. | Same format as the Phase 4 table, so numbers compare |
| Devices | (1) A mid-range laptop. (2) A real **low-end Android phone**. (3) An iPhone with Safari. (4) A mid Android phone. Desktop browsers with the CPU throttle are a supplement and are labeled as such. | The plan's matrix. Emulation is not a phone. |
| Network | The Phase 1 throttle was not applied. This time use Chrome DevTools Protocol `Network.emulateNetworkConditions` (or the device on a real throttled connection) and **confirm the throttle by reading transfer times**, then record the time to interactive. | Closes the Phase 1 gap |
| Initial download | Measured as the bytes transferred before the join screen can be used (JS, CSS, fonts, the courtyard model group, decoders). The Phase 4 JS alone is about 2.1 MB gzip. The sum must stay ≤ 15 MB. | Plan §6 |
| Splitting | Candidates, decided by the numbers: lazy-load the physics WASM, the audio engine, the settings modal, the avatar preview canvas and non-courtyard models. Anything lazy needs a visible fallback and no layout shift. | Fast first load |
| Fix order | Largest gain per effort first: instancing or merging static geometry, fewer shadow casters, lightmap use, texture sizes, LOD counts (`RIGGED_AVATAR_COUNT`), effect counts, preset values. A target missed on *Super light* is fixed before one missed on *Beautiful*. | Plan pillar 3 |
| Preset tuning | The preset table (`graphicsPresets.ts`), the rigged count and the effect counts are tuned from the device numbers. Every change is recorded with its before and after. | Evidence |
| Memory | A 20-minute walk through all areas with 10 join/leave cycles of other players; heap and GPU resources must not grow (no leaked textures, geometries, mixers or listeners). | Mobile limits |
| Usability test | At least **three first-time visitors** (not people who know the project) on their own phones, given only the URL. An observer writes down where each person hesitates and does not help. Success for each: loaded, customized, walked, sat and lit a candle. | The "done when" says "without help" |
| Art consistency | A review of screenshots of every area, the avatar creator, every prop type, the HUD and the modals against `art-style-guide.md`'s checklist, by the user. | "Consistent everywhere" |
| Earlier open checks | The two-device walk-through (Spec 14), real hearing of audio and the background tab (Spec 28), sit by touch, candle look, the Spec 08 laptop and phone numbers. Each is run or listed again with the reason. | They need the hardware this phase has |
| Docs | The tracker gets the final numbers and decisions. The plan is **not edited**: proposals are written in the tracker. | Protected file |

## 5. Files created or changed by this spec

```
apps/client/src/…                  # only fixes the measurements require, each its own change
tools/asset-pipeline/              # limits adjusted if a measured class limit was wrong
context/
├─ architecture.md                 # final: assets, rig and LOD, input modes, pipeline
├─ ui-context.md                   # final: joystick, safe areas, HUD pieces
├─ code-standards.md               # 3D Assets and pipeline rules in practice
├─ project-overview.md             # features list matches
├─ progress-tracker.md             # Phase 5 entries, numbers, matrix, proposals, open questions
```

## 6. Implementation units

---

### Unit 5.20 — Measure against the budget

**Boundary:** measurement and the tracker. Fixes are separate changes.

**Tasks**

1. Add the measurement table template to the tracker and write the short method (how to open the
   stats overlay, how long to sample, which preset).
2. Run it on the laptop and on at least one real phone for all spots and presets. Record numbers
   next to the Phase 4 baseline.
3. Check the asset limits: per-avatar triangles and material count, atlas sizes, per-class file
   sizes (`npm run assets:check`).
4. List every target that is missed, with the number and the suspected cause.
5. Network bytes per second upstream for 5 clients walking (the Spec 28 method). Rigged avatars
   and touch input must not change it.

**Verify**

- The table is complete or each empty cell says why.
- Every miss has an owner unit (below) or a decision to accept it with the user's agreement.

---

### Unit 5.21 — Load time and memory

**Boundary:** `apps/client/src/`, `apps/client/vite.config.ts`, `tools/asset-pipeline/`

**Tasks**

1. Measure the bytes before the join screen and the time to interactive on a throttled 4G profile,
   confirmed by transfer times, on a mid phone.
2. Apply the splitting and streaming decisions the numbers justify. Keep the courtyard first and
   the other areas streaming (Spec 30).
3. Apply the fixes for each missed target from unit 5.20, one change at a time, re-measuring after
   each. Record before and after.
4. The memory soak (§4). Fix any growth found.
5. Re-run `npm run assets:check`; adjust a class limit only with a recorded reason.

**Verify**

- The initial download is ≤ 15 MB and time to interactive ≤ 8 s on the throttled profile, or the
  gap is stated with the number and an agreed plan.
- Every preset meets its draw call and triangle budget at every spot, on the real phone for
  *Super light*.
- *Super light* holds 30+ fps on the low-end phone and *Balanced* 60 fps on the laptop while
  walking in the busiest spot.
- The soak shows flat heap and flat `renderer.info` counts.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build`
  pass.

---

### Unit 5.22 — Phase 5 verification and cleanup

**Boundary:** repo-wide checks and `context/` docs. No new features. Fix only what the checks
find, as small separate changes.

**Tasks**

1. **Phase "done when":** the usability test with three or more first-time visitors on their own
   phones (§4). Write each person's path and every hesitation. A step where two people stumbled is
   a finding to fix or to list with a decision.
2. **Art consistency review** with the user against the guide's checklist: all areas, props, the
   avatar (every body preset and outfit style and color), the creator, the HUD and the modals,
   on day and (if built) evening lighting. Record the list of fixes.
3. **Two-device multiplayer** (the open Spec 14 check): a laptop and a phone in the same hall, five
   or more tabs, walking, sitting, candle, chat, emotes, closing a tab removes the avatar.
4. **Mobile flows end to end** on iOS Safari and Android Chrome: the full path of §1 plus the
   prayer wall, the verse card, the emote wheel, settings and the audio tab. Include lock and
   resume and an orientation change.
5. **Audio on real devices:** hear the music per area, the footsteps and the candle crackle, the
   cross-fade at doorways, the silent background tab (open items from Spec 28).
6. **Regression run:** the Phase 4 "done when" (sit with others, a candle that survives a server
   restart, a prayer request prayed for by another) with the new art, rig, outfit and touch
   controls in place, as a script plus two real contexts.
7. **Safety and text check:** `<img src=x onerror=alert(1)>` as a name attempt, a chat line, a
   candle intention and a prayer request is still literal text; no secrets or word lists in the
   bundle (search); no user text in server logs (Spec 28 method); no third-party request at load
   (network panel: only the app's own origin besides the Colyseus server).
8. **Accessibility:** keyboard-only through the HUD and every modal with focus returning, a screen
   reader pass on the creator and the settings, contrast results from Spec 29 applied, reduced
   motion.
9. **Clean install:** `npm ci`, the migration and seed, `typecheck`, `lint`, `format:check`,
   `test` (with and without a database), `build` and `assets:check`, from a fresh clone state. If
   a remote exists, note whether CI ran, otherwise "remote CI not yet run".
10. **Leftovers:** remove temporary hooks and fake players, search for `TODO(phase-5)`, check
    no file under `public/assets/**` or `assets-src/**` was hand-edited (the pipeline wrote them),
    and that every shipped asset has a row in the licence table.
11. **Docs**, as the rules require: `architecture.md`, `ui-context.md`, `code-standards.md`,
    `project-overview.md` and `progress-tracker.md` (Phase 5 entry, decisions, the
    Not-checked-by-hand list, open questions).
12. **Proposals for `docs/project-plan.md`** (protected, do not edit it): tick the Phase 5
    checkboxes that passed; §4.3 `Player` draft (`bodyPreset`, `outfitColor`, `outfitStyle`,
    `emote`, `seatId` apart from `anim`); §7 the asset sources actually used and the audio status;
    §6 any budget number that proved wrong; the optional lighting item's status.

**Verify**

- Every task has a recorded result in the tracker, with numbers. A check that could not be done is
  listed under "Not checked by hand" with the reason, not skipped.
- The Phase 5 "done when" is shown by task 1, with the testers' results.
- Success criteria 1 and 7 of `project-overview.md` are demonstrated (a guest on desktop and
  phone walks every area, the budget is met).

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation / rate limits:** unchanged by mobile or art; checked by the Phase 4 regression.
- **#3 No HTML from user text:** task 7.
- **#8 Budget:** this spec's main subject; numbers recorded.
- **#9 Secrets:** the bundle search in task 7.

Code standards to watch: no `set` or allocation in `useFrame`, dispose what is created, instancing,
tokens only, named exports, shipped assets only from the pipeline.

## 8. Definition of done

- [ ] Units 5.20, 5.21 and 5.22 complete, each verified as described
- [ ] **The Phase 5 "done when" shown by real first-time users on phones**, with their results
- [ ] All budget targets met on the real devices, or each miss recorded with a number and the
      user's decision
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build` and
      `npm run assets:check` pass from a clean `npm ci`, with and without a database
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset (measured on the phone)
- [ ] All docs listed in task 11 updated. Proposals for `docs/project-plan.md` written in the
      tracker, the file itself untouched
- [ ] The open questions from Specs 29–37 are in `progress-tracker.md` with the default each spec
      used, ready for the user to decide before Phase 6

## 9. Open questions (defaults used)

- Which real devices are the "low-end phone" and the "mid phone"? Default: the user names them; the
  matrix records model and browser version.
- Who are the first-time testers (partner churches, family, friends)? Default: the user finds
  three or more, and no test happens without their consent. No personal data is recorded beyond
  notes.
- If a target cannot be met on the low-end phone with the art as made, what is cut first (rigged
  count, effects, area detail, texture sizes)? Default: effects, then the rigged count, then
  texture sizes, then geometry, each with the user's agreement.
- Is the optional lighting and particles spec (36) in the release? Default: only if it fits the
  budget on the low-end phone.
