# Art Style Guide

The rules every model, texture, effect and scene color is judged against (Spec 29). Later specs cite
a section by number: Spec 30 (church and props), 31 (avatar), 32 (outfits), 33 (pipeline checker),
34 (UI pass), 36 (lighting). The UI side of the palette is `ui-context.md`; the code side is
`apps/client/src/game/scenes/palette.ts`. `docs/project-plan.md` §6 and §7 are the source of the
budgets and the direction.

**Status of decisions.** A rule marked **default, open** was chosen from the plan because the user has
not decided yet; change it here before Specs 30–32 start. A rule marked **initial value** is a
number that Spec 37 measures and may tune. Nothing below is final until the user has read it.

## 1. Style and shape language

- Soft, warm, stylized low-poly. Rounded, chunky forms; bevels instead of hard 90° edges on anything
  a player walks near. **(final, decided 2026-12-22)** — plan §7.
- Flat color or gentle vertex/texture gradients. No outlines. No photo textures. No text on any
  surface. **(final, decided 2026-12-22)**
- Avatars: chibi proportions (big head, short body), friendly faces, no realistic detail.
- Welcoming, never gloomy: warm wood, white stone, light shafts, candlelight (plan §7).
- Silhouette first: a pew, a bench, a stand and a board must read from the camera distance in one
  glance and not be mistaken for each other.

## 2. Palette

Names are the keys of `PALETTE` in `palette.ts`; the hex values live **only** there and here
(the palette test keeps names unique and values valid). Swatches that mirror a UI token say so.
**All values: default, open (tunable) until the in-game palette walk of Spec 38 unit 5.24.** Plan §7: creams, golds, soft blues, greenery.

| Swatch (`PALETTE.`) | Hex | Used for | UI token |
|---|---|---|---|
| `stoneWarmWhite` | `#ECE6DA` | tall walls | — |
| `stoneLow` | `#BDB3A0` | low walls (courtyard, garden) | — |
| `stonePath` | `#CBBFA6` | courtyard floor, paths | — |
| `stoneAltar` | `#9A9388` | candle stand, altar-like tables (plain stone) | — |
| `plasterCream` | `#F2EAD3` | reserved: interior plaster (Spec 30) | ~`--bg-surface` family |
| `woodWarm` | `#A67C52` | pews, benches | — |
| `woodDark` | `#7A5A3C` | backrests, trim | — |
| `woodBoardBack` | `#6B5E52` | board backs | — |
| `gold` | `#D9A441` | accents, metal | `--accent-primary` |
| `goldPale` | `#E2CB82` | candle slot holders | — |
| `goldMarker` | `#F2C14E` | click-to-move ring | — |
| `glassBlue` | `#5B84B1` | stained-glass secondary accent | `--accent-secondary` |
| `glassBluePale` | `#9DBAD8` | welcome board front | — |
| `roseDust` | `#D9B0A2` | prayer wall front | — |
| `leafGreen` | `#6B8F4E` | trees, hemisphere ground bounce | — |
| `grassGreen` | `#7FA95F` | the big ground plane | — |
| `grassLight` | `#8FBF7A` | garden floor | — |
| `sky` | `#D4E4F0` | fog and hemisphere sky (horizon color) | — |
| `sunWarm` | `#FFF1D6` | sun, avatar-preview light | — |
| `candleBody` | `#F2EAD8` | candle bodies | — |
| `candleFlame` | `#FFC86B` | flames | `--accent-candle` |
| `candleGlow` | `#FFB347` | candle glow sprite and light | — |
| `floorNave` | `#D9C7A5` | nave floor | — |
| `floorChapel` | `#D8B99A` | chapel floor | — |

Rules: a color not in this table needs a row first. Avatar outfit colors are shared game data
(`OUTFIT_COLORS`, Spec 32) and are not part of the scene palette. The same palette is used on every
graphics preset; presets change only shadows, resolution and effects (Spec 08).

## 3. Materials and surface rules

- One `MeshStandardMaterial` per surface class, no per-object material copies. Roughness high
  (≥ 0.7), metalness 0 except gold trims (≤ 0.3). **(initial value)**
- Textures: one shared 1024² atlas for props; one 512² atlas per avatar (§5). Color only; no normal,
  roughness or AO maps in v1 (baked lighting replaces AO, Spec 30).
- No transparency except glass, flames and glow sprites. Glass is a flat translucent `glassBlue`.
- Emissive is allowed only on flames and lanterns (it feeds the Beautiful bloom pass).
- Colors are authored in sRGB; the glTF export keeps sRGB vertex colors and base colors.

## 4. Scale, axes and pivots

- 1 unit = 1 m, Y up, floor at y = 0. The player is 1.4 m (`PLAYER_HEIGHT`).
- Pivot of every object at the center of its footprint on the floor.
- An object faces +Z after export (the glTF exporter converts Blender's axes; export with
  "+Y up" ticked).
- Sizes match the footprints in `packages/shared/src/furniture.ts` and `world.ts` (the shared layout
  stays the source of truth: models fit it, not the other way round).
- Collision meshes are simplified separate meshes named `*_collider` (`code-standards.md`).

## 5. Budgets per asset class

Spec 33 turns this table into a checker. Sources: plan §6 (Draw calls, Triangles, Avatar),
`code-standards.md` "3D Assets". Class limits other than the plan's are **initial value**, measured
in Spec 37. They never loosen the plan: ≤ 100k triangles on screen (Super light), ≤ 80 draw calls.

| Class | Examples | Triangles | Materials | Atlas | File size (shipped) | Source of the limit |
|---|---|---|---|---|---|---|
| `area` | floor, walls, architecture | whole visible church ≤ 60k | ≤ 4 per area | shared 1024² | ≤ 1.5 MB per area | initial value |
| `prop` | pew, bench, stand, boards | ≤ 20k all props and decor visible | shared atlas | 1024² (one for all props) | ≤ 500 KB each | raised from 10k to 12k, then to 20k on 2026-12-24 (user; kit props 10.9k plus decor 7.8k) |
| `decor` | trees, lanterns, planters | counted with props | shared atlas | 1024² | ≤ 300 KB each | initial value |
| `avatar` | base body, outfits | ≤ 5k each; ≤ 30k for all rigged near ones | 1 | 512² | ≤ 400 KB | plan §6 (5k, 1 material, 512²); 30k initial |
| `fx` | candle glow, sparkles | ≤ 10k with props | 1 shared | none or tiny | ≤ 100 KB | initial value |

Initial download stays ≤ 15 MB with the courtyard first (plan §6).

## 6. Naming and delivery

- File names are kebab-case: `area-nave.glb`, `area-courtyard.glb`, `prop-pew.glb`,
  `prop-candle-stand.glb`, `decor-lantern.glb`, `avatar-base.glb`, `fx-candle-glow.glb`.
- Prefix is the asset class (§5). Node and material names inside a file are kebab-case too;
  colliders end in `_collider`.
- Delivery: the Blender source goes in `assets-src/` (`assets-src/<class>-<name>.blend`); a raw
  `.glb` export goes in `assets-src/export/`. A kit-built model has no `.blend`: its
  source is the recipe plus `assets-src/kits/` (Spec 43). **Never** write into `apps/client/public/assets/**`:
  only the asset pipeline (Spec 33) writes shipped files. Both folders are protected.
- With each delivery: units and axes as §4, class limits as §5, the licence row (§8), and a
  screenshot against the grey-box.

## 7. Lighting mood

- Day: warm sun (`sunWarm`), soft sky (`sky`) as fog and hemisphere fill, gentle shadows.
- Interior: realtime light (a baked lightmap is optional, Spec 45) plus candle glow; glass casts soft blue shafts (Spec 30/36, optional).
- Candle glow (`candleGlow`) must stay readable against the chapel colors; verified at Spec 29 and
  again at Spec 36.
- Evening (Spec 36, optional) is a second mood built from the same palette, not new colors.

## 8. Originality and licences

Plan §7: models, characters, UI and music are our own or properly licensed (CC0 / purchased).
Nothing is copied from another game or its look. Every asset gets a row; an asset without a row
does not ship.

| Asset | Class | Source (own / purchased / CC0 + URL) | Licence | Added |
|---|---|---|---|---|
| `prop-pew` | prop | CC0, assembled by `assets:kits` from Kenney Furniture Kit 2.0 `bench` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `prop-bench` | prop | CC0, assembled by `assets:kits` from Kenney Furniture Kit 2.0 `bench` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `prop-candle-stand` | prop | CC0, assembled by `assets:kits` from Kenney Furniture Kit 2.0 `table` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `prop-welcome-board` | prop | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `pillar-wood`, `planks` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `prop-prayer-wall` | prop | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `pillar-stone`, `planks` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `decor-fountain` | decor | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `fountain-round-detail` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `decor-tree` | decor | CC0, assembled by `assets:kits` from Kenney Nature Kit `tree_default` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `decor-lantern` | decor | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `lantern` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `decor-planter` | decor | CC0, assembled by `assets:kits` from Kenney Nature Kit `pot_large`, `plant_bush` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `decor-flower-bed` | decor | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `planks`; Kenney Nature Kit `flower_redA`, `flower_yellowA`, `flower_purpleA` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `area-courtyard` | area | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `hedge-large`; Kenney Nature Kit `path_stone`, `grass`, `grass_leafs`, `plant_bush`; church front from Fantasy Town Kit `wall`, `wall-window-round`, `wall-arch-top`, `pillar-stone` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `area-garden` | area | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `hedge-large`; Kenney Nature Kit `path_stone`, `grass`, `grass_leafs`, `plant_bush` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `area-nave` | area | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `wall`, `wall-window-round`, `wall-arch-top`, `pillar-stone` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `area-chapel` | area | CC0, assembled by `assets:kits` from Kenney Fantasy Town Kit 2.0 `wall`, `wall-window-round`, `pillar-stone` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `decor-altar` | decor | CC0, assembled by `assets:kits` from Kenney Furniture Kit 2.0 `table` (https://kenney.nl) | CC0 1.0 | 2026-12-24 |
| `avatar-base` | avatar | Skeleton and clips: CC0, KayKit Character Animations 1.1 by Kay Lousberg (https://kaylousberg.itch.io/kaykit); head and clothes: own, generated by `assets:avatar` | CC0 1.0 (skeleton, clips); own (meshes) | 2026-12-24 |
| Draco decoder (`public/assets/decoders/draco/`) | decoder | copied from `three/examples/jsm/libs/draco` by `npm run assets:build` | Apache-2.0 | 2026-12-21 |
| Basis Universal transcoder (`public/assets/decoders/basis/`) | decoder | copied from `three/examples/jsm/libs/basis` by `npm run assets:build` | Apache-2.0 / MIT | 2026-12-21 |

**Who makes the art (final, decided 2026-12-22):**

- **Furniture (Spec 43, 2026-12-24):** assembled from Kenney kit pieces by a script (`npm run assets:kits`), recoloured
  to §2 as vertex colors. Kit shapes are chosen: plain wood bench for pews and benches.

- **Props, decor and the avatar (with its animations):** free packs, CC0 preferred (for example Kenney,
  Quaternius, KayKit; Mixamo for clips). Recolour to the §2 palette and fit them to §3–§5 and §12–§13.
  Every pack asset gets a row in the table above before it ships; anything not CC0 (CC-BY, Mixamo) records
  its attribution terms in that row.
- **Courtyard and garden (Spec 44, 2026-12-24):** kit-built like the furniture. Choices made by the user: flowers in the
  soft swatches (`roseDust`, `goldPale`, `glassBluePale`), continuous stone walkways to the doors, warm stone fountain
  with pale water, a light touch of greenery. No lantern glows: a decor file has one material.
- **Nave, chapel and church front (Spec 45, approved 2026-12-24):** assembled from kit pieces by `assets:kits`, not modelled
  in Blender, and **without a lightmap**. A later Blender model can replace any area file without code changes. Choices made
  by the user: stone walls with wood posts in `woodWarm`, round arched windows with a flat `glassBlue` pane, round arches
  over the doorways, a `roseDust` aisle runner. The altar is a plain `stoneAltar` table.
- **Church height (Spec 46, 2026-12-24):** the nave, chapel and church front are 8 m (the user's choice): two 4 m tiers
  of the same kit pieces, so upper windows sit above the lower ones. Plain upper panels close the wall over each doorway.
  The courtyard wings beside the church stay 4 m.
- **Church roof (Spec 47, 2026-12-24):** pitched gable roofs on the nave (ridge 12 m, north-south) and chapel (ridge
  10.5 m, east-west), eaves at 8 m with a 0.4 m overhang, flat `woodWarm` slopes and `stoneWarmWhite` gable ends, no
  texture and no symbol. They replace the low front gable. Shown from outside only; corner pillars stop at 7.9 m.
- Sign-off of the art direction: the user.

## 9. Not-invented list

Religious content is never invented (`ai-workflow-rules.md`). These are **not designed or modelled
until the user supplies them**: crosses and any other symbol; figures, statues, saints, icons;
inscriptions, scripture and any text on a model; vestments; altar furnishings with doctrinal
meaning; stained-glass imagery with meaning (glass is plain colored panes).

Until then: plain shapes only. The altar is a plain stone table, the glass is flat blue panes, and
the building carries no symbol. **Final, decided 2026-12-22: stay neutral.** The denomination and church
style stay open (plan §11); if the user later supplies symbols or references, they get a new section here
first.

**Supplied by the user (Spec 48, 2026-12-24): clergy outfits.** From a reference picture, every player may dress as:

- **Priest:** a long cassock with a grey collar, black shoes.
- **Nun:** a long dress, a white shoulder cape, a white coif under a veil.

The player's outfit color tints the cassock, the dress and the veil; the other parts keep the colors
above. The `Black` swatch gives the traditional look. **No cross or other
symbol:** the picture shows one on each, and the user has not asked for it.

## 10. Review checklist

Before an asset or effect is accepted:

1. Uses only palette colors (§2) or has a new row.
2. Style and shape rules (§1), materials (§3).
3. Scale, axes, pivot (§4); fits the shared footprint.
4. Within the class budgets (§5); no draw-call or triangle regression in the Spec 37 check.
5. Named and delivered as §6; licence row in §8.
6. Nothing from the not-invented list (§9).
7. Readable on Super light, and the doorways and candle glow still read in all four areas.

## 11. UI contrast audit (WCAG 2.x AA)

`apps/client/src/ui/contrast.test.ts` reads `theme.css` and computes these (4.5:1 for text, 3:1 for
large text and non-text UI parts). Measured 2026-12-21, re-measured after the fixes on 2026-12-22 (the values below are the current ones).
The HUD pill `rgba(43, 33, 24, 0.70)` is blended over the backdrop shown.

| Pair | Ratio | Need | Result |
|---|---|---|---|
| `--text-primary` on `--bg-surface` | 12.23 | 4.5 | pass |
| `--text-primary` on `--bg-surface-muted` | 10.84 | 4.5 | pass |
| `--text-muted` on `--bg-surface` | 5.70 | 4.5 | pass |
| `--text-muted` on `--bg-surface-muted` | 5.05 (was 4.29) | 4.5 | pass |
| `--text-inverse` on `--bg-base` | 16.01 | 4.5 | pass |
| `--text-inverse` on HUD pill over white | 5.41 (was 3.39) | 4.5 | pass |
| `--text-inverse` on HUD pill over `sky` | 6.19 (was 4.07) | 4.5 | pass |
| `--text-inverse` on HUD pill over black | 16.44 | 4.5 | pass |
| `--text-primary` on `--accent-primary` | 5.86 | 4.5 | pass |
| `--text-primary` on `--accent-primary-hover` | 4.59 | 4.5 | pass |
| `--border-focus` on `--bg-surface` (non-text) | 3.77 (was 2.09) | 3 | pass |
| `--state-error` on `--bg-surface` | 4.60 | 4.5 | pass |
| `--text-inverse` on `--state-error` (badge) | 4.60 | 4.5 | pass |

**Decision 2026-12-22: the user accepted all three proposals, and they are applied** (Spec 38 unit 5.24:
`theme.css`, `ui-context.md`, `PROPOSED_FIXES` emptied in `contrast.test.ts`); every pair passes.
The `--border-focus` ring over the 3D world is still to be checked by eye in the palette walk.

1. `--text-muted` `#7A6A58` → `#6F5F4D`: 5.05:1 on surface-muted, 5.70:1 on surface.
2. `--bg-hud` alpha `0.55` → `0.70`: 5.41:1 over white, 6.19:1 over `sky`. (0.65 also passes:
   4.60 / 5.40.)
3. `--border-focus` `#D9A441` → `#A87413`: 3.77:1 on surface. The gold ring stays as the accent;
   only the ring changes. Also check it over the 3D world, where its contrast varies.

The test pins the failing set, so applying a fix (and emptying `PROPOSED_FIXES`) or any new failure
shows up in `npm test`.

## 12. Model contract (Spec 30)

- Areas: `area-courtyard|nave|chapel|garden.glb`, origin at the area center, floor at y = 0. Name the floor
  mesh `floor`: its edges must match the area rectangle in `world.ts` within 5 cm. Walls may reach 25 cm past it.
- Props: `prop-pew|bench|candle-stand|welcome-board|prop-prayer-wall.glb`, pivot at the footprint center on the floor,
  facing +Z, half width and half depth within 10 cm of `furniture.ts`. Pews and benches contain an empty node named
  `seat_surface` at the height `SEAT_SURFACE_HEIGHT` (0.45 m, within 3 cm).
- Decor: `decor-fountain|tree|lantern|planter|flower-bed|altar.glb`, pivot centered on the floor. Cuboid kinds
  (planter, flower bed, altar) also match their footprint in `decor.ts`.
- Interior areas (nave, chapel) **may** carry a second UV set (`TEXCOORD_1`) and one 1024 lightmap (KTX2) listed in the
  manifest. The kit-built areas have neither (Spec 45).
- `*_collider` meshes are ignored (hidden); colliders come from `shared`.

## 13. Avatar contract (Spec 31)

One file, `avatar-base.glb` (class `avatar`). `npm run assets:fit` and the game both check it
(`game/avatar/avatarContract.ts`); a file that breaks it is refused and the capsule shows.

- **Size and axes:** 1.4 m tall (chibi proportions, `PLAYER_HEIGHT`, within 10 cm), feet at y = 0, pivot at the
  center of the feet, facing +Z. The body presets only scale the drawn model about its feet (Spec 20); never
  bake a preset into the file.
- **Mesh (Spec 32):** the shared body mesh plus **three outfit meshes named `outfit_1`, `outfit_2`, `outfit_3`**
  (one per style), all skinned to the same skeleton. Each outfit mesh carries the custom per-vertex attribute
  **`_OUTFIT_MASK`** (float, 1 on outfit parts, 0 on skin and hair; export it as a custom glTF attribute and check
  that Draco keeps it, else use Meshopt). The body mesh may omit it (read as 0). Paint the outfit parts in a light
  neutral so the outfit colors read true. Triangles: the body plus the largest style ≤ 5,000 (the game draws the body
  and one style). **One** material. Colors come from vertex colors or one 512² color
  atlas (the pipeline checks a texture's size; the fit check reads the JSON only). The current file has no
  texture (Spec 48).
- **Skeleton:** ≤ 30 bones, one skin. The head is the top of the mesh (name tags and bubbles are anchored from
  the preset's height, not from a bone). Rotation about Y only, like the capsule.
- **Clips (exact names, all eight required):** `idle`, `walk`, `run`, `sit`, `kneel`, `pray`, `wave`, `bow`.
  `idle`, `walk`, `run`, `sit`, `kneel`, `pray` are seamless loops. `wave` and `bow` are one-shots; the game
  time-scales them to end at `EMOTE_DURATION_SECONDS` (2.5 s), so any authored length works. `walk` is authored
  for 3 m/s and `run` for 6 m/s (tune `LOOP_TIME_SCALE` in `avatarClips.ts` if the feet slide).
- **`sit`:** the game puts a seated avatar's origin on the seat surface (`SEAT_SURFACE_HEIGHT`, 0.45 m above the
  floor), so the clip's hips rest at the origin.
- **Animation source:** own work, a licensed pack, or retargeted Mixamo clips. Record the licence in the table in
  section 8. The assistant writes no keyframes unless the user asks. The current file
  (Spec 48) takes its clips from KayKit (`bow` is a stand-in), except `pray` and `kneel`, which the user
  asked to have posed in code.
- **Not in the file:** outfit colors. They are a shader tint on the masked parts (Spec 32). Style names are
  Priest, Nun and Everyday (Spec 48).

