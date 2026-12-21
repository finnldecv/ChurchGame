# Feature Spec 31 — Rigged Chibi Avatar and Animations (Phase 5, part 3 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.6 Avatar contract and loader, 5.7 Animation state machine, 5.8 Rendering many avatars (LOD) |
| **Estimate** | ≈ 4–5 days of code. The rig and animations come from the user or an artist. |
| **Status** | Not started |
| **Depends on** | Spec 29 — Art direction, Spec 33 — Asset pipeline |
| **Blocks** | Spec 32 — Outfit system, Spec 37 — Performance pass |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. **Spec 31 — Rigged chibi avatar and animations** (this spec): units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

## 1. Goal

The capsule avatar becomes a rigged chibi character with the eight animations of the plan's
checklist: idle, walk, run, sit, kneel, pray, wave, bow. The animation shown follows the state the
game already has (`anim`, `emote`, `seatId`), with no new network message. Many avatars must still
fit the budget, so only the nearest ones are drawn as full rigs and the rest keep the cheap
instanced look.

**Done when:** the local player, the creator's preview and the nearest remote players show the
rigged model and play the right clip for every state: walking, running, idle, seated, and each
emote, including a late joiner seeing an emote already running. The three body presets still look
different. Name tags and speech bubbles sit above the head of each size. With 50 players in view,
draw calls and triangles stay inside the budget on every preset. With the model missing, the
capsule shows and the game plays.

## 2. References

- `context/art-style-guide.md` (Spec 29): proportions, class limits, naming
- `context/architecture.md` — Emotes (Spec 19: `Player.emote` separate from `anim`), Sit (Spec 23:
  `seatId` separate from `anim`), Avatar in the join options (Spec 20: the preset is cosmetic, the
  physics capsule never changes), Remote players (interpolation)
- `context/code-standards.md` — React & R3F (no `set` or allocation in `useFrame`, dispose),
  3D Assets (avatar ≤ 5k triangles, one material, 512² atlas)
- `context/ui-context.md` — Name tag, Speech bubble, Avatar creator
- `context/ai-workflow-rules.md` — Protected assets. Religious content is never invented.
- `docs/project-plan.md` §6 (avatar budget, hide distant avatars, lower update rate for far
  players), §7 (chibi, Mixamo as a source)
- Specs 06, 13, 19, 20, 23 (current avatar code), Spec 33 (pipeline), Spec 30 (loaders)

## 3. Scope

### In scope

- An avatar model contract (skeleton, clip names, one skinned mesh, one atlas)
- Loading and cloning the model per avatar, with the capsule as fallback
- A pure function that picks the clip from the existing state, and a mixer per rigged avatar
- Emote timing that matches the server's (`EMOTE_DURATION_SECONDS`) and late joiners
- Level of detail: rigged for the nearest N avatars per preset, the existing instanced look beyond
- Name tag and bubble heights that follow the model and the body preset
- The creator's preview using the same model

### Out of scope

- Outfit colors and mesh variants (Spec 32). This spec shows the model in its base look and
  keeps the existing outfit color working through the same instance color path
- Facial expressions, lip sync, hair or skin options, accessories
- Footstep sounds tied to clips (Spec 28 timers stay)
- New emotes or new states. Seated prayer is an open question from Spec 23
- Any server or message change (state already carries everything)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Model | `avatar-base.glb`: one skinned mesh, one material, a 512² atlas, ≤ 5k triangles, ≤ 30 bones, eight named clips. Rotation about Y only matches the capsule's facing. Total height 1.4 m (chibi proportions), feet at y = 0. | Code standards, plan §6 |
| Clip names | `idle`, `walk`, `run`, `sit`, `kneel`, `pray`, `wave`, `bow`, listed once in `game/avatar/avatarClips.ts` (a client-only art contract, not a network name). The emote names come from `shared/emotes.ts`. | The server never needs clip names |
| Clip choice | Pure `clipFor({ anim, emote, seated })` → clip name, in a table-driven function (+ tests for all combinations). Priority: seated → `sit`; else an emote shows only while `anim` is `idle` (as `avatarPose` does today) → `wave`/`bow`/`pray`/`kneel`; else `anim` → `idle`/`walk`/`run`. | Same rules the procedural pose uses. No new state. |
| Loop and one-shot | `idle`, `walk`, `run`, `sit`, `kneel`, `pray` loop (held emotes stay while the state holds). `wave` and `bow` play once and hold the last frame until the server clears the emote. A timed clip is time-scaled so it ends at `EMOTE_DURATION_SECONDS` (2.5 s). | Matches the server timers (Spec 19) |
| Cross-fade | 0.2 s between clips, 0.1 s between `walk` and `run`. A constant per transition in `avatarClips.ts`. | Soft motion (ui-context) |
| Late joiner | A remote avatar's emote start time comes from the registry's "first seen" time (Spec 19), so a clip starts at the right offset instead of at 0. | An emote already running looks right |
| Mixer | One `AnimationMixer` per rigged avatar, kept in a ref. `useFrame` calls `mixer.update(dt)` only when the avatar is rigged and in view. Clip changes compare the pure result with the previous one in a ref and call `crossFadeTo`. **No `set`, no allocation per frame.** | Code standards |
| Cloning | Each rigged avatar is `SkeletonUtils.clone` of the loaded scene, created once per player id and pooled. A pool of N slots (the LOD count) is reused as players come and go, instead of cloning on every join. | Creation is the expensive part |
| LOD | **Near (rigged):** the local avatar, the creator preview and the nearest `RIGGED_AVATAR_COUNT` remote avatars: Super light 6, Balanced 12, Beautiful 16 (initial values). **Far:** the existing instanced capsule (Spec 13), colored by the outfit. Selection every 250 ms from distance with a hysteresis of 1 m, the same pattern as name tags. | A rigged avatar is ~1 draw call (+1 in the shadow pass). 50 rigged avatars would break the budget. Instancing skinned meshes is not supported. |
| Far update rate | Rigged avatars beyond 15 m update their mixer at 15 Hz. | Plan §6: lower update rates for far players |
| Switching | When an avatar moves between rigged and far, the swap happens at the pooled slot with no animation pop: the far look is a static capsule, the rigged one starts from the correct clip. | No flicker |
| Body presets | The three presets (child 0.75/0.85, man 1/1.05, woman 0.95/0.9) keep scaling the model about its feet (Spec 20). The nose box is removed once the model shows a face. Variants by mesh are Spec 32. | Existing look rules, no new data |
| Heights | `avatarHeights.ts` (pure): head height per preset, used by the name tag and bubble anchors. Fixes the Spec 20 note "a child's tag floats a little high". | Tracker note |
| Physics | The capsule collider and `PLAYER_HEIGHT` never change with the model. The mesh is drawn inside it. | Server and client movement unchanged (Spec 20) |
| Seat and kneel | `applySeatedPose` squash and the kneel lowering are replaced by the clips **only when the model is loaded**. The procedural poses stay for the fallback capsule. | The fallback must still work |
| Fallback | A missing or broken model: the capsule avatar of Specs 06 and 19 with a single `console.warn`. | Never break on an asset |
| Animation source | Own work, a licensed pack, or retargeted Mixamo clips. The licence goes into the guide's table. **No keyframes are hand-written by the assistant.** | Plan §7, originality |
| Preview | `RotatingAvatar` (Spec 20) uses the same loader and plays `idle`. | One look everywhere |

## 5. Files created or changed by this spec

```
apps/client/src/game/avatar/
├─ avatarClips.ts                  # clip names, fades, timed scaling (+ tests)
├─ clipFor.ts                      # pure clip choice (+ tests)
├─ avatarHeights.ts                # head height per preset (+ tests)
├─ AvatarRig.tsx                   # model + mixer, pooled clone
├─ avatarPool.ts                   # slot pool (+ tests)
├─ lodSelection.ts                 # nearest N with hysteresis (+ tests)
├─ AvatarModel.tsx                 # rig when loaded, capsule otherwise
├─ RotatingAvatar.tsx              # uses the rig
apps/client/src/game/player/PlayerAvatar.tsx   # uses AvatarModel
apps/client/src/game/remote/
├─ RemotePlayers.tsx               # far instanced + near rigs
├─ NameTag.tsx, SpeechBubble.tsx   # anchors from avatarHeights
apps/client/src/settings/remoteSettings.ts     # RIGGED_AVATAR_COUNT per preset
```

## 6. Implementation units

---

### Unit 5.6 — Avatar contract and loader

**Boundary:** `apps/client/src/game/avatar/`, `game/assets/`

**Tasks**

1. Write the contract into the style guide section 5: bones, clip names, unit scale, the one
   material, the atlas size. Add the same checks to the Spec 33 budget check (triangles, bones,
   clips present).
2. `avatarClips.ts`, `avatarHeights.ts` (+ tests).
3. `AvatarRig.tsx` and `AvatarModel.tsx`: load through the Spec 30 loaders, clone, fall back to the
   capsule. A test fixture avatar is built in a test (a two-bone skinned mesh with eight empty
   clips), not stored in `public/assets/`.
4. Use it for the local avatar and the creator's preview.

**Verify**

- With the model: the local avatar and the preview show it. Without it: the capsule, one warning.
- A GLB missing a clip name fails the budget check with a clear message.
- Draw calls: +1 (+1 shadow) for the local avatar compared with the capsule.

---

### Unit 5.7 — Animation state machine

**Boundary:** `apps/client/src/game/avatar/`, `game/player/`

**Tasks**

1. `clipFor.ts` (+ tests: every `anim` × `emote` × `seated` combination; seated beats emote; an
   emote with `anim` of `walk` shows `walk`; unknown emote ids fall back to the locomotion clip).
2. The mixer logic in `AvatarRig`: cross-fades, loop modes, timed scaling, start offset for a
   late joiner. The pure parts (offset, time scale) are functions with tests.
3. Wire the local avatar (`playerStore.animation`, `emote`, `seatId`) and check `useFrame` has no
   `set` or allocation (search the diff).
4. The local kneel and sit no longer rely on the procedural squash when the model is present.

**Verify**

- Walk, run, stop: clips follow, no foot sliding by eye at walk speed 3 m/s and run speed 6 m/s
  (adjust clip `timeScale` constants if it slides).
- Each emote from the wheel plays its clip. Wave and bow end after about 2.5 s with the server.
  Pray and kneel hold until toggled off or a movement key is pressed.
- Sit in a pew: the `sit` clip, feet and hips on the seat surface. Stand: back to idle.
- Second tab joins while the first is mid-wave: it starts at the right point, not at frame 0.

---

### Unit 5.8 — Rendering many avatars (LOD)

**Boundary:** `apps/client/src/game/remote/`, `game/avatar/`

**Tasks**

1. `lodSelection.ts` (+ tests: nearest N, hysteresis 1 m, local player never counted, hidden
   (blocked) players excluded, N differs per preset, a change of preset updates the pool).
2. `avatarPool.ts` (+ tests: slots reused, no creation after warm-up, cleared on disconnect).
3. `RemotePlayers.tsx`: rigged near, instanced far, the 250 ms selection timer (not `useFrame`),
   the 15 Hz far mixer update.
4. Name tag and bubble anchors from `avatarHeights.ts` for both looks.
5. Inject 49 fake players (as in Spec 13, removed after) and record numbers.

**Verify**

- 49 fake players spread through the nave: draw calls and triangles on all three presets are inside
  the plan's budgets (≤ 150 / 300k Balanced, ≤ 80 / 100k Super light). Record the numbers.
- Walk toward a crowd: avatars change from capsule to rig with no pop of position or clip.
- Frame rate on Super light with the 6× CPU throttle: no visible drop against the capsule.
- Heap and GPU resources do not grow over 20 join/leave cycles (the pool).
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` pass.

## 7. Invariants that apply

- **#4 Shared definitions:** emote names stay in `shared`; clip names are client-only art data.
- **#5 Networking boundary:** no network code in `game/avatar/`.
- **#6 Server authority:** `anim`, `emote` and `seatId` keep their rules. The clip is a view of
  them, never a source.
- **#8 Budget:** per-avatar limits are checked by the pipeline, the crowd limits are measured.

Code standards to watch: no `set` or allocation in `useFrame`, dispose clones and mixers, pooled
objects, `getState()` reads, named exports.

## 8. Definition of done

- [ ] Units 5.6, 5.7 and 5.8 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/architecture.md` updated (rig, clip choice, LOD, pool)
- [ ] `context/ui-context.md` updated if the tag or bubble anchors changed
- [ ] `context/progress-tracker.md` updated (LOD counts used, measured numbers)

## 9. Open questions (defaults used)

- Who makes the rig and the eight clips, and under which licence? Mixamo clips on a chibi body
  need retargeting. Default: supplied by the user; the licence is recorded in the guide.
- May a seated player pray (Spec 23 open question)? Default: no, `emote` is ignored while seated.
- `RIGGED_AVATAR_COUNT` per preset. Default 6 / 12 / 16, tuned on real devices in Spec 37.
- Does the far look stay a plain capsule, or should it become a simple low-poly figure? Default:
  the capsule.
