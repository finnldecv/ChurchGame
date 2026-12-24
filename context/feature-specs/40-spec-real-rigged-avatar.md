# Feature Spec 40 — Real Rigged Avatar (Phase 5 leftovers, part 3 of 5)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5), unticked item "Rigged chibi-style avatar with animations" |
| **Units** | 5.28 Model, rig and clips, 5.29 Contract check and pipeline, 5.30 In-game animation and LOD check |
| **Estimate** | ≈ 1–2 weeks of art, ≈ 2 days of code and checks |
| **Status** | Not started |
| **Depends on** | Spec 38, Spec 31 (rig code), Spec 33 (pipeline) |
| **Blocks** | Spec 41, Spec 42 |

Phase 5 leftovers: 38 Art direction sign-off, 39 Real church and props models, **40 (this)**, 41 Outfit
system on the real avatar, 42 Real-device performance and Phase 5 verification.

## 1. Goal

Ship a real `avatar-base.glb`. Spec 31 built the loader, state machine and LOD against an in-test fixture,
so the game still draws the capsule everywhere. This spec makes the rig path run on a real model with all
eight clips: idle, walk, run, sit, kneel, pray, wave, bow.

## 2. References

- `context/art-style-guide.md` section 13 (avatar contract: 1.4 m, feet at y = 0, +Z, one skinned mesh,
  one material, 512×512 atlas, ≤ 5k triangles, ≤ 30 bones, eight clips)
- `game/avatar/` (`avatarContract.ts`, `avatarClips.ts`, `RigController`, `lodSelection.ts`, `avatarPool.ts`)
- `tools/asset-pipeline/`, Spec 31 entry in the tracker

## 3. Scope

### In scope

- The base chibi mesh, skeleton and eight clips; one body per preset (child, man, woman) if the guide says
  so, else one scaled base
- Pipeline export, `assets:fit` contract check, licence row
- Checking the state machine, cross-fades, late-joiner offset and LOD on the real clips
- Name tag and bubble anchors per preset on real heights
- Whether kneel reads right (Spec 19 note: the capsule kneel "reads as kneeling in the grey-box")

### Out of scope

- Outfit meshes and color masks (Spec 41), emotes beyond the existing four, facial animation

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Contract | Unchanged from Spec 31; a violation throws in `ModelSlot` and the capsule is used | Safe fallback |
| Clip names | Exactly the eight ids in `avatarClips.ts` | The state machine looks them up |
| Counts | Rigged count per preset (6 / 12 / 16) tuned from device numbers in Spec 42 | Evidence |
| Seated pray | Still ignored while seated (default) | Spec 31 default |
| Far look | A capsule beyond the rigged count | Budget |

## 5. Files changed

```
assets-src/export/avatar/avatar-base.glb   # the artist's export
apps/client/public/assets/**               # written by the pipeline
apps/client/src/game/avatar/…              # only fixes the real file requires
context/art-style-guide.md                 # licence row, rig notes
context/progress-tracker.md
```

## 6. Implementation units

### Unit 5.28 — Model, rig and clips (art)

**Tasks:** model and rig to the contract; author the eight clips; loop vs once as in `RigController`.
**Verify:** opens in Blender with 8 named actions, ≤ 30 bones, ≤ 5k triangles, one material.

### Unit 5.29 — Contract check and pipeline

**Tasks:** export, `npm run assets:build`, `assets:check`, `assets:fit` (it already calls `checkAvatarJson`);
also check the atlas is 512×512 (open item from Spec 31).
**Verify:** passes; a copy with a missing clip, wrong height or extra material fails with a clear message.

### Unit 5.30 — In-game animation and LOD check

**Tasks**

1. Walk, run, sit, kneel, pray, wave and bow, local and remote, with two tabs.
2. Check no foot sliding, cross-fades without a pop, one-shot emotes hold the last frame, late joiner sees
   the correct pose.
3. A crowd: nearest N rigged, others capsules, 1 m hysteresis, no hitch when switching; no leaked mixers
   or skeletons after 10 join/leave cycles.
4. Name tag and bubble anchors on every preset.

**Verify:** draw calls and frame rate with 12 rigged avatars recorded for Spec 42; `typecheck`, `lint`,
`format:check`, `test`, `build` pass.

## 7. Invariants that apply

- Avatar ≤ 5k triangles, one material, 512² atlas (#8)
- No `set` or allocation in `useFrame`; dispose mixers and skeletons
- Server is unaffected: `anim`, `emote` and `seatId` messages unchanged

## 8. Definition of done

- [ ] Units 5.28–5.30 verified
- [ ] The game draws the real avatar, the capsule only as fallback and far look
- [ ] Contract check passes in the pipeline and fails on bad files
- [ ] Licence row for the avatar; no hand-edited generated file
- [ ] Docs updated; proposal to tick the plan item written in the tracker

## 9. Open questions (defaults used)

- Who makes the rig and clips, and under which licence? Default: the user decides before work starts.
- One body per preset or one scaled base? Default: one base, three scales, until the art says otherwise.
