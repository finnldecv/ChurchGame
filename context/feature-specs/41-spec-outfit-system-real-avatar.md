# Feature Spec 41 — Outfit System on the Real Avatar (Phase 5 leftovers, part 4 of 5)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5), unticked item "Outfit system" |
| **Units** | 5.31 Outfit meshes and mask, 5.32 In-game look and creator preview |
| **Estimate** | ≈ 3–5 days of art, ≈ 1–2 days of code and checks |
| **Status** | Not started |
| **Depends on** | Spec 40 (real avatar), Spec 32 (outfit code), Spec 38 (palette) |
| **Blocks** | Spec 42 |

Phase 5 leftovers: 38 Art direction sign-off, 39 Real church and props models, 40 Real rigged avatar,
**41 (this)**, 42 Real-device performance and Phase 5 verification.

## 1. Goal

Run the outfit system on a real model. Spec 32 built color swaps and style meshes against the fixture: the
mask shader, the style meshes and the creator preview have never run on real art. This spec adds the three
`outfit_N` meshes and the `_OUTFIT_MASK` attribute to the real avatar and checks them by eye.

## 2. References

- `context/art-style-guide.md` section 13 (`outfit_N` meshes, `_OUTFIT_MASK` attribute)
- Spec 32 entry in the tracker (decisions: far capsule shows color only, 2 draw calls per rigged avatar)
- `apps/client/src/game/avatar/` (outfit mask shader, style selection), avatar creator modal (Spec 20)
- `shared/` outfit fields: `outfitPreset`, `outfitColor`, `outfitStyle`

## 3. Scope

### In scope

- Three style meshes `outfit_1..3` skinned to the same skeleton, and a mask attribute so color tints only
  clothes (not face, skin, hair)
- Checking every body preset × style × color in game and in the creator preview
- Recording the draw call cost (body + one style = 2 per rigged avatar) and merging if needed

### Out of scope

- Skin or hair options (default none), unlockable items (Phase 6), new color palette (Spec 38)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Tint | Mask attribute drives color; face and skin never tinted | Spec 32 design |
| Styles | Three neutral ids `outfit-1..3`, labels "Style 1..3", all fit every body | Spec 32 default |
| Far look | Capsule with color only, no style | Budget |
| Draw calls | Body + style = 2 calls; the artist may merge body into each style to get 1 | Spec 37 must record it |
| Protocol | No message change; fields already validated by zod on the server | Invariant #1 |

## 5. Files changed

```
assets-src/export/avatar/avatar-base.glb   # re-exported with outfit meshes and mask
apps/client/public/assets/**               # written by the pipeline
apps/client/src/game/avatar/…              # only fixes real files require
context/art-style-guide.md                 # section 13 notes, licence
context/progress-tracker.md
```

## 6. Implementation units

### Unit 5.31 — Outfit meshes and mask (art)

**Tasks:** model three styles on the skeleton; paint the mask; export; `assets:build`, `assets:check`,
`assets:fit` (the contract must still pass with the added meshes).
**Verify:** triangles and bones still within contract; a file missing a style or the mask is rejected with
a clear message or falls back to the base look.

### Unit 5.32 — In-game look and creator preview

**Tasks**

1. In the creator, cycle every body preset × style × color; the rotating preview matches the in-world look.
2. Two tabs: the remote player's style and color match; late joiners see the same.
3. Confirm no tint on face and skin; contrast of the outfit against the scene palette is readable.
4. Re-check persistence: choice saved to localStorage and sent on join (Spec 21 flow).

**Verify:** draw calls with 12 rigged avatars recorded for Spec 42; `typecheck`, `lint`, `format:check`,
`test`, `build` pass.

## 7. Invariants that apply

- #8 Budget (one material for the avatar, ≤ 5k triangles including outfit)
- Server validates the outfit fields; no user text involved
- No allocation in `useFrame`; dispose the materials and geometries created per avatar

## 8. Definition of done

- [ ] Units 5.31 and 5.32 verified
- [ ] Every body × style × color looks right in the creator and in the world
- [ ] Contract and pipeline checks pass
- [ ] Draw call cost recorded; decision to merge or not recorded
- [ ] Docs updated; proposal to tick the plan item written in the tracker

## 9. Open questions (defaults used)

- Do styles depend on the body preset? Default: no.
- Any skin or hair option? Default: none.
