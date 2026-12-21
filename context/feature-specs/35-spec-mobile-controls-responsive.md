# Feature Spec 35 — Mobile Controls and Responsive UI (Phase 5, part 7 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.15 Touch input, joystick and camera, 5.16 Responsive UI and safe areas, 5.17 Mobile behavior and device matrix |
| **Estimate** | ≈ 4–5 days |
| **Status** | Not started |
| **Depends on** | Spec 28 — Ambient audio & Phase 4 verification (Phase 4 complete). Spec 34 for the HUD layout. Needs no art. |
| **Blocks** | Spec 37 — Verification |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. **Spec 35 — Mobile controls and responsive UI** (this spec): units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

## 1. Goal

Today the game is built for a mouse and keyboard. `CameraRig` listens to mouse-style pointer
events, there is no joystick, and the layouts were only checked at 375 px in an emulated desktop
browser. This spec makes the whole game playable on a phone: a virtual joystick, touch camera and
zoom, tap to walk, a UI that fits and respects safe areas and the on-screen keyboard, and a
checked device matrix. Mobile sends the same network messages as desktop, so the server does not
change.

**Done when:** on a real phone (portrait and landscape) a player can create an avatar, walk with
the joystick, look around with one finger, zoom with two, tap the ground to walk, sit, light a
candle, open the prayer wall, chat with the on-screen keyboard open, and use the emote wheel, with
no page scroll, zoom or pull-to-refresh getting in the way, nothing hidden under a notch or the
home bar, and every target at least 44 px. A desktop with a mouse is unchanged. A hybrid laptop
with touch works with both.

## 2. References

- `context/ui-context.md` — Layout Patterns (bottom-left chat collapses to a button and "the
  joystick takes this corner"), action bar and emote wheel behavior at 375 px, Toasts
- `context/code-standards.md` — Styling (44 px targets, mobile-first, test at 375 px,
  `pointer-events`), React & R3F (no `set` in `useFrame`, `getState()`)
- `context/architecture.md` — Networking (movement client-authoritative, validated by speed),
  Invariants 1, 5
- `context/project-overview.md` — Mobile controls: virtual joystick and touch camera
- `context/ai-workflow-rules.md` — one feature unit at a time; do not invent behavior
- `docs/project-plan.md` §2.3 (mobile controls), §6 (30+ fps on a low-end phone, *Super light*),
  §9 (manual device matrix: Android Chrome, iOS Safari, one low-end Android phone)
- Spec 06 (ecctrl input), Spec 07 (`CameraRig`, `GroundClickTarget`, click-to-move steering feeds
  ecctrl's joystick input), Spec 19 (emote wheel), Spec 22 (prompt), Spec 08 (auto-detect)

## 3. Scope

### In scope

- An input-mode store (mouse or touch), `touch-action` and viewport rules
- A floating virtual joystick, a movement input store the player reads, walk and run by deflection
- Touch camera: one-finger orbit, two-finger pinch zoom, tap to walk (existing click-to-move)
- Responsive and safe-area-aware HUD and modals at phone sizes, portrait and landscape
- On-screen keyboard handling for chat and text fields
- Mobile behavior: background and resume, orientation change, audio unlock, battery and heat
- The Controls tab gets touch rows. A written device matrix and results

### Out of scope

- Native apps (plan §2.4), haptics, gyroscope, gamepad support
- A second joystick or a camera stick (the camera is a drag)
- Changing the movement rules or any network message
- Offline play, install prompts and PWA features (not in the plan)
- Tablet-specific layouts beyond the responsive rules

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Input mode | `stores/inputModeStore.ts`: `mode` is `mouse` or `touch`, set from the **pointer type of the last real pointer event** (a touch `pointerdown` sets `touch`, a mouse one sets `mouse`). Not from user-agent or `(pointer: coarse)` alone, which lies on hybrid laptops. Initial value from `(pointer: coarse)`. | Both devices work |
| Where | Detection in `ui/` or a small hook in `App`; the joystick component in `ui/hud/`; the store in `stores/`. `game/` reads the store with `getState()`. | Boundaries |
| Canvas gestures | `touch-action: none` on the canvas container and the joystick area only. Scrollable modal content uses `touch-action: pan-y`. `overscroll-behavior: none` on `html` and `body`. `user-select: none` and `-webkit-touch-callout: none` on game surfaces. Long-press context menu is prevented on the canvas. Browser pinch-zoom of the page stays available on inputs and modals (no `user-scalable=no`). | Stops pull-to-refresh and page zoom without blocking accessibility |
| Viewport | `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">`. App height from `100dvh` with a `100vh` fallback. | Notches, dynamic toolbars, the keyboard |
| Safe areas | CSS variables `--safe-top/right/bottom/left` from `env(safe-area-inset-*)` in `theme.css`; every fixed HUD element offsets by them. | Nothing under a notch or the home bar |
| Joystick | A **floating** joystick: it appears where the left thumb touches inside the left 50 % of the screen on bare canvas (not on a HUD control, which keeps the pointer). Base 120 px, knob 56 px (touch ≥ 44 px), dead zone 10 %, the vector is clamped to the base radius. It disappears on release. | Avoids the chat button corner conflict and suits any hand size |
| Walk or run | Deflection under 85 % is walk, from 85 % is run (initial constants in `settings/touchSettings.ts`). No separate run button. | Matches Shift behavior with one control |
| Feeding the player | The joystick writes `{ x, y, run }` into `stores/moveInputStore.ts` (a plain object mutated through `getState()`, no React render per move). `Player.tsx` reads it each frame and forwards it as ecctrl's joystick input in camera space, **the same path click-to-move already uses** (Spec 07), then applies the existing gates (connected, typing, seated). | One steering path, same server validation |
| Camera drag | The camera rig handles pointers by id: the first free pointer outside the joystick orbits (0.005 rad/px as on desktop, tuned for touch), a second pointer starts pinch zoom (`distance` change × a constant), releasing one ends the pinch without a jump. Mouse behavior unchanged. | Spec 07 constants kept |
| Tap | A tap on the ground (movement under 10 px and under 300 ms, one pointer) sets the click-to-move target as a click does. A drag or a two-finger gesture never does. Tapping the joystick area does nothing. | Spec 07 rule, with touch thresholds |
| Interact on touch | The prompt is already a button (Spec 22); the key cap is hidden on touch. Taps on prompt, action bar, emote wheel keep working. | Existing |
| Chat | The chat button stays at the left edge (44 px). With the keyboard open (visualViewport smaller than the layout viewport) the chat sheet sits above the keyboard and the input stays visible. Opening it does not move the avatar (the typing gate already ignores game keys, the joystick is also off while an input has focus). | Spec 16 |
| Action bar | Bottom-center. In landscape it stays clear of the joystick zone (left) and the chat button. Order and sizes checked at 320, 375, 390, 414 and 844 × 390. | Spec 19 numbers |
| Modals | Sheets under 640 px as built. In landscape phone height (< 480 px) the avatar creator hides the preview canvas and the modal scrolls inside. | Fits a small height |
| Presets | A touch device with ≤ 4 cores or low memory already defaults to *Super light* (Spec 08). The pixel ratio cap stays 1 there. | Existing |
| Background | When the page is hidden the render loop stops (R3F `frameloop` set to `never`/`demand` via the Page Visibility API) and resumes on return. The reconnect logic (Spec 14) handles a socket the OS closed. | Battery, heat |
| Audio on mobile | Unchanged from Spec 28: starts after the join click. A silent-switch note goes in the Audio tab help text only if testing shows it matters. | Existing |
| Orientation | A resize or orientation change updates the camera aspect and the layouts with no reload. | Normal |
| Server | No change. The joystick moves the same body, the sender sends the same `move`. | Invariant 1 |
| Tests | Pure functions have unit tests: joystick vector and run threshold, pinch distance math, tap versus drag, mode switching. Real behavior is checked on devices. | §9 of the plan |

## 5. Files created or changed by this spec

```
apps/client/index.html                       # viewport meta
apps/client/src/styles/theme.css             # safe-area variables, dvh, overscroll
apps/client/src/settings/touchSettings.ts    # dead zone, run threshold, pinch, tap limits
apps/client/src/stores/
├─ inputModeStore.ts                         # mouse | touch (+ tests)
├─ moveInputStore.ts                         # joystick vector, mutated without renders
apps/client/src/ui/hud/
├─ VirtualJoystick.tsx                       # floating joystick
├─ joystickMath.ts                           # vector, dead zone, run (+ tests)
├─ useInputMode.ts                           # pointer type detection
apps/client/src/game/camera/
├─ CameraRig.tsx                             # pointer ids, pinch
├─ touchGestures.ts                          # pinch and tap math (+ tests)
apps/client/src/game/player/Player.tsx       # reads moveInputStore
apps/client/src/game/GameCanvas.tsx          # frameloop and visibility
apps/client/src/ui/                          # responsive and safe-area fixes
apps/client/src/ui/modals/ControlsTab.tsx    # touch rows
```

## 6. Implementation units

---

### Unit 5.15 — Touch input, joystick and camera

**Boundary:** `apps/client/src/{stores,ui/hud,game/camera,game/player,settings}/`

**Tasks**

1. `inputModeStore` and `useInputMode` (+ tests: first touch sets touch, a later mouse event sets
   mouse, the initial value).
2. `joystickMath.ts` (+ tests: dead zone, clamping at the base radius, walk below and run above
   85 %, zero vector on release).
3. `VirtualJoystick.tsx`: floating, left half only, ignores HUD controls, cleans up on pointer
   cancel and on unmount. `moveInputStore` mutation without React renders.
4. `Player.tsx` reads the store in the frame loop (no `set`, no allocation) and reuses the
   click-to-move steering input. Gates stay: not connected, typing target, seated (a stand is sent
   by the existing walk-off logic).
5. `CameraRig` pointer ids, one-finger orbit, pinch zoom (+ `touchGestures.ts` tests).
6. Tap to walk with touch thresholds.

**Verify**

- On a phone (or a touch emulation plus a real device later): the joystick appears under the thumb
  and walks and runs; letting go stops; the camera orbits with the right thumb at the same time;
  pinch zooms between 2 and 10 m with no jump.
- Mouse and keyboard play is unchanged (walk, run, orbit, wheel, click to walk).
- A hybrid device: touch then mouse switches modes with no stuck joystick.
- Search the diff for `set(` and allocation in `useFrame`: none.
- `npm test`, `npm run typecheck` and `npm run lint` pass.

---

### Unit 5.16 — Responsive UI and safe areas

**Boundary:** `apps/client/index.html`, `apps/client/src/{styles,ui}/`

**Tasks**

1. Viewport meta, `dvh`, safe-area variables, `overscroll-behavior`, `touch-action` rules.
2. Apply the safe-area offsets to the status pill, player card, top-right buttons, chat button and
   sheet, action bar, prompt and toasts.
3. Layouts at 320, 375, 390, 414, 768 (portrait) and 568 × 320, 844 × 390 (landscape): each HUD
   piece and each modal. Fix overlaps, clipping and tiny targets.
4. Keyboard handling with `visualViewport` for the chat input, the creator's name field, the candle
   intention and the prayer request fields.
5. Landscape short-height rule for the creator (hide the preview, scroll inside).
6. Touch rows in the Controls tab.

**Verify**

- Each size and orientation above: no horizontal scroll, nothing under the notch, home bar or
  rounded corners (Chrome's device emulation with a notch, then a real iPhone and Android),
  targets ≥ 44 px (measure with the DOM).
- Open the keyboard in each text field: the field stays visible and the layout recovers on close.
- The action bar, prompt and emote wheel never overlap the joystick area or the chat button.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run format:check` pass.

---

### Unit 5.17 — Mobile behavior and device matrix

**Boundary:** `apps/client/src/game/GameCanvas.tsx`, `net/` (observation only), the tracker

**Tasks**

1. Pause the render loop while hidden and resume without a time jump (the movement sender and the
   interpolation clocks must not treat the pause as walking time; the server already clamps).
2. Resume after lock and after switching apps: the Spec 14 reconnect path restores the player, or
   the Rejoin modal shows.
3. Orientation change test, a long session heat and battery note (10 minutes on a real phone).
4. Write the device matrix in the tracker and run it: Chrome and Edge, Firefox and Safari on
   desktop; Android Chrome (mid and **one low-end**); iOS Safari. Each row: loads, creator,
   joystick, camera, sit, candle, prayer wall, chat with keyboard, audio starts, frame rate
   estimate, problems. Rows that could not be run are listed, not skipped.

**Verify**

- Lock the phone for 30 s and unlock: no teleport, no duplicate avatar for the other tab.
- Switch to another app for 2 minutes and back: reconnects or shows the Rejoin modal.
- Frame rate on the low-end phone on *Super light* is 30+ fps while walking in the busiest area
  (a real number, not an emulation).
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

- **#1 Validation / rate limits:** touch changes nothing about what is sent. The same `move`
  rate and limits apply.
- **#5 Networking boundary:** the joystick and camera never open a connection.
- **#6 Server authority:** unchanged. Speed and bounds are still checked on the server.

Code standards to watch: no `set` or allocation in `useFrame`, `pointer-events: none` containers
with `auto` on controls, 44 px targets, 375 px tested, dispose listeners on unmount, named exports.

## 8. Definition of done

- [ ] Units 5.15, 5.16 and 5.17 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] 30+ fps on the *Super light* preset on a real low-end phone (number recorded)
- [ ] `context/ui-context.md` updated (joystick, safe areas, landscape rules, keyboard)
- [ ] `context/architecture.md` updated (input mode, joystick path, visibility handling)
- [ ] `context/progress-tracker.md` updated (device matrix, results, what was not run)

## 9. Open questions (defaults used)

- A run button instead of rim deflection? Default: deflection.
- A fixed joystick position setting (left or right handed)? Default: floating, left half. A
  setting is a later request.
- Is landscape phone play supported at launch? Default: yes, with the short-height rules.
- Minimum supported phones and browser versions. Default: the latest two major versions of Chrome
  and Safari on a phone from the last four years. The user confirms the list.
