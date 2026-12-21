# Feature Spec 34 — UI Design Pass (Phase 5, part 6 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.13 Audit, tokens and focus, 5.14 HUD, chat and menus pass |
| **Estimate** | ≈ 3 days |
| **Status** | Not started |
| **Depends on** | Spec 29 — Art direction (contrast audit and palette). Independent of the models. |
| **Blocks** | Spec 35 — Mobile (layouts build on this), Spec 37 — Verification |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. **Spec 34 — UI design pass** (this spec): units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

## 1. Goal

The plan's item is "UI design pass: HUD, chat, menus following `context/ui-context.md`". The UI
was built one spec at a time over four phases. This spec makes it one coherent interface: the
documented layout is complete, every component follows the tokens, radii, motion and 44 px rules,
and the loose ends the earlier verification runs found are closed. It adds no feature that the
context files do not already describe.

**Done when:** a review of every screen and component against `ui-context.md` finds no drift;
the HUD has the player card and area name that `ui-context.md` describes; the settings modal has
its Controls tab; focus returns to a sensible control after every modal closes (the known Phase 4
finding); contrast meets WCAG AA for text; motion follows the 150–250 ms rule and respects
`prefers-reduced-motion`; and the 3D world with the UI over it looks like one design.

## 2. References

- `context/ui-context.md` — all of it. Theme, Colors, Typography, Border Radius, Component
  Library, Layout Patterns (top-left player card and area name, top-right buttons, bottom-left
  chat, bottom-center action bar, modals, toasts, loading screen, settings tabs), Icons
- `context/art-style-guide.md` (Spec 29) and the contrast audit
- `context/code-standards.md` — Styling (tokens only, radius scale, `pointer-events`, 44 px, test
  at 375 px), React & R3F (Zustand selectors)
- `context/ai-workflow-rules.md` — do not invent product behavior; missing requirements go to the
  tracker
- `docs/project-plan.md` §1 (pillars: peaceful, instant, safe), §2.3, §7
- Progress tracker: "Phase 4 verification, 6 Accessibility" (focus falls to the page body after
  `Esc`; the action bar at 375 px and the Audio tab by keyboard were not checked), Spec 08
  (`IconButton` tooltip is the native `title`), Spec 20 (name tag and bubble heights)

## 3. Scope

### In scope

- A component-by-component audit against `ui-context.md`, with the drift list fixed
- Focus management: a shared way to return focus after a modal closes, including modals opened
  from the Interact prompt or the `E` key
- The top-left player card and current area name (documented in the layout, not built yet)
- A Controls tab in the settings modal that lists the real key and mouse bindings (read from
  `inputBindings.ts`; touch controls are added by Spec 35)
- A motion and reduced-motion pass, a z-index scale, an icon consistency pass
- Name tag, speech bubble, prompt and toast visuals checked against the final palette
- The loading screen's final layout (title, gold bar, tips)

### Out of scope

- New features: no notice board or events button (Phase 7), friends (Phase 6) or help button
  content (open question), no new settings
- Mobile-specific layout work (Spec 35)
- The final name or logo (the loading screen keeps the working title)
- Changing a token value without the user's agreement (a failing contrast pair is proposed)
- A visual-regression test setup (screenshots are taken by hand and listed in Verify)
- Translating the UI (post-launch)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Source of truth | `ui-context.md` is the spec. Where code and document disagree, decide per item: fix the code, or fix the document and say why. Each decision goes in the tracker. | The rules say to keep them in sync |
| Audit list | A checklist in the tracker with one row per component (`Button`, `IconButton`, `TextField`, `Modal`, `Tabs`, `RadioGroup`, `Swatch`, `Toast`, HUD pieces, every modal): tokens only, radius, 44 px, focus ring, hover/active/disabled, motion, text size, `pointer-events`. | Makes "no drift" checkable |
| Focus return | A small `ui/components/focusReturn.ts`: when a modal opens from the prompt, the `E` key or the action bar, remember `document.activeElement` (or the Interact button when it exists) and restore it on close; if that element is gone, focus the action bar's Interact button or, failing that, the canvas container. `Modal` takes the stored target through its existing `returnFocusRef`. | Closes the Phase 4 finding |
| Player card | Top-left: a `rounded-2xl` `bg-hud` card with an avatar badge (a small `rounded-full` circle in the outfit color), the display name and "Hall N", and the current area name under it. It replaces nothing: the connection pill stays a separate `role="status"` element. The area name comes from `areaAt` of the local position on a slow timer (500 ms, as the audio director does), written to a store only on change. | `ui-context.md` Layout Patterns |
| Area labels | Names come from one table in `settings/areaLabels.ts` (Courtyard, Nave, Chapel, Garden). Wording is a content item, see §9. | One place |
| Controls tab | Lists movement (WASD/arrows, Shift to run), camera (drag, wheel), click to walk, `E` interact, `Enter` chat. Read from `inputBindings.ts` and `INTERACT_KEY`, so the text cannot drift. Touch rows appear after Spec 35. | Plan: settings tabs include Controls |
| Motion | A `--motion-fast` (150 ms), `--motion-base` (200 ms) and `--motion-slow` (250 ms) set of tokens and one easing. Nothing under 150 ms except focus rings, nothing bounces. `prefers-reduced-motion`: transitions are 0 and the spinning preview and the toast slide stop. | ui-context Theme |
| Z-index | One documented scale in `theme.css`: world-space tags 5, HUD 10, prompt 20, popovers 30, modal 40, toast 50, loading 60. No literal z-index in components. | Tags already use 5 and 0 |
| Icons | Lucide only, stroke width 2, sizes `h-4 w-4`, `h-5 w-5`, `h-6 w-6` as documented. Icon-only buttons have `aria-label` and a tooltip. The native `title` tooltip may be replaced by the Radix Tooltip the document lists, if it does not hurt touch. | ui-context Icons |
| Text | Base 15 px desktop, 16 px mobile and inputs always 16 px. Serif only for headings, verses, prayer cards. Vietnamese diacritics render with Nunito and Lora (checked with a test string in each component that shows names). | Typography |
| Loading screen | `--bg-base`, the title in `--font-serif`, the gold bar, a rotating tip. The "verse or tip" in the document is **tips only** until a verse source for the loading screen is chosen (no scripture is invented, and the daily verse needs a connection). | Not invented |
| Names and bubbles | Final look: name tag pill and speech bubble use the palette and the token set; no change to behavior or counts (12 within 20 m). | Spec 13, 16 |
| Dev overlays | `DevStats` and the physics debug stay development-only and out of the production bundle (check). | Existing rule |
| A11y | Roles, labels and live regions as built (`role="status"` pill, `role="log"` chat). Add: the area name is not a live region (it would chatter), the player card is a plain group. | Not noisy |

## 5. Files created or changed by this spec

```
context/ui-context.md                        # drift fixes, new pieces documented
apps/client/src/styles/theme.css             # motion tokens, z-index scale
apps/client/src/ui/
├─ components/focusReturn.ts                 # remember and restore focus (+ tests)
├─ components/{Modal,IconButton,Button,...}  # audit fixes
├─ hud/PlayerCard.tsx                        # avatar badge, name, hall, area
├─ hud/TopRightButtons.tsx                   # audit fixes only
├─ hud/{ActionBar,InteractionPrompt}.tsx     # focus and polish
├─ modals/ControlsTab.tsx                    # new, in SettingsModal
├─ modals/SettingsModal.tsx                  # + Controls tab
├─ LoadingScreen.tsx                         # final layout
apps/client/src/settings/areaLabels.ts       # area display names (+ tests)
apps/client/src/stores/areaStore.ts          # current area, written on change only
apps/client/src/game/…                       # an area timer hook (no useFrame writes)
```

## 6. Implementation units

---

### Unit 5.13 — Audit, tokens and focus

**Boundary:** `apps/client/src/ui/`, `apps/client/src/styles/`, `context/ui-context.md`

**Tasks**

1. Write the audit table (one row per component and screen) and fill it by reading the code and
   running the app at 375 px, 768 px and 1280 px. List each drift.
2. Fix each drift: tokens instead of literals, radius scale, 44 px targets, focus rings, hover and
   disabled states, text sizes.
3. Motion tokens and the reduced-motion rules. Z-index scale. Replace literals (search for
   `z-[`, `duration-`, `ease-`).
4. `focusReturn.ts` (+ tests with a DOM: restores the remembered element, falls back when it is
   gone, nothing remembered gives the fallback). Use it from `Modal`, the candle, prayer wall and
   verse actions.
5. Apply the Spec 29 contrast results the user agreed to.

**Verify**

- Open the candle modal with `E`, press `Esc`: focus is on the Interact button or the fallback,
  never on the page body. Same for the prayer wall, the verse card, settings, the report modal and
  the emote wheel.
- Tab through the whole HUD and every modal with the keyboard only: a visible focus ring each time,
  no trap, no dead stop.
- With the OS "reduce motion" on: no spinning preview, no sliding toasts.
- Search `ui/` for hex colors and `dangerouslySetInnerHTML`: none.
- `npm test`, `npm run typecheck`, `npm run lint` pass.

---

### Unit 5.14 — HUD, chat and menus pass

**Boundary:** `apps/client/src/ui/`, `apps/client/src/settings/`, `apps/client/src/stores/`

**Tasks**

1. `areaStore`, the area timer and `PlayerCard` (+ tests: area from position, store written only
   on change, hidden before the join and while the creator is open).
2. `ControlsTab` and the Settings tabs: Graphics, Audio, Controls, Safety, in that order.
3. Chat panel, action bar, prompt, toasts, People panel, report and candle and prayer modals:
   visual polish to the audit's list only (spacing, type scale, translucent surfaces, shadows).
4. Loading screen: final layout and the gold bar's motion.
5. Review the name tags and bubbles over bright and dark backgrounds on all three presets.
6. Update `ui-context.md` for everything built or changed.

**Verify**

- Take screenshots of: loading, creator, courtyard HUD, chat open and closed, action bar with and
  without a prompt, each modal, settings (four tabs), People panel. Review them together as one
  set for consistency. Keep the list in the tracker.
- 375 px: no horizontal scroll anywhere, every target ≥ 44 px, the player card clear of the
  top-right buttons and the status pill.
- Vietnamese name test (`Nguyễn Văn An`) in the card, tags, chat and People rows.
- Frame rate on Super light unchanged. The production bundle has no dev overlay code.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` pass.

## 7. Invariants that apply

- **#3 No HTML from user text:** every name and message stays text nodes.
- **#4 Shared definitions:** no new shared data (area labels are client display text).
- **#5 Networking boundary:** no network code in `ui/`.

Code standards to watch: tokens only, radius scale, `pointer-events: none` containers with `auto`
on controls, 44 px targets, Zustand selectors, one component per file, no store writes in
`useFrame`.

## 8. Definition of done

- [ ] Units 5.13 and 5.14 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/ui-context.md` updated for every change (player card, Controls tab, motion, z-index)
- [ ] `context/progress-tracker.md` updated (the audit table, decisions, screenshots list, open
      questions)

## 9. Open questions (defaults used)

- A Help button (the document lists "help" at the top right). Default: none until the user writes
  the help content. No help text is invented.
- Area display names and any short description. Default: Courtyard, Nave, Chapel, Garden.
- A verse or a tip on the loading screen. Default: tips only.
- Replace the native `title` tooltip with the Radix Tooltip? Default: yes, only if it works with
  keyboard focus and is not shown on touch.
