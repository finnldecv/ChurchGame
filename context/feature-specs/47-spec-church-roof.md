# Feature Spec 47 — Church Roof (Phase 5 art)

|                |                                                      |
| -------------- | ---------------------------------------------------- |
| **Phase**      | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units**      | 5.47 Roof shape, 5.48 Hide inside and camera         |
| **Estimate**   | ≈ 1–2 days                                           |
| **Status**     | Approved 2026-12-24                                      |
| **Depends on** | Spec 46 (8 m walls)                                  |
| **Blocks**     | Spec 42                                              |

## 1. Goal

Give the nave and the chapel pitched roofs, so the church looks complete from outside. While the
local player is inside, the roofs are hidden and the view works as it does today.

**Done when:** the roofs show from the courtyard and garden, disappear inside, never block the view
of the player, and the budgets hold.

This changes Spec 45 §4, which ruled out roofs.

## 2. Non-goals

- A ceiling visible from inside, rafters, a bell tower or spire
- Any cross or symbol on the roof or gables (guide §9)
- Changes to movement, collision for players, the server or the shared layout

## 3. Approaches

**Behaviour** (user's choice, 2026-12-24: hide when inside)

| Approach                      | Trade-off                                                  |
| ----------------------------- | ---------------------------------------------------------- |
| **Hide when inside (chosen)** | Camera and interior light stay as today; no ceiling indoors |
| Always there                  | Feels enclosed; closer camera and interior light retuning  |
| Open timber frame             | Visible from both sides; beams cross the view              |

**How it is built** (assistant's proposal)

| Approach                                   | Trade-off                                                            |
| ------------------------------------------ | -------------------------------------------------------------------- |
| **Geometry generated in client (proposed)** | No asset or pipeline change, easy to show and hide; flat, plain look |
| New roof part in the asset recipes         | Fits the model pipeline; needs a new part type and a separate node   |
| Kit roof pieces                            | More detail; needs new licensed pieces and many more triangles       |

## 4. Technical decisions

| Decision     | Choice                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------- |
| Nave roof    | Gable, ridge north–south, eaves at 8 m, ridge at 12 m, 0.4 m overhang at the eaves                         |
| Chapel roof  | Gable, ridge east–west, eaves at 8 m, ridge at 10.5 m; its west end runs into the nave roof with no gap    |
| Gable ends   | Closed with `stoneWarmWhite` triangles. The front one replaces the low gable and beam of Spec 45           |
| Colour       | A single warm roof colour from `palette.ts` (default `woodWarm`), flat shaded, no texture                  |
| Data         | Pure `scenes/roofLayout.ts` (sizes from `WORLD_AREAS` and `CHURCH_WALL_HEIGHT`), unit tested               |
| Component    | `scenes/ChurchRoof.tsx`; geometry built once, shared material                                              |
| Inside rule  | `areaAt(player x, z)` is `nave` or `chapel` → **both** roofs hidden; anywhere else → both shown            |
| Which player | Only the local player; each client decides for itself, nothing is sent                                     |
| Per frame    | `useFrame` sets `visible` through a ref. No `setState`, no store `set`, no allocation                      |
| Transition   | Instant. A fade needs transparency sorting and is not planned                                              |
| Shadows      | The roofs cast shadows only while shown (Balanced, Beautiful). Inside, the light is as after Spec 46       |

## 5. Camera

With the player outside but close to the church, the camera can rise above the 8 m wall and end up
inside a roof. While the roofs are shown, a fixed collider fills each roof's space so the existing
camera ray stops in front of it. It is disabled whenever the roofs are hidden, otherwise the ray from
inside would hit it. The colliders start at 8 m, far above the player.

No change to `CameraRig` or `cameraSettings.ts`.

## 6. Files changed

```
apps/client/src/game/scenes/roofLayout.ts (+ test)
apps/client/src/game/scenes/ChurchRoof.tsx
apps/client/src/game/scenes/Church.tsx          # mounts the roof
tools/asset-pipeline/kits/recipes/church.ts     # remove the low gable and beam
tools/asset-pipeline/kits/church.test.ts
assets-src/export/area/**, apps/client/public/assets/**   # written by the pipeline
context/art-style-guide.md, context/architecture.md, context/progress-tracker.md
```

## 7. Implementation units

### Unit 5.47 — Roof shape

**Tasks:** layout data and tests; roof component; remove the old gable.

**Verify:** view from the courtyard, the garden and spawn on all presets, day and evening: no gaps at
the eaves, gables or where the chapel meets the nave; no flicker.

### Unit 5.48 — Hide inside and camera

**Tasks:** inside rule and its test; camera colliders.

**Verify:** walk both doorways both ways; orbit at full zoom and steepest angle inside, in the
doorways and against each outer wall from the courtyard. The player is always visible. Name tags and
chat bubbles of players inside behave no worse from outside than they do through a wall today. Record
draw calls and triangles.

## 8. Invariants that apply

- Client only; no network traffic for the roof
- Budgets: ≤ 80 draw calls and ≤ 100k triangles on _Super light_
- The roof does not depend on the area models, so it also shows over the grey-box

## 9. Definition of done

- [ ] Units 5.47–5.48 verified
- [ ] `typecheck`, `lint`, `format:check`, `test`, `build`, `assets:check`, `assets:fit` pass
- [ ] The user has walked in and around the church and accepted the roof
- [ ] Docs updated

## 10. Open questions (defaults used)

- Roof colour? Default: `woodWarm`, judged in game.
- Pitch: nave ridge 12 m. Default as above, judged in game.
- Should a player outside be able to see into the church? Default: no, only through the doorways.
