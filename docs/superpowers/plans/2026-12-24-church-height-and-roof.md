# Taller Church and Roof Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the church 8 m tall, then give it pitched roofs that hide while the local player is inside.

**Architecture:** Church height is a new constant used by colliders, grey-box and kit recipes; the models gain a second 4 m tier. The roof is pure layout data plus one client component that builds its own geometry and toggles itself and two camera colliders from `useFrame`.

**Tech Stack:** TypeScript, React Three Fiber, `@react-three/rapier`, Vitest, the kit converter in `tools/asset-pipeline`.

**Spec:** `context/feature-specs/46-spec-church-height.md` (Tasks 1–3), `context/feature-specs/47-spec-church-roof.md` (Tasks 4–5). Read both.

## Global Constraints

- `CHURCH_WALL_HEIGHT = 8`; `WALL_HEIGHT` stays 4 (tier height, courtyard wings, world boundary).
- Roof: nave ridge 12 m (north–south), chapel ridge 10.5 m (east–west), eaves 8 m, overhang 0.4 m.
- No shared, server, message or layout change. No cross or symbol (art guide §9).
- No `setState`, store `set` or allocation inside `useFrame`. Named exports only. Colours come from `palette.ts`.
- Budgets: whole visible church ≤ 60k triangles; ≤ 80 draw calls and ≤ 100k triangles on _Super light_; area ≤ 1.5 MB.
- Never hand-edit `assets-src/**` or `apps/client/public/assets/**`; only the pipeline writes them.
- Do not stage `docs/project-plan.md` (it has an unrelated uncommitted change). Never `git add -A`.

## Review Focus

1. Camera above a doorway looks into the 4–8 m gap: it must be stopped, not pass through the upper panel. Pinned in Task 1 (lintel test).
2. Player on a doorway line or on the nave–chapel line: the roof state follows `areaAt`, with no third state. Pinned in Task 4.
3. Player outside, hard against an outer wall, at full zoom and pitch: the camera must not end up inside a roof. Pinned in Task 5 (hull test and walk).
4. Area models blocked or broken: the 8 m grey-box and the roof still line up. Pinned in Task 5 (walk).
5. Click-to-move from outside with the roof between camera and ground: the click is ignored; through an open doorway it still works. Pinned in Task 5 (walk).

## File Structure

| File (`apps/client/src/game/scenes/` unless noted) | Responsibility |
| --- | --- |
| `wallBoxes.ts` (new) | Boxes of one wall line, including the lintel over tall doors |
| `outdoorWalls.ts` | Church front split into the 8 m part and the two 4 m wings |
| `churchWalls.ts` | Runs for the lower tier (unchanged) and the upper tier |
| `roofLayout.ts` (new) | Roof polygons, collider hulls, the inside rule |
| `ChurchRoof.tsx` (new) | Draws the roof, toggles it and its colliders |
| `tools/asset-pipeline/kits/recipes/church.ts` | Upper tier, pillar heights, gable removal |

---

### Task 1: 8 m colliders and grey-box

**Files:**
- Create: `apps/client/src/game/scenes/wallBoxes.ts`, `wallBoxes.test.ts`
- Modify: `sceneConstants.ts`, `GreyboxWall.tsx`, `outdoorWalls.ts`, `churchWalls.ts:86-95`, `churchWalls.test.ts`, `areas/Nave.tsx`, `areas/Chapel.tsx`, `areas/Courtyard.tsx`

**Interfaces — Produces:**
- `CHURCH_WALL_HEIGHT = 8` in `sceneConstants.ts`
- `interface WallBox { key: string; position: [number, number, number]; size: [number, number, number] }`
- `wallBoxes(line: WallLine, height: number): WallBox[]`
- `CHURCH_FRONT_LINE: WallLine` (x from `nave.minX` to `nave.maxX`, `doors: [DOOR_COURTYARD_NAVE_X]`) and `FRONT_WING_LINES: readonly WallLine[]` (the two outer stretches), replacing `COURTYARD_FACADE_LINE`

- [ ] **Step 1: Write the failing test** (`wallBoxes.test.ts`)

```ts
const front = { along: "x", fixed: -15, from: -10, to: 10, doors: [0] } as const;

it("closes a tall wall above its door from 4 m", () => {
  const boxes = wallBoxes(front, 8);
  expect(boxes).toHaveLength(3);
  expect(boxes).toContainEqual(expect.objectContaining({ position: [0, 6, -15], size: [3, 4, 0.4] }));
});

it("leaves the doorway open in a wall of 4 m or less", () => {
  expect(wallBoxes(front, 4)).toHaveLength(2);
  expect(wallBoxes(front, 1.2)).toHaveLength(2);
});

it("gives every box its own key", () => {
  const keys = wallBoxes(front, 8).map((box) => box.key);
  expect(new Set(keys).size).toBe(keys.length);
});
```

- [ ] **Step 2:** `npx vitest run apps/client/src/game/scenes/wallBoxes.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Add `CHURCH_WALL_HEIGHT`. Move `buildBoxes` from `GreyboxWall.tsx` into `wallBoxes.ts` as `wallBoxes`, keeping the corner extension. When `height > WALL_HEIGHT`, add one box per door: width `DOOR_WIDTH`, from `WALL_HEIGHT` to `height`. `GreyboxWall` uses it and derives `halfExtents` from `size`.
- [ ] **Step 4:** Split the front line in `outdoorWalls.ts`. In `churchWalls.ts`, `FACADE_RUNS` keeps the same four runs, now taken from the three lines. In `churchWalls.test.ts`, the facade case uses `[CHURCH_FRONT_LINE, ...FRONT_WING_LINES]`.
- [ ] **Step 5:** Set `height: CHURCH_WALL_HEIGHT` on the Nave and Chapel walls and on `CHURCH_FRONT_LINE` in `Courtyard.tsx`; the wings keep the default.
- [ ] **Step 6:** `npx vitest run --project client` and `npm run typecheck` → PASS.
- [ ] **Step 7:** Commit these files: `Phase 5: raise the church colliders and grey-box to 8 m (spec 46)`.

---

### Task 2: Upper tier in the models

**Files:**
- Modify: `churchWalls.ts`, `churchWalls.test.ts`, `tools/asset-pipeline/kits/recipes/church.ts`, `kits/church.test.ts`
- Written by the pipeline: `assets-src/export/**`, `apps/client/public/assets/**`

**Interfaces — Consumes:** `CHURCH_WALL_HEIGHT`, `CHURCH_FRONT_LINE`.
**Produces:** `NAVE_UPPER_RUNS`, `CHAPEL_UPPER_RUNS`, `FACADE_UPPER_RUNS: readonly WallRun[]`. Each is the lower runs under the 8 m wall (for the facade, only those between `nave.minX` and `nave.maxX`) plus one windowless run over each door.

- [ ] **Step 1: Write the failing tests**

In `churchWalls.test.ts` (the upper tier has no gaps):

```ts
it.each([
  ["nave", NAVE_UPPER_RUNS, NAVE_LINES],
  ["chapel", CHAPEL_UPPER_RUNS, CHAPEL_LINES],
  ["facade", FACADE_UPPER_RUNS, [CHURCH_FRONT_LINE]],
])("the %s upper runs cover the whole wall, doors too", (_, runs, lines) => {
  expect(solid([...runs])).toEqual(solid(lines.map(({ doors: _doors, ...line }) => line)));
});
```

In `church.test.ts`, "as tall as the walls" now expects `CHURCH_WALL_HEIGHT` to `CHURCH_WALL_HEIGHT + 0.25`, and the gable test expects `toBeCloseTo(CHURCH_WALL_HEIGHT + 1, 2)`.

- [ ] **Step 2:** `npx vitest run churchWalls church.test` → FAIL.
- [ ] **Step 3:** Add the three upper exports.
- [ ] **Step 4:** In `church.ts`, `wall(run, origin, base = 0)` raises panel and pane by `base`; each recipe adds its upper runs with `base = WALL_HEIGHT`. `pillars(points, origin, height)`: nave and chapel corners use `CHURCH_WALL_HEIGHT + 0.2`, courtyard wing ends `WALL_HEIGHT + 0.2`. Gable and beam move to `CHURCH_WALL_HEIGHT`. Arches stay at 2.6 m.
- [ ] **Step 5:** `npm run assets:kits`, `npm run assets:build`, `npm run assets:check`, `npm run assets:fit` → all pass.
- [ ] **Step 6:** `npm test` → PASS, including the unchanged doorway and light-shaft tests.
- [ ] **Step 7:** Commit source and pipeline output (including removed old hashed files): `Phase 5: second wall tier for the 8 m church (spec 46)`.

---

### Task 3: Walk the tall church and record it

**Files:** Modify `context/art-style-guide.md`, `context/architecture.md`, `context/progress-tracker.md`; `apps/client/src/settings/lightingMoods.ts` only if Step 2 shows it is needed.

- [ ] **Step 1:** `npm run dev`; in Chromium walk the courtyard–nave and nave–chapel doorways both ways and the pew rows, on all three presets, day and evening.
- [ ] **Step 2:** Check: no gap over any door; the camera never sees through a wall; the nave floor is not too dark. If it is, raise the fill light in `lightingMoods.ts` only (spec 46 §10).
- [ ] **Step 3:** Record draw calls, triangles and area file sizes against the budgets.
- [ ] **Step 4:** Update the three context files: 8 m height, two tiers, lintel colliders, the numbers, and what was not checked.
- [ ] **Step 5:** `npm run typecheck && npm run lint && npm run format:check && npm test && npm run build` → pass.
- [ ] **Step 6:** Commit: `Docs: record the 8 m church (spec 46)`.

---

### Task 4: Roof layout data

**Files:**
- Create: `apps/client/src/game/scenes/roofLayout.ts`, `roofLayout.test.ts`

**Interfaces — Consumes:** `CHURCH_WALL_HEIGHT`, `WALL_THICKNESS`, `WORLD_AREAS`, `areaAt`.
**Produces:**
- `type Point = readonly [number, number, number]`
- `ROOF_SLOPES: readonly (readonly Point[])[]` (4 convex quads), `ROOF_GABLES: readonly (readonly Point[])[]` (3 triangles)
- `ROOF_HULLS: readonly Float32Array[]` (nave, chapel; 6 points each)
- `triangulate(polygons: readonly (readonly Point[])[]): Float32Array` (fan, non-indexed positions)
- `isUnderRoof(x: number, z: number): boolean`

Geometry (world metres; `T = WALL_THICKNESS`):
- Nave slopes: eaves at x = ±10.4 (slope continued past the wall, so y ≈ 7.84), ridge x = 0, y = 12, z from `minZ − T/2` to `maxZ + T/2`.
- Chapel slopes: eaves at z = −40.4 and −27.6, ridge z = −34, y = 10.5, east end x = `maxX + T/2`. West end is the valley on the nave slope: every west vertex has `x = 10 − (y − 8) × 2.5` (ridge x = 3.75).
- Gables: nave north and south, chapel east; base at y = 8 on the wall corners, at the outer wall face.
- Hulls: prisms from y = 8 to the ridge; nave x ±10, chapel x 3.75 to 22.2.

- [ ] **Step 1: Write the failing test**

```ts
const all = [...ROOF_SLOPES, ...ROOF_GABLES].flat();

it("peaks at 12 m over the nave and 10.5 m over the chapel", () => {
  expect(Math.max(...all.map(([, y]) => y))).toBe(12);
  expect(Math.max(...all.filter(([x]) => x > 10.5).map(([, y]) => y))).toBe(10.5);
});

it("meets the nave slope exactly where the chapel roof runs into it", () => {
  const valley = ROOF_SLOPES.flat().filter(([x, , z]) => x > 3 && x < 10.5 && z <= -27 && z >= -41 && x !== 10.4 && x !== -10.4);
  expect(valley.length).toBeGreaterThanOrEqual(4);
  for (const [x, y] of valley) expect(y).toBeCloseTo(8 + 0.4 * (10 - x), 3);
});

it.each([
  [0, -35, true], [16, -34, true], [10, -34, true], [0, -15.01, true],
  [0, -15, false], [0, 0, false], [0, 30, false], [23, -34, false],
])("isUnderRoof(%d, %d) is %s", (x, z, inside) => {
  expect(isUnderRoof(x, z)).toBe(inside);
});

it("keeps the camera hulls above the walls", () => {
  for (const hull of ROOF_HULLS) {
    expect(hull).toHaveLength(18);
    for (let i = 1; i < hull.length; i += 3) expect(hull[i]).toBeGreaterThanOrEqual(8);
  }
});

it("turns each quad into two triangles", () => {
  expect(triangulate(ROOF_SLOPES)).toHaveLength(4 * 2 * 3 * 3);
});
```

- [ ] **Step 2:** `npx vitest run roofLayout` → FAIL.
- [ ] **Step 3:** Implement. `isUnderRoof` is `areaAt(x, z)` being `"nave"` or `"chapel"` (`areaAt` gives z = −15 to the courtyard).
- [ ] **Step 4:** `npx vitest run roofLayout` → PASS.
- [ ] **Step 5:** Commit: `Phase 5: roof layout data (spec 47)`.

---

### Task 5: Draw the roof, hide it inside, remove the gable

**Files:**
- Create: `apps/client/src/game/scenes/ChurchRoof.tsx`
- Modify: `Church.tsx`, `palette.ts`, `palette.test.ts`, `tools/asset-pipeline/kits/recipes/church.ts`, `kits/church.test.ts`, `kits/types.ts`, `kits/convert.ts`, the three context files
- Written by the pipeline: `assets-src/export/**`, `apps/client/public/assets/**`

**Interfaces — Consumes:** everything Task 4 produces; `localPosition` from `../player/localPosition`.
**Produces:** `ChurchRoof()`; `ROOF_COLORS = { slope: PALETTE.woodWarm, gable: PALETTE.stoneWarmWhite }`.

- [ ] **Step 1: Failing tests.** In `church.test.ts` replace the gable test:

```ts
it("leaves the gable to the roof", async () => {
  const top = Math.max(...(await points("area-courtyard")).map(([, y]) => y));
  expect(top).toBeLessThanOrEqual(CHURCH_WALL_HEIGHT + 0.001);
});
```

"As tall as the walls" now expects the top to be `toBeCloseTo(CHURCH_WALL_HEIGHT, 2)` for nave and chapel. Add `ROOF_COLORS` to the role list in `palette.test.ts`. Run `npx vitest run church.test palette` → FAIL.

- [ ] **Step 2:** In `church.ts`, remove the gable and beam, and lower the pillars under the roof to `CHURCH_WALL_HEIGHT - 0.1` so they do not poke through (wing ends stay). Delete the now unused `GablePart` and `addGable`. Add `ROOF_COLORS`.
- [ ] **Step 3:** Write `ChurchRoof.tsx`: two meshes (slopes, gables) from `triangulate`, built once at module level with `computeVertexNormals`, `side: DoubleSide`, `castShadow`, `receiveShadow`; one fixed `RigidBody` with a `ConvexHullCollider` per `ROOF_HULLS` entry. In `useFrame`, `const show = !isUnderRoof(localPosition.x, localPosition.z)`; set the group's `visible` and each collider's `setEnabled(show)` through refs, only when `show` changes (kept in a ref that starts `null`).
- [ ] **Step 4:** Mount `<ChurchRoof />` in `Church.tsx` (it stays before `Player` in `World`, so the colliders change before the camera ray in the same frame).
- [ ] **Step 5:** Run the four asset commands from Task 2 Step 5, then `npm test` → PASS.
- [ ] **Step 6: Walk** (`npm run dev`, all presets, day and evening):
  - From courtyard, garden and spawn: no gaps at eaves, gables or valley, no flicker.
  - Both doorways both ways: roof off inside, on outside, no camera jump.
  - Full zoom, steepest angle, against each outer wall from outside: player always visible.
  - Click-to-move: ignored through the roof, works through a doorway.
  - With `area-nave` and `area-courtyard` requests blocked: grey-box and roof line up.
  - Name tags and bubbles of a player inside look no worse from outside than through a wall today.
- [ ] **Step 7:** Record draw calls and triangles; update the context files; run the five CI commands → pass.
- [ ] **Step 8:** Commit: `Phase 5: church roof that hides inside (spec 47)`.
