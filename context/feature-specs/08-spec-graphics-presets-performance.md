# Feature Spec 08 — Graphics Presets & Performance (Phase 1, part 5 of 5)

| | |
|---|---|
| **Phase** | 1 — Single-player prototype (`docs/project-plan.md` §5) |
| **Units** | 1.9 Graphics quality presets, FPS meter & performance verification |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 07 — Camera & click-to-move |
| **Blocks** | Spec 09 — Phase 2 multiplayer core (not yet written) |

Phase 1 is split into five specs:

1. Spec 04 — Scene foundation & loading: units 1.1–1.2
2. Spec 05 — Grey-box church & colliders: units 1.3–1.4
3. Spec 06 — Character controller & placeholder avatar: units 1.5–1.6
4. Spec 07 — Camera & click-to-move: units 1.7–1.8
5. **Spec 08 — Graphics presets & performance** (this spec): unit 1.9. This
   spec holds the **phase "done when"** and the **phase definition of done**.

## 1. Goal

Add the three graphics presets (*Super light / Balanced / Beautiful*) with an
auto-detected default and a way to change them, add a development FPS meter,
and measure the finished prototype against the Phase 1 performance targets.

**Phase 1 done when:** you can walk through every area at 60 fps on a
mid-range laptop and 30+ fps on the *Super light* preset on a low-end phone
(`docs/project-plan.md` §5 Phase 1).

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/architecture.md` — boundaries (`settings/`, `stores/`, `ui/`),
  storage (localStorage holds graphics settings), invariants 4 and 5
- `context/code-standards.md` — "every visual feature must respect the active
  graphics preset", Zustand, Styling, validate localStorage with zod
- `context/ui-context.md` — Settings modal (tabs, Graphics first), Radix
  primitives, component library list, layout (top-right icon buttons), icons,
  typography (`--font-mono` for dev overlays), touch targets
- `context/ai-workflow-rules.md` — scoping and the "before moving on" list
- `docs/project-plan.md` §2.3 (graphics settings), §5 Phase 1, §6 performance
  budget

## 3. Scope

### In scope

- A preset table controlling shadows, pixel ratio, draw distance and
  post-processing
- Auto-detect default preset on first visit, persisted choice afterwards
- Minimal Settings modal with a **Graphics** tab (preset selector)
- First reusable UI primitives needed for it: `IconButton`, `Modal`, `Tabs`
- Dev-only FPS meter and renderer stats overlay
- Performance measurement against the budget and the recorded results

### Out of scope

- Audio, Controls and Safety tabs. Add them when those features exist
  (`ui-context.md` lists all four, only Graphics is built now)
- "Advanced" individual toggles. The plan only requires presets and an
  auto-detect default. Advanced settings are not defined.
- Day/evening lighting, particles, heavy effects (Phase 5)
- Instancing, LODs and asset compression work (nothing heavy exists yet.
  Phase 5 performance pass)
- Server or account-synced settings (localStorage only)
- Mobile joystick and touch camera (Phase 5). Measuring on a phone in this
  phase uses the keyboard-less path only where possible: click-to-move and
  an external keyboard, or the browser's device emulation

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Preset ids | `GRAPHICS_PRESETS = ["super-light", "balanced", "beautiful"] as const` and the `GraphicsPreset` type, in `settings/graphicsPresets.ts` (not `packages/shared`) | Presets are client-only. The server never needs them, so invariant 4 doesn't apply. |
| Preset parameters | See table below. Initial values, tuned on real devices. | The plan names the four levers but gives no values |
| Pixel ratio | `dpr` upper bound per preset, passed to `<Canvas dpr={[1, max]}>` | Largest cost lever on mobile |
| Shadows | Off, 1024 map, or 2048 map, wired into the sun light's `castShadow` and shadow map size | Second biggest lever |
| Draw distance | Camera `far` plus linear fog `far`, per preset | Fog hides the cutoff. Culling saves fill and draw cost. |
| Post-processing | Off for *Super light* and *Balanced*. *Beautiful* adds a subtle bloom through `@react-three/postprocessing`. Only loaded when the preset needs it (dynamic import). | The plan lists "post-processing on/off". Bloom suits candlelight later. Lazy loading protects the initial download budget. |
| Antialiasing | Off for *Super light*, on otherwise (`gl={{ antialias }}`). Changing it re-creates the canvas, so the Canvas is keyed on the antialias flag. | Cheap win on low-end GPUs |
| Auto-detect | A pure function `detectPreset(signals)` using `navigator.hardwareConcurrency`, `navigator.deviceMemory` (when present) and coarse pointer / touch. Low-end or touch with ≤ 4 cores → *Super light*. Otherwise *Balanced*. *Beautiful* is never chosen automatically. | Safe default. The user opts in to the costliest preset. |
| Persistence | `localStorage` key for the chosen preset, parsed with zod on read. Invalid or missing → auto-detect. Persisting means "user chose" only. Auto-detect results are not stored as a choice. | `architecture.md` storage model: graphics settings in localStorage. Validate at the boundary. |
| Store | `settingsStore` (Zustand): `preset`, `setPreset`, `isAutoDetected`. Read through selectors. `game/` reads the resolved parameters with `getState()` or a selector, never from components that re-render per frame. | One store per concern |
| Preset application | A hook `useGraphicsSettings()` returns the resolved parameters for the active preset. `GameCanvas`, the sun light and fog consume it. Scene constants from Spec 04 that were "fixed quality values" are replaced. | Removes the temporary constants Spec 04 isolated |
| FPS meter | Dev only (`import.meta.env.DEV`). Uses drei `<Stats>` or a small custom overlay in `--font-mono`. Shows FPS, draw calls and triangles from `renderer.info`. | Required by the plan for dev mode. Never shipped in production builds. |
| Settings UI | Radix Dialog-based `Modal`, `Tabs`, and `IconButton` in `ui/components/`. A top-right settings icon opens it. | `ui-context.md` component library and layout |

### Preset parameters (initial)

| Parameter | Super light | Balanced | Beautiful |
|---|---|---|---|
| Pixel ratio max | 1 | 1.5 | 2 |
| Shadows | off | 1024 map | 2048 map |
| Antialiasing | off | on | on |
| Camera far / fog far | 80 | 150 | 250 |
| Post-processing | off | off | bloom |

These are starting points. Final numbers are recorded in `progress-tracker.md`
after measuring in unit 1.9. Per-preset budget targets come from plan §6:
draw calls ≤ 80 (*Super light*) / ≤ 150 (*Balanced*), triangles ≤ 100k /
≤ 300k.

Record any choice that changes during implementation in
`progress-tracker.md` → Architecture Decisions.

## 5. Files created or changed by this spec

```
apps/client/
├─ package.json                         # + @radix-ui/react-dialog, @radix-ui/react-tabs, lucide-react, @react-three/postprocessing, postprocessing
└─ src/
   ├─ settings/
   │  ├─ graphicsPresets.ts              # ids, parameter table, parsePreset
   │  ├─ detectPreset.ts                 # pure auto-detect
   │  ├─ graphicsStorage.ts              # load/save with zod
   │  ├─ graphicsPresets.test.ts
   │  ├─ detectPreset.test.ts
   │  └─ graphicsStorage.test.ts
   ├─ stores/settingsStore.ts
   ├─ game/
   │  ├─ GameCanvas.tsx                  # dpr, antialias key, camera far, fog
   │  ├─ effects/PostEffects.tsx         # lazy bloom for Beautiful
   │  ├─ debug/DevStats.tsx              # FPS + renderer.info, dev only
   │  └─ scenes/World.tsx                # sun shadows from preset
   └─ ui/
      ├─ components/IconButton.tsx
      ├─ components/Modal.tsx
      ├─ components/Tabs.tsx
      ├─ modals/SettingsModal.tsx        # Graphics tab only
      └─ hud/TopRightButtons.tsx         # settings icon button
```

## 6. Implementation units

Build it in this order. The unit passes its own verification and the checklist
in §8 before Phase 1 is called done (`ai-workflow-rules.md`). Given its size,
build it in the three steps below (A → B → C), verifying each before the next.

---

### Unit 1.9 — Graphics presets, FPS meter & performance verification

**Boundary:** `apps/client/src/settings/`, `stores/`, `game/`, `ui/`

**Step A — Settings model (no UI yet)**

1. `settings/graphicsPresets.ts`: `GRAPHICS_PRESETS` (`as const`), the
   `GraphicsPreset` type, the parameter table from §4 as a typed record, and
   `parsePreset(value: unknown)` validating with zod. Add the table constants
   so there are no magic numbers in components.
2. `settings/detectPreset.ts`: pure `detectPreset({ cores, memoryGb, isTouch })`
   per §4 (missing signals treated as "unknown, assume mid-range").
3. `settings/graphicsStorage.ts`: `loadPreset()` and `savePreset()` wrapping
   `localStorage` in try/catch (private mode can throw). Reading validates
   with `parsePreset`. Bad data is ignored.
4. `stores/settingsStore.ts`: initial state is the stored preset, else the
   detected one with `isAutoDetected: true`. `setPreset` saves and clears
   the flag.
5. Tests (Vitest, next to each file): every preset has all parameters,
   shadows/dpr/far increase from *Super light* to *Beautiful*, `parsePreset`
   rejects unknown strings and non-strings, `detectPreset` covers
   low-end/touch/desktop/unknown signals, storage ignores corrupted values
   and survives a throwing `localStorage`.

**Verify A:** `npm test` passes. No UI or scene changes yet.

**Step B — Apply presets to the scene**

1. `useGraphicsSettings()` (in `game/` or `stores/`): returns the active
   preset's resolved parameters through a selector.
2. `GameCanvas.tsx`: `<Canvas dpr={[1, pixelRatioMax]} gl={{ antialias }}
   key={antialias} shadows={shadowsEnabled}>`, camera `far` from the preset.
   Replace Spec 04's temporary fixed quality constants. Remove them from
   `sceneConstants.ts` once unused (no dead code).
3. `World.tsx`: sun `castShadow` and shadow map size from the preset. Add
   scene fog (`far` from the preset) with the sky horizon color so the
   cutoff is invisible.
4. `effects/PostEffects.tsx`: renders a subtle bloom only for *Beautiful*,
   loaded with `React.lazy`/dynamic import so the other presets do not
   download it. Disposed on unmount or preset change.
5. `debug/DevStats.tsx`: only when `import.meta.env.DEV`. Shows FPS and,
   from `renderer.info`, draw calls and triangles, using `--font-mono` and
   the HUD token colors (no hardcoded colors). Excluded from production
   builds (verify the production bundle has no meter code or its
   dependency).
6. Temporary way to switch preset for this step is allowed (e.g.
   `localStorage` edit and reload), replaced by the UI in step C.

**Verify B:** changing the stored preset and reloading visibly changes
shadows, sharpness and draw distance. Draw calls and triangles shown by the
dev meter are within budget for each preset. Switching to *Beautiful* loads
the bloom chunk (Network tab). *Super light* never requests it.

**Step C — Settings modal**

1. `ui/components/IconButton.tsx`, `Modal.tsx`, `Tabs.tsx`: built on Radix
   primitives with the token classes and radius scale from `ui-context.md`
   (`rounded-3xl` modal, max ~420 px, `--bg-overlay` backdrop with
   `backdrop-blur`, full-screen sheet on mobile, 150–250 ms ease-out
   motion). Icon buttons have `aria-label`, tooltip and a ≥ 44×44 px touch
   target. Use Lucide icons (stroke 2, `h-6 w-6` for the top-right HUD).
2. `ui/hud/TopRightButtons.tsx`: top-right container with
   `pointer-events: none` and the settings button `pointer-events: auto`.
3. `ui/modals/SettingsModal.tsx`: a `Tabs` shell with one tab, **Graphics**.
   It shows the three presets as a radio-group style selector with a
   one-line description each and marks the current one. It shows an
   "Auto-detected" note when `isAutoDetected`. Changing it calls
   `setPreset` and applies immediately.
4. The modal opens and closes with the button and `Esc`. Focus is trapped
   while open and restored on close (Radix default). Pointer events on the
   modal never reach the canvas, so clicking in the modal does not trigger
   click-to-move.
5. Opening the modal does not pause the world and does not change the camera.

**Verify C:** the settings button opens the modal. Selecting each preset
updates the scene at once and survives a reload. Layout is correct at
375 px width. Keyboard only: Tab reaches the button, Enter opens, Esc
closes. `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Performance verification (part of unit 1.9, required for phase done)

Measure and record. This is a **manual** step. Write results into
`progress-tracker.md` (Session Notes), not into this spec.

1. **Desktop, mid-range laptop (or throttled equivalent):** *Balanced*,
   walk and run through all four areas and back for ≥ 2 minutes. Target:
   steady 60 fps with no sustained drops. Record the draw-call and triangle
   counts at the busiest spot.
2. **Low-end phone (real device preferred, otherwise Chrome DevTools
   device emulation with 6× CPU throttle):** *Super light*. Target: 30+ fps
   while walking. Because touch controls are Phase 5, drive movement with
   click-to-move (tap the ground) or a paired keyboard. Record the device
   and results. Mark emulated results as such.
3. **Initial download:** note the transferred size on first load
   (`≤ 15 MB`, plan §6) and the time to first scene on a throttled 4G
   profile (target ≤ 8 s). The bloom chunk must not be part of it.
4. **Budgets:** *Super light* ≤ 80 draw calls and ≤ 100k triangles.
   *Balanced* ≤ 150 and ≤ 300k.
5. If a target is missed: tune the preset table (not the layout)
   first, then record the final preset values. If it still misses, add an
   entry to Open Questions in `progress-tracker.md` instead of widening
   the scope.
6. Console: no new errors or warnings in a 2-minute session on any preset.

## 7. Invariants that apply

From `architecture.md`. They must hold after each step:

- **#3 No HTML injection:** the settings UI renders static labels only.
- **#4 Shared constants:** presets are client-only, so they stay in
  `settings/`. Nothing here duplicates shared constants.
- **#5 Networking boundary:** no network calls. Settings live in
  localStorage only.
- **#8 Budget:** the bloom effect is lazy. The dev meter is absent from
  production. The initial download stays within the plan §6 limit.

Code standards to watch: every visual feature respects the active preset,
dispose manually created render resources on unmount, validate localStorage
with zod, one store per concern, named exports, touch targets ≥ 44 px, no
hardcoded hex in components, `pointer-events` pattern on HUD containers.

## 8. Definition of done

- [ ] Unit 1.9 steps A, B and C complete, each verified as described
- [ ] Performance verification done and recorded in `progress-tracker.md`
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No new console errors, and no visible frame-rate drop on the *Super
      light* preset
- [ ] `context/ui-context.md` updated if a new primitive or layout pattern
      was added beyond what it already lists
- [ ] `context/architecture.md` updated if `settings/` responsibilities
      changed
- [ ] `context/progress-tracker.md` updated: Phase 1 complete, final preset
      values, measured results, decisions. Propose ticking the Phase 1
      checkboxes in `docs/project-plan.md` (protected file, do not edit)
