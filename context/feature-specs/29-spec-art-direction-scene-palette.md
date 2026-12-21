# Feature Spec 29 — Art Direction and Scene Palette (Phase 5, part 1 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.1 Style guide and palette decisions, 5.2 Scene palette module and grey-box recolor |
| **Estimate** | ≈ 2 days of code, plus the time the user needs to decide the style questions |
| **Status** | Not started |
| **Depends on** | Spec 28 — Ambient audio & Phase 4 verification (Phase 4 complete) |
| **Blocks** | Specs 30, 31, 32 (art), 34 (UI pass), 36 (lighting) |

Phase 5 is split into nine specs, one per item of the plan's Phase 5 checklist:

1. **Spec 29 — Art direction and scene palette** (this spec): units 5.1–5.2
2. Spec 30 — Church and props models (Blender): units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles (optional item): units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22. It holds the
   **phase "done when"** and the **phase definition of done**.

**Build order is not the number order.** Specs 33 (pipeline) and 35 (mobile) need no art, so they
can be built while the art is still being made. Recommended order: 29, 33, 35, 34, 30, 31, 32, 36,
37. Spec 33 must precede 30–32 for anything to ship.

## 1. Goal

One written art direction and one place in the code where the world's colors live, so every
later model, texture and effect is judged against the same rules. Nothing is modelled here. The
grey-box church is recolored with the palette so the mood can be reviewed early, and so that
swapping in real models later does not change the feel.

**Done when:** `context/art-style-guide.md` exists with the user's answers to its open points
recorded. The scene's colors (sky, fog, ground, walls, floors, furniture, lights) come from one
module. The recolored grey-box shows the warm palette in all four areas on all three presets. A
contrast audit of the UI tokens is written down with its numbers. No hardcoded color remains in
`game/scenes/` outside the module.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — design pillars, "Original art, characters, UI and music, made
  by us or properly licensed"
- `context/ui-context.md` — Theme and Colors (the token table is the UI side of the palette),
  Typography, Border Radius
- `context/code-standards.md` — Styling (no hardcoded hex in components), 3D Assets
- `context/ai-workflow-rules.md` — "Grey-box first", Handling Missing Requirements ("Religious
  content … is never invented"). **Protected: `assets-src/**` and `apps/client/public/assets/**`.**
- `docs/project-plan.md` §7 (style, palette, originality, audio, asset sources), §6 (budget),
  §10 (risk: art takes longer than code), §11 (open questions: name, denomination)
- Spec 05 (grey-box church, `greyboxShared.ts`), Spec 04 (`sceneConstants.ts`), Spec 08 (presets)

## 3. Scope

### In scope

- `context/art-style-guide.md`: a new context file holding the art rules (see §4)
- A client-only `game/scenes/palette.ts` and moving every scene color into it
- Recoloring the grey-box church, sky, fog, ground and furniture with the palette
- A contrast audit of the UI tokens against their backgrounds (WCAG AA), recorded, not silently
  changed
- Guidance, in the guide, for what the user or artist must supply and in which format

### Out of scope

- Any model, texture, rig, animation or sound (Specs 30–32, 36)
- The final game name, logo and any brand mark (open question). The loading screen keeps the
  working title
- Denominational content: symbols, figures, inscriptions, stained-glass imagery with meaning
  (see the "Not invented" rule below)
- Changing the UI token values. A failing contrast pair is **proposed** in the tracker and
  `ui-context.md` is changed only after the user agrees
- Changing the outfit color palette (shared game data, owned by Spec 32)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Guide file | New `context/art-style-guide.md`, linked from `ui-context.md` and `architecture.md`. | The plan's §7 is a paragraph. The rules need a home that every later spec reads. |
| Guide sections | (1) Style and shape language, (2) Palette with named swatches, (3) Materials and surface rules, (4) Scale, axes and pivots, (5) Poly, texture and atlas budgets per asset class, (6) Naming, (7) Lighting mood, (8) Originality and licences, (9) Not-invented list, (10) Review checklist. | Spec 30 and 31 each cite a section. |
| Style (initial) | Soft, warm, stylized low-poly, rounded shapes, flat or gently gradient surfaces, no outlines, no photo textures, chibi proportions for avatars. | Plan §7. The user confirms or changes it. |
| Palette (initial, tunable) | Named swatches derived from the UI tokens so UI and world agree: warm white stone, cream plaster, warm wood, gold, stained-glass blue, leaf green, grass green, path stone, sky. Values are written in the guide and in `palette.ts` once. | Plan §7: creams, golds, soft blues, greenery. |
| Where colors live | `game/scenes/palette.ts`: `PALETTE` (an `as const` object of named `#RRGGBB`) and small derived helpers. `sceneConstants.ts`, `greyboxShared.ts`, `furnitureParts.ts` and `Church.tsx` import from it. | One place, like `OUTFIT_COLORS` in `shared`. Client only: the server never needs scene colors. |
| Scale and axes | 1 unit = 1 m, Y up, floor at y = 0, the player 1.4 m (`PLAYER_HEIGHT`), pivots at the floor center of each object, an object faces +Z in Blender's export (glTF exporter converts), sizes match the footprints in `shared/furniture.ts` and `shared/world.ts`. | The shared layout stays the source of truth. Models fit it, not the other way round. |
| Asset classes | `area` (floor, walls, architecture), `prop` (pew, bench, stand, boards), `decor` (trees, lanterns), `avatar`, `fx`. Each has limits for triangles, materials, atlas size and file size in the guide. | Spec 33 turns this table into a checker. |
| Initial class limits | Whole visible church ≤ 60k triangles, avatars (rigged, near) ≤ 30k, props and fx ≤ 10k, on screen at once. Per avatar ≤ 5k, 1 material, 512² atlas. Props share one 1024² atlas. | Fits plan §6: ≤ 100k (Super light) with margin. Initial values, measured in Spec 37. |
| Not invented | The guide lists what must not be designed without the user: crosses and other symbols, figures, statues, saints, icons, inscriptions, scripture on models, vestments, altar furnishings with doctrinal meaning. Until the user supplies them: plain shapes only (an altar is a plain stone table). | `ai-workflow-rules.md`: religious content is never invented. |
| Originality | Every asset records a source and licence in the guide's table (own work, purchased, CC0 with URL). Nothing is copied from another game. | Plan §7 |
| Contrast audit | A small pure test computes the WCAG ratio for each text/background token pair in `ui-context.md` (text on surface, muted on surface, inverse on the HUD pill over the brightest and darkest sky). The numbers go in the guide and tracker. | Evidence, not a guess. |
| Presets | The palette is the same on every preset. Presets change only shadows, resolution, effects (Spec 08). | Art stays consistent across devices |

## 5. Files created or changed by this spec

```
context/
├─ art-style-guide.md              # new
├─ ui-context.md                   # + link to the guide, contrast results
apps/client/src/game/scenes/
├─ palette.ts                      # new: PALETTE, helpers (+ tests)
├─ sceneConstants.ts               # colors now read from the palette
├─ greyboxShared.ts                # idem
├─ Church.tsx, areas/*.tsx         # idem, no literal colors left
apps/client/src/game/interactables/
└─ furnitureParts.ts               # part colors from the palette
apps/client/src/ui/
└─ contrast.test.ts                # token pair contrast ratios
```

## 6. Implementation units

---

### Unit 5.1 — Style guide and palette decisions

**Boundary:** `context/` only. No code.

**Tasks**

1. Write `context/art-style-guide.md` with the ten sections of §4, using the initial values.
2. Ask the user the style questions that cannot be answered from the plan (list in §9) and record
   each answer, or the default used, next to the rule it affects. **Do not decide them silently.**
3. Fill the licence table with the sources the user already has (may be empty).
4. Describe exactly what the user or artist delivers for Specs 30–31: file format (Blender
   source in `assets-src/`, a raw `.glb` export in `assets-src/export/`), naming (kebab-case,
   `area-nave.glb`, `prop-pew.glb`, `avatar-base.glb`), axes and units, and the class limits.
5. Add the open questions of this spec to `progress-tracker.md`.

**Verify**

- Each limit in the guide traces to plan §6 or `code-standards.md` (3D Assets) or is marked
  "initial value".
- The Not-invented list is present and the guide contains no symbol, figure or text of religious
  meaning.
- The user has seen the guide. A decision they have not made is marked "default, open".

---

### Unit 5.2 — Scene palette module and grey-box recolor

**Boundary:** `apps/client/src/game/scenes/`, `game/interactables/furnitureParts.ts`, `ui/`

**Tasks**

1. `palette.ts` (+ tests: every value is a valid `#RRGGBB`; names are unique; no two distinct roles
   share a value by accident).
2. Move every literal color in `game/scenes/` and `furnitureParts.ts` into it (search the folders
   for `#` and `new Color(`). The sun, hemisphere light, fog and sky colors too.
3. Recolor the grey-box with the palette: stone walls, plaster, wood furniture, gold accents,
   grass and paths in the garden, glass-blue as the secondary accent.
4. `contrast.test.ts` for the UI token pairs. Record the ratios. A pair under 4.5:1 (3:1 for large
   text) is listed as a proposal, not changed.
5. The preview canvas of the avatar creator (Spec 20) uses the same sky or a palette cream so it
   does not clash.

**Verify**

- Search `game/scenes/` and `furnitureParts.ts` for `#[0-9a-fA-F]{3,6}`: no match outside
  `palette.ts`.
- Walk all four areas on Super light, Balanced and Beautiful: warm and consistent, the doorways
  readable, the candle glow (Spec 25) still visible against the new chapel colors.
- Draw calls and triangles unchanged from before (recoloring adds none). Frame rate unchanged.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build`
  pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#4 Shared definitions:** the layout stays in `shared`; scene colors are client-only and live
  in one module.
- **#8 Budget:** the class limits in the guide are the plan's §6 numbers, not looser ones.

Code standards to watch: no hardcoded hex in components, tokens only for UI, named exports, no
object allocation in `useFrame` (colors are module constants).

## 8. Definition of done

- [ ] Units 5.1 and 5.2 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/art-style-guide.md` written, user answers or defaults recorded
- [ ] `context/ui-context.md` and `context/architecture.md` link to the guide; contrast numbers
      recorded
- [ ] `context/progress-tracker.md` updated (decisions, contrast results, open questions)

## 9. Open questions (defaults used)

Resolve by editing the guide before Specs 30–32 start. The default is what this spec assumes.

- Final name and branding (plan §11). Default: the working title, no logo.
- Denomination and church style (plan §11). It shapes the architecture, the altar and the glass.
  Default: neutral, non-denominational, plain forms, no symbols.
- Is a plain cross (or any symbol) wanted on the building, and in which form? Default: none.
- Palette values and the exact mood (the initial swatches are derived from the UI tokens).
- Who makes the art: the user, an artist, purchased packs? Decides the licence table and the
  schedule of Specs 30–32. Plan §10 suggests grey-box first and bought or CC0 assets.
