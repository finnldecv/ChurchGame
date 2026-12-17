# Feature Spec 20 — Avatar Creator (Phase 3, part 6 of 7)

| | |
|---|---|
| **Phase** | 3 — Social layer (`docs/project-plan.md` §5) |
| **Units** | 3.11 Shared avatar definitions, server fields and avatar rendering (local and remote), 3.12 Avatar creator modal with a rotating preview |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 19 — Emote wheel (the pose and instancing code it extends) |
| **Blocks** | Spec 21 — Avatar persistence & phase verification |

Phase 3 is split into seven specs:

1. Spec 15 — Moderation v1: unit 3.1
2. Spec 16 — Chat & speech bubbles: units 3.2–3.4
3. Spec 17 — Mute & block: units 3.5–3.6
4. Spec 18 — Report a player (and the first Prisma setup): units 3.7–3.8
5. Spec 19 — Emote wheel: units 3.9–3.10
6. **Spec 20 — Avatar creator** (this spec): units 3.11–3.12
7. Spec 21 — Avatar persistence & phase verification: units 3.13–3.14

## 1. Goal

Replace the join modal with the avatar creator from the core user flow: pick a
body preset, an outfit color and a display name, see a rotating preview, then
press "Enter the church". Everyone in the hall sees each player with the body
shape and outfit color they chose.

**Done when:** two tabs join with different body presets and colors, and each
tab sees the other's avatar with the right shape and color (and its own the
same). The creator shows a rotating preview that updates at once when a choice
changes. An invalid avatar in the join options is refused by the server.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Core User Flow step 2 ("pick a body preset, an
  outfit color and a display name, then press Enter the church"), Features
  ("Avatar creator: body presets, outfit color palette, display name")
- `context/ui-context.md` — "Avatar outfit colors are game data defined in
  `packages/shared`, not UI tokens", Layout (modals ~420 px, full-screen sheet on
  mobile), Component Library (`Swatch`, `Modal`, `TextField`, `Button`), Border
  Radius (swatches `rounded-full`), Typography
- `context/architecture.md` — Auth and Access Model (`onAuth`), Invariants 1, 4,
  5, 6 and 8
- `context/code-standards.md` — React three fiber rules, 3D Assets (avatar
  budget: ≤ 5k triangles, one material), Styling (16 px inputs, 44 px targets)
- `context/ai-workflow-rules.md` — "Grey-box first", split rules
- `docs/project-plan.md` §4.3 (state draft: `outfitPreset`, `outfitColor`), §5
  Phase 3, §6 (performance budget, avatar budget)

## 3. Scope

### In scope

- Shared definitions: body presets and the outfit color palette (**game data**)
- Join options carry the avatar. `Player` gets two fields.
- The placeholder capsule avatar changes shape and color by preset and color,
  for the local player and for remote players
- The creator modal (replaces `JoinModal`'s body), with a preview
- A draft store while the modal is open

### Out of scope

- Remembering the choice and sending the saved choice on join (Spec 21). Here
  the modal starts from the default every time.
- Changing the avatar after joining (rejoin to change it, see Spec 21's open
  question)
- Final models, textures, hair, faces, accessories, unlockable items
  (Phase 5 and post-MVP). Presets are placeholder shapes.
- Skin tone, hair color, clothing styles. The plan lists body presets and
  outfit colors only.
- Gendered wording beyond what the plan gives ("child, man, woman" as examples).
  The final preset list is a **content decision**, recorded as an open question.
- Account-linked avatars (Phase 6 `Avatar` table)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Field names | `bodyPreset` and `outfitColor`. The plan draft names them `outfitPreset` and `outfitColor`, but its own text and the overview call the first one a **body** preset, so the name follows that. Record the deviation. | Avoids a misleading name |
| Body presets | `BODY_PRESETS` in `shared/avatar.ts`: `child`, `man`, `woman`, each `{ id, label, heightScale, widthScale }`. Initial look: child 0.75 / 0.85, man 1.0 / 1.05, woman 0.95 / 0.9. Final list and wording is an open question. | The plan says "e.g. child, man, woman" |
| Outfit colors | `OUTFIT_COLORS`: 8 entries `{ id, label, hex }`. Initial set (warm, readable on the sky and the nave): terracotta `#C0705A`, gold `#D9A441`, olive `#8A9A5B`, forest `#4E7A5A`, sky `#6FA3CF`, indigo `#4A5E9A`, plum `#7D5A8C`, ivory `#EDE3CF`. Tune by eye in the scene. | Game data in `shared`, never UI tokens (`ui-context.md`) |
| Wire format | Ids only: `avatar: { bodyPreset, outfitColor }`. The hex values stay in `shared` and are looked up on each side. | Small messages, one source of truth |
| Default | `DEFAULT_AVATAR = { bodyPreset: "man", outfitColor: "gold" }`. A neutral choice for old clients, scripts and the first visit. | Used until a choice is made |
| Join options | `joinOptionsSchema` gains `avatar: avatarSchema.optional()`. Missing → `DEFAULT_AVATAR` (an older client or a script still joins). Present but invalid → the join is refused with `ServerError(400, INVALID_AVATAR_MESSAGE)`, a **separate** error so the client does not clear its token. | Fail closed on bad input, stay compatible when absent |
| Server state | `Player.bodyPreset` and `Player.outfitColor` strings, written in `onJoin` from `client.auth`, never changed afterwards in this phase. | Minimal state |
| Collider and gameplay | The physics capsule and `PLAYER_HEIGHT` do **not** change with the preset. Presets only scale the drawn capsule around the feet. Speed, bounds and validation are the same for everyone. | A child avatar must not be able to squeeze through what a man cannot, and the server cannot check it |
| Feet offset | The drawn avatar scales from the feet, so `y` (feet height) from Spec 12 stays right. | Spec 12's note about the feet offset |
| Local avatar | Reads its own preset and color from `playerStore.avatar`, set by `net/` from its own `Player` entry after join. | Server authority, same path as remote |
| Remote avatars | The two `instancedMesh`es from Spec 13 use **per-instance color** (`setColorAt`) and a per-instance scale in the matrix. Draw calls stay the same. `needsUpdate` is set only when an instance color changes (join), not per frame. | Draw-call budget |
| Registry | `remotePlayers.ts` carries `bodyPreset` and `outfitColor` with the pose. The values are read when a player is added and on change. Unknown ids (a newer server) fall back to the default look. | Robust against version skew |
| Nose box | The placeholder nose (the facing indicator) keeps its color, so direction stays readable. | Keep what already works |
| Modal | The existing `JoinModal` becomes `AvatarCreatorModal`: not dismissible, ~420 px, full-screen sheet under 640 px. From top to bottom: heading "Choose how you look", rotating preview, body presets as a radio group of three cards (text label + small silhouette), outfit colors as a radio group of swatches, display name field (existing rules from Spec 11), primary button "Enter the church". | `ui-context.md` and Core User Flow step 2 |
| Radios | Presets and swatches are a native-like `radiogroup` (Radix Radio Group or equivalent): arrow keys move, a visible focus ring, the selected item has a text or check mark, **never color alone**. Swatches have `aria-label` = the color label. | Accessibility |
| `Swatch` | New primitive in `ui/components/`: `rounded-full`, 44 px target, check icon on the selected one. | Listed in `ui-context.md` |
| Preview | A second small `<Canvas>` inside the modal (about 160 × 200 px), `dpr` 1, no shadows, one light, a slowly rotating avatar made by a shared `AvatarModel` component (the same look functions as the world). It mounts when the modal opens and **unmounts when it closes**. `prefers-reduced-motion` stops the rotation. | Two WebGL contexts are acceptable on desktop. Mobile is checked in the verify steps. |
| Preview fallback | If the second canvas costs frames on the *Super light* check, switch the preview to `frameloop="demand"` and invalidate at about 30 fps, or pause the world canvas while the modal is open. Decide from the measurement, record it. | Do not guess |
| Draft store | `stores/avatarDraftStore.ts`: `bodyPreset`, `outfitColor`, setters, `reset`. The modal reads it with selectors. | One store per concern |
| Copy | Only the words the spec gives: heading, field labels, the button, existing join errors. No religious wording. | `ai-workflow-rules.md` |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ avatar.ts                    # BODY_PRESETS, OUTFIT_COLORS, DEFAULT_AVATAR, avatarSchema, lookup helpers (+ tests)
├─ api.ts                       # + INVALID_AVATAR_MESSAGE
├─ joinOptions.ts               # + avatar (optional)
└─ index.ts
apps/server/src/rooms/
├─ schema/Player.ts             # + bodyPreset, outfitColor
├─ ChurchRoom.ts                # onAuth validates the avatar, onJoin writes it
└─ ChurchRoom.avatar.test.ts
apps/client/src/
├─ net/
│  ├─ connection.ts             # joinChurch(name, avatar), own avatar into playerStore, errors
│  ├─ remotePlayers.ts          # carry bodyPreset and outfitColor
│  └─ ownSpawn.ts               # readOwnAvatar (pure, + tests)
├─ stores/
│  ├─ playerStore.ts            # + avatar
│  └─ avatarDraftStore.ts       # + tests
├─ game/avatar/
│  ├─ avatarLook.ts             # + scaleFor(preset), colorFor(id) (pure, + tests)
│  └─ AvatarModel.tsx           # drawn capsule used by the preview (and the local avatar)
├─ game/player/PlayerAvatar.tsx # use the local avatar's look
├─ game/remote/RemotePlayers.tsx# per-instance color and scale
└─ ui/
   ├─ components/Swatch.tsx     # + RadioGroup helper if needed
   ├─ modals/AvatarCreatorModal.tsx   # replaces JoinModal.tsx (rename, keep joinState.ts)
   ├─ modals/AvatarPreview.tsx  # the second Canvas
   └─ joinState.ts              # unchanged behavior
```

## 6. Implementation units

---

### Unit 3.11 — Shared avatar data, server fields and rendering

**Boundary:** `packages/shared/`, `apps/server/src/rooms/`,
`apps/client/src/{net,stores,game}/`

No new UI in this unit. Verify with SDK clients and the existing modal (which
keeps joining with the default avatar).

**Tasks**

1. Shared `avatar.ts` with the presets, the palette, `DEFAULT_AVATAR`,
   `avatarSchema`, lookup helpers that fall back to the default for unknown
   ids (+ tests: every palette id is unique, every hex is valid, the default
   exists, schema accepts/rejects).
2. `joinOptionsSchema` gets the optional `avatar`. `INVALID_AVATAR_MESSAGE` in
   `api.ts`. Keep the existing tests green.
3. Server: `onAuth` returns the avatar (or the default); an invalid avatar →
   `ServerError(400, INVALID_AVATAR_MESSAGE)`. `Player` fields. `onJoin` writes
   them. Room tests: default when absent, valid avatar stored and visible to
   a second client, invalid preset and invalid color refused with no `Player`,
   extra properties in the payload ignored, spawn and validation unaffected by
   the preset (same speed limit for all).
4. Client: `connection.ts` accepts the avatar in `joinChurch`, reads the own
   avatar into `playerStore`, handles the new error as a join error (no token
   clearing). `remotePlayers.ts` carries the two ids.
5. `avatarLook.ts`: `scaleFor`, `colorFor` (pure, tested). `PlayerAvatar` and
   `RemotePlayers` use them: the local capsule scales around the feet, remote
   instances get per-instance color and scale. Set the instance color once on
   add or change, not each frame.
6. Hidden players (Spec 17) and distance culling still apply.

**Verify**

- SDK script: join as `child` + `plum` and as `woman` + `sky`. Each client's
  state shows both players' fields. A bad id is refused.
- Browser, two tabs joined by script options (temporary, removed afterwards):
  each tab shows the other's avatar with the right height, width and color, and
  the nose still shows the facing direction.
- A child-sized avatar stands on the floor (feet not sunk and not floating),
  walks through the nave doorway like everyone, and cannot pass a wall.
- Draw calls and triangles unchanged from the Spec 13 numbers on all three
  presets.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 3.12 — Avatar creator modal with a rotating preview

**Boundary:** `apps/client/src/ui/`, `apps/client/src/stores/`,
`apps/client/src/game/avatar/`

**Tasks**

1. `Swatch` primitive and a small radio-group wrapper (Radix Radio Group, added
   as a dependency if needed). Pinned version recorded.
2. `avatarDraftStore` (+ tests): starts from `DEFAULT_AVATAR`, setters validate
   against the shared lists.
3. `AvatarPreview`: second `<Canvas>` mounted only while the modal is open,
   showing `AvatarModel` rotating slowly (about 20°/s), updating at once when
   the draft changes, and disposing everything on unmount. Reduced motion stops
   the rotation.
4. `AvatarCreatorModal` (rename of `JoinModal`): layout as in §4. The name field
   keeps the Spec 11 rules (validate on submit and blur, "Joining…", friendly
   errors, Retry) and the Spec 15 "name can't be used" message. "Enter the
   church" passes `(name, draft)` to `joinChurch`. Focus starts in the name
   field if empty, otherwise on the button.
5. The modal stays hidden while reconnecting and shows "Rejoin" after a lost
   connection, as in Spec 14.
6. Under 640 px the modal is a full-screen sheet and the preview shrinks to fit
   with the controls reachable without a second scroll area on a 667 px-tall
   screen (iPhone SE size).

**Verify**

- Open the app: loading screen, then the creator. The preview rotates. Changing
  preset or color updates the preview immediately.
- Join as `child` + `indigo` in tab A and `woman` + `terracotta` in tab B. Each
  tab shows the other's look and its own.
- Keyboard only: Tab through name, presets (arrow keys inside the group),
  colors, and the button. Selected items show a check or text, not color only.
  Screen reader names are read for swatches.
- Name validation, the "can't be used" message and the failed-join Retry all
  still work.
- 375 × 667: nothing is cut off, no horizontal scroll, input text 16 px, targets
  44 px.
- Close and rejoin repeatedly: the preview canvas is created and destroyed each
  time (check that the number of WebGL contexts and the heap do not grow).
- On *Super light* (DevTools 6× CPU throttle) the world frame rate with the
  creator open is recorded. If it drops visibly, apply the fallback in §4 and
  record the choice.
- No new console errors beyond the two known warnings (a second canvas may
  repeat the `THREE.Clock` one).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#1 Validation:** the avatar in the join options is validated by zod in
  `onAuth` before it is used.
- **#2 Moderation:** the display name still goes through the Spec 15 filter.
  Avatar fields are ids, not free text.
- **#4 Shared definitions:** presets, palette, default, schema and error message
  live in `shared`.
- **#5 Networking boundary:** only `net/` joins. The modal calls `joinChurch`
  from `net/`.
- **#6 Server authority:** the server writes `Player.bodyPreset` and
  `outfitColor`. The preset gives no gameplay advantage.
- **#8 Budget:** the avatar stays one material, ≤ 5k triangles, with no draw
  call increase. The preview canvas is measured.

Code standards to watch: no allocation in `useFrame`, dispose on unmount,
selectors, tokens (no hardcoded hex in components; the palette lives in
`shared`), named exports.

## 8. Definition of done

- [ ] Units 3.11 and 3.12 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No new console errors, and no visible frame-rate drop on the *Super
      light* preset with the creator closed
- [ ] `context/architecture.md` updated: `Player.bodyPreset` and `outfitColor`,
      `avatar` in join options, the avatar error
- [ ] `context/ui-context.md` updated: creator modal, `Swatch`, preview
- [ ] `context/progress-tracker.md` updated: palette and preset values as
      shipped, the preview decision and measurement, the field-name deviation,
      the open question on the final preset list
