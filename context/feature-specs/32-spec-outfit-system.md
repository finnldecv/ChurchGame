# Feature Spec 32 — Outfit System (Phase 5, part 4 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.9 Outfit style in the shared model and the server, 5.10 Color swap, mesh variants and the creator |
| **Estimate** | ≈ 3 days of code. The outfit meshes come from the user or an artist. |
| **Status** | Not started |
| **Depends on** | Spec 31 — Rigged avatar (and through it Specs 29 and 33) |
| **Blocks** | Spec 37 — Performance pass |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. **Spec 32 — Outfit system** (this spec): units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

## 1. Goal

The plan asks for "material color swaps + a few mesh variants". Today a player has a body preset
and one of eight outfit colors, drawn on a capsule. This spec makes the color swap work on the
rigged model's outfit parts only (skin and the rest keep their color), and adds a small set of
outfit **styles**: mesh variants a player picks in the creator. Everything stays cosmetic.

**Done when:** in the avatar creator a player picks body, outfit style and outfit color and sees
the rotating preview change at once. After joining, other players see the same style and color on
the rigged avatars and the same color on the far capsules. The choice is remembered on the device
and survives a reload. An older client (no style) and a script join still work and get the default
style. A style or color the server does not know is refused with `invalid_avatar`, like today. The
rig keeps one material in the asset and the budget numbers do not move.

## 2. References

- `context/architecture.md` — Avatar in the join options (Spec 20: ids only, hex and scales stay
  in `shared`, unknown ids read as the default), Storage Model (`church.avatar`, read field by
  field, Spec 21), Invariants 1, 4, 6
- `context/code-standards.md` — TypeScript (zod at the boundary, localStorage untrusted), React &
  R3F (no allocation in `useFrame`), 3D Assets (one material, 512² atlas)
- `context/ui-context.md` — Avatar creator, `RadioGroup`/`RadioCard`, `Swatch`
- `context/ai-workflow-rules.md` — Networked features: shared → server + test → client `net/` →
  UI/3D. Religious content is never invented.
- `docs/project-plan.md` §2.3 (outfit colors), §4.3 (`outfitPreset`, `outfitColor`), §5 Phase 5
  and Phase 6 (unlockable outfits later)
- Specs 20 and 21 (avatar creator and persistence), Spec 31 (rig), Spec 13 (remote registry)

## 3. Scope

### In scope

- `OUTFIT_STYLES` in `shared`, the `outfitStyle` field in the join options, the room state and the
  zod schema, with a safe default for older clients
- Server: validate, store in `Player`, test
- Client: persistence, remote registry, color swap on the outfit parts, style variants, the
  creator's new control and preview

### Out of scope

- Skin, hair, face or accessories
- Unlockable outfits and candle styles (Phase 6). The list can carry an `unlock` field later
- Changing the look inside the hall (still "rejoin to change", an open question from Spec 21)
- New network messages. The look is a join option, as now
- Final outfit names, which are a content decision

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Style data | `shared/src/avatar.ts`: `OUTFIT_STYLES` (`{ id, label }`), `DEFAULT_AVATAR.outfitStyle`, `isOutfitStyleId`, `outfitStyleFor`. The list is a few styles (default 3). | Same pattern as `BODY_PRESETS` and `OUTFIT_COLORS` |
| Ids | Neutral and stable: `outfit-1`, `outfit-2`, `outfit-3`, with placeholder labels "Style 1…3" until the user names them. Ids are never reused or renamed. | Names that sound like vestments would be invented religious content |
| Field | `outfitStyle` on `avatarSchema`, `Player.outfitStyle`, `RemoteView`, `playerStore.avatar`. Optional in the join options. | Mirrors `bodyPreset` and `outfitColor` |
| Back-compat | A missing `outfitStyle` means the default. A present but unknown id is refused in `onAuth` with `invalid_avatar` (the Spec 20 path). Extra properties are dropped as before. | An old client keeps joining |
| Storage | `church.avatar` stays `{ v: 1, bodyPreset, outfitColor }` plus `outfitStyle`. It is read **field by field**, so a record without the new field keeps its body and color and takes the default style. **No version bump.** | Spec 21 rules |
| Style in the model | The avatar GLB holds one skinned mesh **per style** (`outfit_1`…`outfit_3`) on the same skeleton and atlas, plus the shared body mesh. Only the chosen style is `visible`. | One skeleton, one atlas, no re-skinning |
| Draw calls | Body + one style = 2 draw calls per rigged avatar (plus shadows), unless the artist merges body into each style. The artist chooses; the pipeline check counts visible meshes. Recorded in Spec 37. | Budget |
| Color swap | A per-vertex mask (a custom glTF attribute `_OUTFIT_MASK`, 1 on outfit parts, 0 on skin and hair) and a small `onBeforeCompile` patch: `diffuse = mix(base, base * outfitColor, mask)`. Each rigged avatar gets a clone of the one GLB material with its own `outfitColor` uniform. The shader program is shared, so the clone is cheap. | "1 material" in the asset, per-avatar color without extra textures. Verify GLTFLoader keeps the custom attribute. |
| Far look | The instanced capsule keeps `setColorAt` with the outfit color (Spec 20). The style is not shown at distance. | Cheap |
| Color list | `OUTFIT_COLORS` unchanged (eight colors). The mask multiplies a **neutral light** base, so colors read true. The artist paints outfit parts in a light neutral. | Colors stay the shared game data |
| Creator | A new "Outfit style" `RadioGroup` between Body and Outfit color, `RadioCard`s with a small silhouette and the label, keyboard behavior as in Spec 20. The preview shows the style. At 375 × 667 the modal must still fit (scroll inside the modal is allowed, with a note in the verify step). | Existing patterns |
| Draft | `avatarDraftStore` gains `outfitStyle`; `reset()` reads the saved choice (Spec 21). | Same flow |
| Creating a look | No client-side invented outfits: only ids in the shared list. | Server validates anyway |
| Phase 6 | The saved record later moves to the `Avatar` table. The field is already there. | Plan §4.4 |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ avatar.ts                       # OUTFIT_STYLES, outfitStyle in avatarSchema (+ tests)
apps/server/src/rooms/
├─ schema/Player.ts                # + outfitStyle
├─ ChurchRoom.ts                   # onAuth/onJoin carry it
├─ ChurchRoom.avatar.test.ts       # + style cases
apps/client/src/
├─ net/avatarChoice.ts             # + outfitStyle, field by field (+ tests)
├─ net/ownSpawn.ts, remotePlayers.ts, connection.ts   # read and pass the field
├─ stores/avatarDraftStore.ts, playerStore.ts         # + outfitStyle
├─ game/avatar/outfitMaterial.ts   # mask shader patch, per-avatar uniform (+ tests)
├─ game/avatar/AvatarRig.tsx       # style visibility + color
├─ ui/modals/AvatarCreatorModal.tsx                   # + Outfit style group
```

## 6. Implementation units

---

### Unit 5.9 — Outfit style in the shared model and the server

**Boundary:** `packages/shared/src/avatar.ts`, `apps/server/src/rooms/`

**Tasks**

1. `OUTFIT_STYLES`, `DEFAULT_AVATAR.outfitStyle`, `outfitStyleFor` (+ tests: ids unique, default
   in the list, unknown id reads as the default, the schema accepts a missing field and refuses an
   unknown one).
2. `Player.outfitStyle`, `onAuth`/`onJoin` (`client.auth` carries it), the existing `invalid_avatar`
   path covers it.
3. Room tests (+ in `ChurchRoom.avatar.test.ts`): default when absent, a valid style visible to a
   second client, an unknown style refused with no `Player`, a bad token still reads as
   `invalid_token`, extra properties dropped, the speed limit is the same for every style.

**Verify**

- A script joins with and without `outfitStyle`: both work. With `"x"`: refused, no `Player`.
- `npm test`, `npm run typecheck` and `npm run lint` pass. No message other than the join options
  changed.

---

### Unit 5.10 — Color swap, mesh variants and the creator

**Boundary:** `apps/client/src/{net,stores,game/avatar,ui/modals}/`

**Tasks**

1. `avatarChoice.ts`: the new field, read on its own (+ tests: old record without the field, bad
   value, wrong version, throwing storage).
2. Carry the field through `connection.ts`, the own entry reader, `remotePlayers.ts` and the
   stores. On `invalid_avatar` the draft resets to the default as today.
3. `outfitMaterial.ts` (+ tests of the pure parts: the mask mix function, the per-avatar uniform
   object is created once) and `AvatarRig.tsx` style visibility.
4. The creator's "Outfit style" group and the preview.
5. Update the style guide section 5 with the outfit mask and the mesh names; add them to the
   pipeline budget check (the three style meshes exist, the mask attribute exists).

**Verify**

- Creator: change style and color, the preview follows at once. Reload: the choice is back. Edit
  `church.avatar` in DevTools to remove the field: body and color stay, style is the default.
- Two browser contexts: each sees the other's style and color on the rigged avatars and the color
  on far capsules. Skin and hair keep their color for all eight outfit colors.
- 375 × 667: the creator fits or scrolls inside the modal, controls are 44 px.
- Draw calls with 12 rigged avatars of mixed styles are within the Spec 31 numbers plus the
  recorded extra mesh per avatar.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` pass.

## 7. Invariants that apply

- **#1 Validation:** the join options and the stored value go through zod.
- **#4 Shared definitions:** ids and the list in `shared` only. Hex values and shapes stay with
  each side's lookup.
- **#6 Server authority:** the server validates the look, the client only suggests it.
- **#8 Budget:** the asset keeps one material and its atlas.

Code standards to watch: localStorage is untrusted (field by field, never throws), no allocation
in `useFrame`, named exports, controls 44 px.

## 8. Definition of done

- [ ] Units 5.9 and 5.10 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/architecture.md` updated (the field, the join options, the mask shader, storage)
- [ ] `context/ui-context.md` updated (the creator's new group)
- [ ] `context/progress-tracker.md` updated; proposal for `docs/project-plan.md` §4.3 (`Player`
      draft gets `outfitStyle`)

## 9. Open questions (defaults used)

- How many styles, and what they are called. Default: three placeholders, ids `outfit-1..3`.
- Should styles depend on the body preset (a child outfit)? Default: every style fits every body.
- Skin tone or hair options. Not in the plan's list. Default: none.
- Does the far capsule need to hint at the style? Default: no.
