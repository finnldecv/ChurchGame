# Feature Spec 28 — Ambient Audio and Phase 4 Verification (Phase 4, part 7 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.15 Audio engine, settings and the Audio tab, 4.16 Area music, footsteps and candle crackle, 4.17 Phase 4 verification and cleanup |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 25 — Candle stand (the crackle), and through it Specs 22 and 24. Specs 23, 26 and 27 for the verification. |
| **Blocks** | Phase 5 — Art, polish & mobile (specs not yet written) |

Phase 4 is split into seven specs:

1. Spec 22 — Interaction system: units 4.1–4.2
2. Spec 23 — Sit: units 4.3–4.4
3. Spec 24 — Database tables and seed data: units 4.5–4.6
4. Spec 25 — Candle stand: units 4.7–4.9
5. Spec 26 — Prayer wall: units 4.10–4.12
6. Spec 27 — Daily verse: units 4.13–4.14
7. **Spec 28 — Ambient audio and Phase 4 verification** (this spec): units 4.15–4.17. This spec
   holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

The church has sound: soft music that changes with the area, footsteps while the player walks,
a candle crackle near lit candles, and volume settings that are remembered. Then verify the whole
phase end to end.

**Phase 4 done when:** a player can sit with others, light a candle that others see (and that is
still there after a server restart), and post a prayer request that another player prays for
(`docs/project-plan.md` §5 Phase 4).

**Unit 4.15 and 4.16 done when:** after the join click, walking from the courtyard into the nave,
the chapel and the garden changes the background sound smoothly. Footsteps follow walking and
running. Standing near a lit candle is audibly different from standing away from it. The three
sliders and the mute switch work, are remembered after a reload, and a background tab goes
silent.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — "Ambient audio per area, footsteps and volume settings"
- `context/architecture.md` — Stack (Audio: Howler.js or Three.js PositionalAudio), Storage Model
  (settings in localStorage: graphics and audio), Invariants 4, 5, 8 and 9
- `context/code-standards.md` — React & R3F (no `setState` or Zustand `set` in `useFrame`, no
  allocation there, dispose what you create), TypeScript (validate localStorage with zod, never
  throw), Data and Storage (binary assets in `public/assets/`, never in the database), 3D Assets,
  Testing
- `context/ui-context.md` — Settings (modal with tabs: Graphics, Audio, Controls, Safety),
  Component Library (Radix Slider is listed), Icons, Border Radius
- `context/ai-workflow-rules.md` — "Grey-box first". **Protected:
  `apps/client/public/assets/**` and `assets-src/**` are not hand-edited.** "Before Moving to the
  Next Unit".
- `docs/project-plan.md` §3 (Audio), §5 Phase 4, §6 (budget: initial download ≤ 15 MB), §7 (audio
  direction: soft instrumental hymns, birds, reverb, bells; **all music original or properly
  licensed**), §9 (testing), §11 (open questions)
- Spec 08 and Spec 17 (the settings store and modal tabs), Spec 25 (the candle store)

## 3. Scope

### In scope

- An audio engine on **Howler.js**, with three volume groups (music, effects, master) and a mute
- Persisted audio settings (zod-validated) and an Audio tab in the settings modal
- Music per area with cross-fades, footsteps that follow the animation, a candle crackle that
  follows the distance to lit candles
- Procedurally generated **placeholder** sounds, so nothing needs a file, with a manifest that can
  point at real files later
- The Phase 4 verification, cleanup and doc updates

### Out of scope

- Real music, hymns and recorded effects. **Their source and licence are an open question** and
  the files come from the user or a later asset step. The `public/assets/**` folder is not touched
  by this spec
- Bell sounds, birds, reverb, emote or UI click sounds, remote players' footsteps, positional
  3D audio with panning (Phase 5 polish)
- Synchronized hymn audio and service audio (Phase 7)
- Voice chat (post-launch)
- A subtitles or captions system (no speech exists)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Library | **Howler.js** (`howler` and `@types/howler`), pinned and recorded with its gzip size in the bundle. | Plan §3 lists it. Small, handles unlocking and formats. |
| Where | `apps/client/src/game/audio/`: `audioEngine.ts` (the Howler wrapper), `audioManifest.ts`, `synth.ts`, `AudioDirector.tsx` (mounted in `World`). Settings in `settings/audioSettings.ts`, state in `stores/audioStore.ts`. | `game/` reads stores and never opens connections |
| Groups | `music`, `effects`; each cue has a base gain and a group. Final gain = `master × group × base` (and 0 when muted). The mapping is a pure function (+ tests). | One place for the math |
| Defaults | master 0.8, music 0.5, effects 0.8, not muted. | Quiet by default. Initial values, tunable. |
| Storage | localStorage `church.audio`: `{ v: 1, master, music, effects, muted }`, read field by field with zod (a stale or bad field falls back on its own, never throws), written on change after 300 ms, a failed write is one `console.warn`. Key constant `AUDIO_STORAGE_KEY` in `shared`. | Same rules as `church.avatar` (Spec 21) |
| Autoplay | Howler's unlock plus the first user gesture. The engine starts sounds only after a successful join (the creator's button is a real click). Before that nothing plays. | Browsers block audio before a gesture |
| Background tab | On `visibilitychange` to hidden the engine mutes through Howler; it restores the previous state when visible. | No sound from a tab the player left |
| Placeholders | `synth.ts` has pure functions that return sample arrays: a **pad** per area (a few sine partials with slow amplitude change, built from whole cycles so the loop has no click), a **footstep** per surface (a short filtered noise burst, two variants), a **crackle** (sparse tiny noise bursts, looped). `encodeWav(samples, sampleRate)` makes the bytes, the engine turns them into blob URLs once at start. Mono, 22.05 kHz, 16-bit. Total generation under about 100 ms. | Grey-box first. No files needed. Testable without audio hardware. |
| Not music | The pads are **technical placeholders** and are called that in code and docs. No tune, hymn or melody is written. | Do not invent. Real music is the user's decision. |
| Manifest | `audioManifest.ts`: `CUES` with `{ id, group, baseGain, loop, source }`, where `source` is `{ type: "synth", … }` now and `{ type: "file", url }` later (the Phase 5 asset pipeline puts files under `public/assets/audio/`). A cue with a missing file falls back to silence with one `console.warn`. | A clean swap path |
| Streaming | Music is loaded **per area, on first entry**, never up front, so the initial download is unchanged (budget ≤ 15 MB). Howler streams long files through HTML5 audio when a file source is used. | Plan §6 |
| Music per area | `AREA_MUSIC` maps each `AreaId` to a cue (one pad per area at different pitches and brightness, quietest in the chapel). The director reads `areaAt` of the local position on a 500 ms timer, with a hysteresis of 1 m inside the new area so standing in a doorway does not toggle. Cross-fade 1.5 s (fade out, fade in) via Howler, never two full-volume tracks. Outside every area (the margin) the current music continues. | Plan: "background music per area" |
| Footsteps | While `playerStore.anim` is `walk` or `run`, a cue plays every 520 ms (walk) or 340 ms (run), with a random pick between two variants and a small random pitch (±6 %). Surface by area: garden is grass, all others stone. Driven by a 20 Hz timer in the director using `getState()`, never inside `useFrame`, no store writes. Not while seated, emoting or disconnected. Local player only. | Plan: footsteps. Cheap and simple. |
| Crackle | One looping cue. Every 100 ms the director finds the nearest **lit** candle slot (from `candleStore` and the slot positions in `shared`) and sets the gain to `base × (1 − d / R)²` for `d < R`, with `R` = `CANDLE_CRACKLE_RADIUS` 8 m (0 beyond it, and the loop is paused when silent). No panning. | Plan: candle crackle. A volume curve is enough. |
| Voices | At most 4 simultaneous footstep voices and 2 music voices (the fading pair) plus the crackle. Footstep voices beyond the cap are dropped. | Mobile limits |
| Graphics presets | Audio is independent of the preset. On *Super light* the synthesis still runs once at start (it is small). | Simple |
| UI | The settings modal gets an **Audio** tab (the tab list in `ui-context.md`): three Radix Sliders (Master, Music, Effects, 0–100, step 5, each with a visible percent value and a label), and a "Mute all" checkbox. All 44 px high. Keyboard arrows work. Dragging a slider plays one short sample of the group after release (so the player hears the level). | Plan: volume settings. A sample after release is the standard feedback. |
| Dependency | `@radix-ui/react-slider` (the primitive `ui-context.md` already names). | Accessibility for free |
| Accessibility | Nothing in the game relies on sound. The mute option is in the tab and the sliders have labels. | No information lives only in audio |
| Errors | The engine never throws into React. A Howler load error is one `console.warn` with the cue id. | Robust |
| Dispose | The director stops all sounds and clears timers on unmount and when the connection ends. Blob URLs are revoked. | Code standards |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ constants.ts                  # + AUDIO_STORAGE_KEY, CANDLE_CRACKLE_RADIUS
apps/client/src/
├─ settings/
│  └─ audioSettings.ts           # defaults, zod read/write, gain math (+ tests)
├─ stores/audioStore.ts          # master, music, effects, muted (+ tests)
├─ game/audio/
│  ├─ synth.ts                   # pure sample generators, encodeWav (+ tests)
│  ├─ audioManifest.ts           # cues, groups, area map
│  ├─ audioEngine.ts             # Howler wrapper: play, loop, fade, volume, dispose
│  ├─ footstepSchedule.ts        # pure: when the next step is due (+ tests)
│  ├─ crackleGain.ts             # pure: gain from distance (+ tests)
│  └─ AudioDirector.tsx          # timers: area music, footsteps, crackle
├─ game/scenes/World.tsx         # mounts AudioDirector
└─ ui/modals/
   ├─ AudioTab.tsx
   └─ SettingsModal.tsx          # + Audio tab
.github/workflows/ci.yml         # unchanged unless a new check is needed
```

## 6. Implementation units

---

### Unit 4.15 — Audio engine, settings and the Audio tab

**Boundary:** `apps/client/src/{settings,stores,game/audio,ui/modals}/`

**Tasks**

1. Install `howler` and `@types/howler` (current stable, pinned) and `@radix-ui/react-slider`.
   Record versions and the bundle change (gzip).
2. `audioSettings.ts` and `audioStore.ts` (+ tests: defaults, each field read on its own, garbage
   JSON, wrong version, a throwing storage, clamping to 0–1, the gain math with mute).
3. `synth.ts` (+ tests: every sample is finite and within −1 to 1, the pad loops (first and last
   samples nearly equal and no jump at the seam), a footstep has the expected length and decays,
   the crackle is not silent, `encodeWav` has a correct header and size).
4. `audioManifest.ts` and `audioEngine.ts`: build blob URLs once, `play`, `loop`, `fade`,
   `setGroupVolume`, mute, hidden-tab handling, `dispose`. The engine is not tied to React.
5. `AudioTab` in the settings modal. Changing a slider updates the store at once and the stored
   record 300 ms later.
6. Start the engine only after a successful join.

**Verify**

- Open settings, Audio: move each slider and hear the sample after release, tick Mute all (all
  sound stops), reload: the values are back and the engine respects them from the first sound.
- Garbage in `church.audio` (DevTools): the tab shows defaults, no error.
- Switch to another browser tab: silence. Return: sound is back (unless muted).
- Production build: the Howler chunk size is recorded. The initial download does not grow by
  more than the library itself.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.16 — Area music, footsteps and candle crackle

**Boundary:** `apps/client/src/game/audio/`, `apps/client/src/game/scenes/World.tsx`

**Tasks**

1. `footstepSchedule.ts` (+ tests: no step while idle, 520 ms and 340 ms spacing, the first step
   plays at once, a long frame gap plays one step and not a burst, the voice cap).
2. `crackleGain.ts` (+ tests: 0 beyond the radius, 1 at distance 0 times the base, monotonic).
3. `AudioDirector`: the three timers (500 ms area, 20 Hz footsteps, 100 ms crackle), area music
   with cross-fades and hysteresis, footsteps with surface and variants, the crackle from the
   candle store. All reads through `getState()`, no store writes, nothing in `useFrame`, all
   timers cleared on unmount.
4. Mount it in `World`. Audio plays only while `connected` (and during a reconnect the sound stays
   off until `connected` again).
5. Make the pad placeholders recognisably different per area but all quiet and unobtrusive.

**Verify**

- Walk courtyard → nave → chapel → garden and back, including standing in a doorway: the music
  fades over about 1.5 s, never two at full volume, no restart loop at a doorway.
- Walk then run: footsteps follow the speed and stop with the avatar, differ on grass. Standing
  still, seated, or emoting: none.
- Light a candle in the chapel (Spec 25) and walk toward and away from it: the crackle rises and
  falls and is silent beyond 8 m, and with no candles there is none.
- Frame rate on *Super light* unchanged within noise with everything playing. No allocation or
  store write in `useFrame` (search the diff). The profiler shows the director's timers cheap.
- Close the connection (stop the server): the sound stops. Rejoin: it starts again.
- No new console errors (a missing file would warn once, none are used yet).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.17 — Phase 4 verification and cleanup

**Boundary:** repo-wide checks and `context/` docs. No new features. Fix only what the checks
find, as small separate changes.

**Tasks**

1. Run the **phase "done when"** with two real browser contexts (A and B) and one script client:
   A and B sit in one pew and get different seats, the script fills the rest and a late client is
   told it is full. A lights a candle in the chapel, B sees it. The server is **stopped and
   restarted**: the candle is still there for both. A posts a prayer request, B prays for it, A
   sees the count. Note each result.
2. Race checks: the 20 and 50 client `sit` scripts (zero duplicate seats), 50 simultaneous prayers
   (count equals acks), two clients lighting one slot at the same moment (one wins).
3. Expiry: with a short lifetime in a dev run, a candle goes out in both tabs and in a second
   hall. Confirm in a test that the real value is 24 hours.
4. Privacy and text safety: scan everything a second client receives for a private candle
   intention (none), render `<img src=x onerror=alert(1)>` as a name, a candle intention and a
   prayer request (all literal), confirm muted and blocked players' public candle text is hidden,
   confirm logs hold no user text (grep the server output of the whole run).
5. Numbers: draw calls and triangles on all three presets at the busiest spots (nave full of
   seated avatars, chapel with 12 candles, courtyard with both boards), network bytes per second
   for 5 clients (idle, walking, a burst of sits), server memory and timers after repeated
   join/leave and sit/stand cycles (no growth), frame rate on *Super light* in headless
   Chromium with the DevTools CPU throttle at 6× (as in Spec 20) — and say plainly that this does
   not replace a real phone.
6. Accessibility: keyboard-only through sit, candle, prayer wall and verse; focus returns after
   every modal; sliders and checkboxes have names; 375 px layouts of every new modal and the
   action bar.
7. Clean install: `npm ci`, then the migration, the seed, `typecheck`, `lint`, `format:check`,
   `test` (with and without a database) and `build`, from a fresh clone state. If a remote exists,
   note whether CI ran, otherwise "remote CI not yet run".
8. Clear any leftover temporary hooks (dev handlers, fake players). Search for `TODO(phase-4)`.
9. **Docs**, as the rules require: `architecture.md` (all Phase 4 messages, tables, routes, the
   candle registry, seats and audio), `ui-context.md` (action bar, prompt, every new modal, the
   Audio tab), `code-standards.md` (anything new, such as the REST route rules in practice and
   the interaction registry), `project-overview.md` (feature list matches), `progress-tracker.md`
   (Phase 4 entry, decisions, the Not-checked-by-hand list, open questions).
10. **Proposals for `docs/project-plan.md`** (protected, do not edit it): tick the Phase 4
    checkboxes once the checks pass; §4.3 `Candle` (`expiresAt`, `ownerKey`, the public
    intention only) and `seatId` kept apart from `anim`; §4.4 `DailyVerse` with `position`, no
    foreign keys to `User` for candles, requests and acks until Phase 6; the Prisma item as done
    in Specs 18 and 24.

**Verify**

- Every task above has a recorded result in the tracker, with numbers. A check that could not be
  done (a real phone, a second device) is listed under "Not checked by hand", not skipped.
- The Phase 4 success criteria 4, 5 and 6 of `project-overview.md` are each demonstrated.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#4 Shared definitions:** the storage key and the crackle radius in `shared`.
- **#5 Networking boundary:** audio opens no connection. The director reads stores only.
- **#8 Budget:** no audio files are added. Check the initial download and record the Howler size.
- **#9 Secrets:** nothing new in the client bundle.

Code standards to watch: no `set` or allocation in `useFrame`, localStorage read with zod and
never throwing, dispose timers and blob URLs, named exports, binary assets only under
`public/assets/` (and only when the user says so).

## 8. Definition of done

- [ ] Units 4.15, 4.16 and 4.17 complete, each verified as described
- [ ] **The Phase 4 "done when" shown by the verification run**, with a restart in the middle
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass from a clean `npm ci`, with and without a database
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] All docs listed in task 9 updated. Proposals for `docs/project-plan.md` written in the
      tracker, the file itself untouched
- [ ] The open questions from Specs 22–28 are in `progress-tracker.md` with the default each spec
      used, ready for the user to decide before Phase 5
