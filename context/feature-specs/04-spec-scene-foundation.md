# Feature Spec 04 — Scene Foundation & Loading (Phase 1, part 1 of 5)

| | |
|---|---|
| **Phase** | 1 — Single-player prototype (`docs/project-plan.md` §5) |
| **Units** | 1.1 R3F canvas, lighting, sky, ground; 1.2 Loading screen |
| **Estimate** | ≈ 2 days |
| **Status** | Not started |
| **Depends on** | Spec 03 — Connection & CI (Phase 0 complete) |
| **Blocks** | Spec 05 — Grey-box church & colliders |

Phase 1 is split into five specs:

1. **Spec 04 — Scene foundation & loading** (this spec): units 1.1–1.2
2. Spec 05 — Grey-box church & colliders: units 1.3–1.4
3. Spec 06 — Character controller & placeholder avatar: units 1.5–1.6
4. Spec 07 — Camera & click-to-move: units 1.7–1.8
5. Spec 08 — Graphics presets & performance: unit 1.9. This spec holds the
   **phase "done when"** and the phase definition of done.

## 1. Goal

Replace the Phase 0 status screen with a full-viewport 3D scene: a lit,
sky-covered ground plane rendered by React Three Fiber, behind a loading
screen that hides until the scene is ready. There is no player, church or
physics yet.

**Done when:** opening the client shows the loading screen, then an empty
daytime world (sky, light, ground) filling the viewport, with no console
errors. The Phase 0 server connection still works.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — system boundaries (`game/` is 3D only, `ui/`
  is 2D only), invariants 4 and 5
- `context/code-standards.md` — React & R3F rules, styling, file organization
- `context/ui-context.md` — color tokens, typography, loading screen layout,
  layout patterns
- `context/ai-workflow-rules.md` — unit scoping and the "before moving on"
  checklist
- `docs/project-plan.md` §5 Phase 1, §6 performance budget

## 3. Scope

### In scope

- R3F `<Canvas>` filling the viewport, mounted from `App`
- Lighting (one directional "sun" + ambient/hemisphere light), sky, ground
- Loading screen with progress bar, game title and a rotating tip
- Moving the Phase 0 `ConnectionStatus` out of the center of the page into a
  small HUD corner so the scene is visible

### Out of scope

- Church geometry and colliders (Spec 05)
- Player, controller, camera behavior (Specs 06–07)
- Graphics presets. This spec uses fixed *Balanced*-like values. Preset
  wiring is Spec 08, so shadow/pixel-ratio values are isolated in one
  constants file that Spec 08 replaces.
- Models, textures, audio (no assets exist yet)
- Verses on the loading screen. The daily verse is Phase 4 and religious text
  is never invented, so the loading screen shows only neutral gameplay tips
  (see §4).

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| 3D libraries | `three`, `@react-three/fiber`, `@react-three/drei`, `@types/three` | Stack in `architecture.md` |
| Sky | drei `<Sky>` (procedural), no textures | Zero download, fits the ≤ 15 MB budget |
| Ground | One large `PlaneGeometry` mesh with a `MeshStandardMaterial` in a grass-like color from a `game/` constants file | Grey-box first. Final art is Phase 5. |
| Loading progress | drei `useProgress` | Standard R3F loading signal. Works for the glTF models that later phases add. |
| Loading screen visibility | Visible until the first rendered frame of the scene **and** `useProgress` reports no active loading | With no assets yet, progress alone would flash by. Waiting for the first frame makes it a real readiness gate. |
| Loading screen tips | A small list of neutral controls/tips strings in `ui/` (e.g. "Hold Shift to run") | No invented religious content |
| Canvas ownership | `game/` owns everything inside `<Canvas>`. `App` only mounts `<GameCanvas />` and the HUD. | Keeps the `game/` ↔ `ui/` boundary |
| Scene colors | Hex values for lights, sky, ground live in `game/scenes/sceneConstants.ts` | The UI color tokens are for 2D UI. Scene colors are game data, not UI tokens. |

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created or changed by this spec

```
apps/client/
├─ package.json                         # + three, R3F, drei, @types/three
└─ src/
   ├─ App.tsx                           # mounts GameCanvas, LoadingScreen, HUD slot
   ├─ game/
   │  ├─ GameCanvas.tsx                 # <Canvas> + Suspense + readiness signal
   │  └─ scenes/
   │     ├─ World.tsx                   # lights, sky, ground
   │     └─ sceneConstants.ts           # sun direction, light intensities, colors, ground size, fixed quality values
   ├─ stores/
   │  └─ sceneStore.ts                  # { ready: boolean }, set once on first frame
   └─ ui/
      ├─ LoadingScreen.tsx
      ├─ loadingTips.ts
      └─ ConnectionStatus.tsx           # restyled/positioned as a HUD pill (logic unchanged)
```

## 6. Implementation units

Build them in order. Each unit must pass its own verification and the
checklist in §8 before the next unit starts (`ai-workflow-rules.md`).

---

### Unit 1.1 — R3F canvas, lighting, sky, ground

**Boundary:** `apps/client/src/game/`, `apps/client/src/stores/`, `App.tsx`

**Tasks**

1. Add dependencies to `apps/client`: `three`, `@react-three/fiber`,
   `@react-three/drei`; dev: `@types/three`. Use versions compatible with
   React 19 (check the R3F release notes, record the pinned versions in
   `progress-tracker.md`).
2. `game/scenes/sceneConstants.ts`: named constants for sun direction and
   intensity, ambient/hemisphere intensity, ground size (e.g. 200 × 200
   units, **1 unit = 1 meter**), ground color, shadow map size and the
   initial device-pixel-ratio cap. Spec 08 replaces the last two with
   preset values.
3. `game/scenes/World.tsx`: named export `World` rendering
   - a `directionalLight` (the sun) with shadows enabled and a shadow
     camera sized to the ground area around the origin
   - a `hemisphereLight` or `ambientLight` so shadows are never pitch black
   - drei `<Sky>` aligned with the sun direction
   - the ground mesh (`receiveShadow`, rotated flat at `y = 0`)
   No objects are created in render bodies on every frame (code standards).
   Geometry and material are created once (`useMemo` or module level).
4. `stores/sceneStore.ts` (Zustand): `ready: boolean` and `setReady()`.
5. `game/GameCanvas.tsx`: named export `GameCanvas` containing
   `<Canvas shadows dpr={[1, cap]}>`, a `<Suspense>` boundary around
   `<World />`, and a tiny component that calls `setReady()` once, from the
   first `useFrame`, using `getState()` and **not** re-running afterwards.
   The canvas container is `absolute inset-0`.
6. `App.tsx`: render `<GameCanvas />` full-viewport. Keep the Phase 0
   `connectToChurch()` effect unchanged. The game must render regardless of
   the connection status (single-player phase).
7. `ui/ConnectionStatus.tsx`: wrap it in a small top-left HUD container with
   `pointer-events: none` on the container and `pointer-events: auto` only
   on the Retry button, using `bg-hud` and `text-inverse` tokens (no
   hardcoded colors). Logic and text stay as they are.
8. Remove the "Church Online / Foundations build" centered placeholder
   headline (the title moves to the loading screen in unit 1.2).

**Verify**

- `npm run dev` shows a sky, a flat ground to the horizon and soft shadows
  from the sun on the ground (no objects yet, so check by temporarily
  rendering a box and removing it).
- Resizing the window keeps the canvas full-viewport with no scrollbars.
- With the server stopped the scene still renders and the status pill shows
  the error. Retry still works.
- No console errors or warnings (React StrictMode double mount included).
- `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 1.2 — Loading screen

**Boundary:** `apps/client/src/ui/`

**Tasks**

1. `ui/loadingTips.ts`: an `as const` array of short neutral tips
   (movement and camera controls only, e.g. "Hold Shift to run",
   "Drag the mouse to look around", "Click the ground to walk there").
   Do not add religious text.
2. `ui/LoadingScreen.tsx`: named export `LoadingScreen`, following
   `ui-context.md` → Loading screen:
   - `bg-bg-base` full-viewport overlay
   - game title "Church Online" in `font-serif`, `text-text-inverse`
   - gold progress bar (`bg-accent-primary` fill on a muted track,
     `rounded-full`) reading `useProgress().progress`
   - a tip that rotates every ~4 s (`text-text-muted`), chosen from
     `loadingTips`. A `useEffect` interval, cleaned up on unmount.
   - `role="progressbar"` with `aria-valuenow`, `aria-valuemin`,
     `aria-valuemax`
3. Visibility: render while `!sceneStore.ready || progress < 100 when
   active`. When ready, fade out over 250 ms (ease-out, token-based motion
   from `ui-context.md`) and then unmount. It must not block pointer events
   once hidden.
4. Because `useProgress` is a drei hook that reads the three loading
   manager, `LoadingScreen` renders outside `<Canvas>` and reads progress
   through that hook only. It never imports `three` objects (UI boundary).
5. `App.tsx`: render `<LoadingScreen />` above the canvas.
6. Add a unit test for the visibility rule if extracted as a pure function
   (e.g. `isLoadingVisible(ready, active, progress)`), in
   `ui/loadingState.test.ts`.

**Verify**

- Hard reload: dark loading screen with serif title, gold bar and a tip is
  visible, then fades to the scene. The tip text changes if the screen is
  kept visible (throttle the CPU in DevTools or temporarily delay
  `setReady`).
- Text and bar remain centered and readable at 375 px width.
- The loading screen is not in the DOM after the fade and the scene is
  clickable.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#3 No HTML injection:** tips are static strings. No
  `dangerouslySetInnerHTML`.
- **#4 Shared constants:** nothing in this spec belongs in
  `packages/shared` (scene visuals are client-only). Do not duplicate
  `ROOM_NAME`, port or capacity values.
- **#5 Networking boundary:** `game/` and `ui/` do not open connections.
  `App` keeps calling the existing `net/` helpers only.
- **#8 Budget:** no assets are added. The bundle grows by the 3D libraries
  only. Note the gzip size of the client bundle in `progress-tracker.md`.

Code standards to watch: no `setState` or Zustand `set` inside `useFrame`
except the single guarded `setReady()` call, which runs once and is
documented with a short "why" comment.

## 8. Definition of done

- [ ] Units 1.1 and 1.2 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No new console errors
- [ ] `context/progress-tracker.md` updated: current phase, completed units,
      pinned 3D library versions and any decisions that changed
