# Feature Spec 22 — Interaction System (Phase 4, part 1 of 7)

| | |
|---|---|
| **Phase** | 4 — Church interactions (`docs/project-plan.md` §5) |
| **Units** | 4.1 Shared furniture layout and grey-box props, 4.2 Interaction hook, prompt, key and button |
| **Estimate** | ≈ 2 days |
| **Status** | Not started |
| **Depends on** | Spec 21 — Avatar persistence & phase verification (Phase 3 complete) |
| **Blocks** | Spec 23 — Sit, Spec 25 — Candle stand, Spec 26 — Prayer wall, Spec 27 — Daily verse |

Phase 4 is split into seven specs, one per item of the plan's Phase 4 checklist:

1. **Spec 22 — Interaction system** (this spec): units 4.1–4.2
2. Spec 23 — Sit: units 4.3–4.4
3. Spec 24 — Database tables and seed data (Prisma): units 4.5–4.6
4. Spec 25 — Candle stand: units 4.7–4.9
5. Spec 26 — Prayer wall: units 4.10–4.12
6. Spec 27 — Daily verse: units 4.13–4.14
7. Spec 28 — Ambient audio and Phase 4 verification: units 4.15–4.17. It holds the
   **phase "done when"** and the **phase definition of done**.

Spec 24 is numbered after Spec 23 only because Sit needs no database. Specs 25, 26 and 27 need
Spec 24 first.

## 1. Goal

One way to interact with things in the church. When a player stands near something they
can use, a prompt appears ("Press E to …", or a button on touch). Pressing it runs that
thing's action. Later specs add the actions. This spec adds the grey-box furniture they
act on, and the shared layout both client and server read.

**Done when:** walking up to a pew, the candle stand, the prayer wall or the welcome board
shows the right prompt and hides it when you walk away. `E` and the Interact button both
trigger the thing's handler (a temporary dev handler for the check). The prompt does not
flicker on the edge of the range, it is not shown while typing, while a modal is open or
while disconnected, and the frame rate and draw calls stay inside the budget.

## 2. References

Implement against these. Do not invent behavior beyond them.

- `context/project-overview.md` — Church Interactions, Core User Flow steps 5–8
- `context/architecture.md` — System Boundaries (`game/`, `ui/`, `net/`), Networking Model
  ("Interactions are server-authoritative"), Invariants 4, 5 and 6
- `context/code-standards.md` — React & R3F ("Interactables share one interaction
  component/hook (proximity check → prompt → send message through `net/`). Don't write
  one-off interaction logic", no allocation in `useFrame`, `<Instances>` for repeated props),
  3D Assets (collision meshes are separate simplified meshes), Testing
- `context/ui-context.md` — Layout ("Center-bottom (contextual): interaction prompt",
  "Bottom-center: action bar (emotes, interact, sit/stand)"), Icons, Border Radius
- `context/ai-workflow-rules.md` — "Grey-box first"
- `docs/project-plan.md` §2.2 (world spaces), §5 Phase 4, §6 (budgets)
- Precedents: `net/localPose.ts` and `game/player/localPosition.ts` (reading the local position
  without allocation), `game/remote/useNearbyRemoteIds.ts` (selection on a timer, not per frame),
  `ui/hud/ActionBar.tsx`, `settings/isTypingTarget.ts`

## 3. Scope

### In scope

- `packages/shared`: a furniture layout (pews, benches, candle stand with slots, prayer wall,
  welcome board) and an `INTERACTABLES` list derived from it, plus a pure distance function
- Grey-box props for all of it in the existing areas, instanced, with simple colliders
- A client hook that finds the nearest usable interactable, a store, a prompt, the `E` key and
  an Interact button in the action bar
- An action registry that later specs fill in

### Out of scope

- Any action. Sit (Spec 23), candles (Spec 25), the prayer wall (Spec 26) and the verse
  (Spec 27) register their own handlers
- New server messages. This spec adds none
- Final models, textures, a highlight outline or particles (Phase 5)
- The mobile virtual joystick and touch camera (Phase 5). The Interact **button** works on touch
  now; it is a normal button
- Clicking an object in the 3D scene to interact (only the key, the button and the prompt
  itself). Click-to-move stays the only scene click
- Interacting with other players

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Kinds | `INTERACTABLE_KINDS = ["seatGroup", "candleSlot", "prayerWall", "welcomeBoard"] as const`, with `InteractableKind`. | The four Phase 4 things. A new kind is one line. |
| Layout file | `shared/src/furniture.ts`: the data (see below). `shared/src/interactables.ts`: `Interactable`, `INTERACTABLES`, `interactableById`, `distanceToInteractable`. Both are pure, no Three.js. | Invariant 4: server (range checks, Spec 23 and 25) and client read one definition |
| Interactable shape | `{ id, kind, x, z, rotY, halfWidth, halfDepth, reach, area }`. The distance is from the player's feet to the nearest point of the rotated box (0 inside it). The prompt shows while distance ≤ `reach`. | A pew is long. A point and a radius would be wrong at its ends. A slot is a tiny box. |
| Ids | Stable strings: `pew:nave-L2`, `bench:garden-1`, `slot:chapel-1-07`, `wall:prayer`, `board:welcome`. Never reused for another thing. | The server stores slot ids in the database (Spec 25) |
| Layout data | Initial layout, tuned by walking and recorded in the tracker: nave pews in rows on both sides of a central aisle at least 3 m wide (the doorway width), 6 seats per pew, about 2.2 m between rows; garden benches (2 seats); one bench in the courtyard; one candle stand in the chapel with 12 slots; the prayer wall and the welcome board in the courtyard (see open question below); no object closer than 1 m to a wall or doorway. | Counts and positions are design values, not product behavior. Seats are defined in Spec 23. |
| Prayer wall location | Courtyard, on the wall facing the spawn, as the default. Recorded as an **open question** in `progress-tracker.md` (the plan lists the prayer wall as its own space without a position). | Do not invent silently. Moving it is a one-line change in `furniture.ts`. |
| Reach | Pews, benches, boards: 1.5 m. Candle slots: 1.2 m. All named in `furniture.ts`. | Close enough to feel "at" the thing |
| Server use | The server re-checks distance with `reach + INTERACT_SERVER_SLACK` (1.0 m), from the player's last accepted position. | Client positions lag by up to about 80 ms at 9 m/s. The client check only decides what to offer. |
| Selection | A pure `pickInteractable(x, z, list, currentId)`: the interactable with the smallest distance within its reach; ties by id; the current one is kept until another is at least 0.3 m closer, or the current is out of reach by more than 0.2 m (hysteresis). | No flicker between two close things |
| When it runs | A hook `useNearestInteractable` runs the selection every 100 ms on a timer outside `useFrame`, reading `localPosition` (no allocation), and writes `interactionStore.targetId` **only when it changes**. | No Zustand `set` inside `useFrame`. 10 Hz is enough. |
| Spatial index | The list is small (under 150 entries). Each area has its own sub-list, picked with `areaAt` for the local position, plus the neighbouring areas. A plain loop over the area's entries. | No grid needed at this size. Measure before adding more. |
| Gates | No target is offered while: the connection status is not `connected`, a text field has focus (`isTypingTarget`), a modal or popover is open (`interactionStore.blocked` counter, set by the shared `Modal` and the emote wheel through one small hook), or the avatar is seated (Spec 23 replaces the prompt with Stand). | Same rules as chat and the wheel |
| Key | `E` (`KeyE`) in `settings/inputBindings.ts` as an `INTERACT_KEY` constant, handled by a `ui/hud` keydown listener, ignoring repeats and typing targets. Not part of ecctrl's movement map. | The plan says "press E". Keeps ecctrl untouched. |
| Prompt | `ui/hud/InteractionPrompt.tsx`, center-bottom above the action bar, a `rounded-full` `bg-hud` pill: key cap "E" and the verb ("Sit"), or just the verb on touch (a `(pointer: coarse)` media query). It is a `<button>` with `pointer-events: auto`, so a tap or click runs the action. `role="status"`, so the label is announced when it appears. | Plan layout. Works on desktop and touch. |
| Verbs | One map in `settings/interactionLabels.ts`: kind → verb text ("Sit", "Light a candle", "Open the prayer wall", "Read the verse"). | One place for UI text. The kinds come from `shared`. |
| Interact button | `ActionBar` gets an Interact button (icon + the same verb, 44 px), `aria-disabled` and showing "Interact" while there is no target. Same handler as the key. | Touch users and keyboard users with the action bar |
| Action registry | `ui/hud/interactionActions.ts`: `registerInteractionAction(kind, { run, isAvailable?, verb? })` and `runInteraction(id)`. `run` receives the `Interactable`. It may call a `net/` helper or open a store-driven modal. `isAvailable(interactable)` (default: always) lets a kind hide one instance, for example a taken candle slot. `verb(interactable)` (default: the kind's verb in `interactionLabels.ts`) lets a kind change its text. A kind with **no registered action offers no prompt**. The hook re-evaluates availability when a store it depends on changes, and on every 100 ms tick. | Keeps handlers out of the hook. Later specs only register. |
| Props | `game/interactables/Furniture.tsx` renders from `furniture.ts`: pews and benches with `<Instances>` (one geometry, one material each), the stand and the boards as a few boxes. No lights. | Draw-call budget, grey-box first |
| Colliders | One cuboid collider per pew, bench, stand and board footprint (named in code as `*Collider` constants). Seats are on top of the pew base (Spec 23 decides how a seated body is held). | Players cannot walk through furniture |
| Budget | Draw calls rise by at most 8 on *Balanced* (shadow pass included) and by at most 4 on *Super light*. Measure and record. | Plan §6: ≤ 150 and ≤ 80 |

## 5. Files created or changed by this spec

```
packages/shared/src/
├─ furniture.ts                 # layout data, reach constants (+ tests: ids unique, inside areas, off walls)
├─ interactables.ts             # INTERACTABLE_KINDS, Interactable, INTERACTABLES, distance (+ tests)
└─ constants.ts                 # + INTERACT_SERVER_SLACK
apps/client/src/
├─ settings/
│  ├─ inputBindings.ts          # + INTERACT_KEY
│  └─ interactionLabels.ts      # kind → verb
├─ stores/interactionStore.ts   # targetId, blocked counter (+ tests)
├─ game/interactables/
│  ├─ Furniture.tsx             # grey-box props and colliders
│  ├─ pickInteractable.ts       # pure selection with hysteresis (+ tests)
│  └─ useNearestInteractable.ts # the 100 ms timer
├─ game/scenes/World.tsx        # mounts Furniture and the hook
└─ ui/
   ├─ hud/InteractionPrompt.tsx
   ├─ hud/interactionActions.ts # registry (+ tests)
   ├─ hud/useInteractKey.ts
   ├─ hud/useBlockInteraction.ts# modals and the wheel register themselves as blocking
   ├─ hud/ActionBar.tsx         # + Interact button
   └─ components/Modal.tsx      # uses useBlockInteraction
```

## 6. Implementation units

---

### Unit 4.1 — Shared furniture layout and grey-box props

**Boundary:** `packages/shared/`, `apps/client/src/game/{interactables,scenes}/`

No interaction yet. This unit is the scene work, kept apart from the UI work (workflow rules,
"When to Split Work").

**Tasks**

1. `furniture.ts` and `interactables.ts` with the layout above (+ tests: every id is unique and
   stable-looking, every box is inside its area and at least 1 m from walls and doorways,
   the nave aisle is at least 3 m wide, no two boxes overlap, `distanceToInteractable` is 0
   inside the box, grows with distance, and is correct for a rotated box).
2. `Furniture.tsx`: instanced pews and benches, the candle stand with its 12 slot holders
   (instanced), the prayer wall and welcome board as plain boxes with a front face that is easy
   to tell apart by color from the back. Colors from the theme's grey-box palette used so far
   (`greyboxShared.ts`), none hardcoded elsewhere.
3. Colliders for each footprint. Check that the nave doorway, the chapel doorway and the aisle
   stay passable by walking through them.
4. Respect the graphics preset: shadows follow the existing sun settings, nothing else.

**Verify**

- Walk the nave aisle, the chapel and the garden. Props stand where the layout says, face the
  right way, and block the player. Doorways stay open.
- Draw calls and triangles on *Super light*, *Balanced* and *Beautiful* at the spawn point and
  inside the nave and the chapel (the busiest spots). Record before and after.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

---

### Unit 4.2 — Interaction hook, prompt, key and button

**Boundary:** `apps/client/src/{game/interactables,stores,settings,ui}/`

**Tasks**

1. `pickInteractable.ts` (+ tests: nearest wins, tie by id, hysteresis keeps the current,
   releases beyond reach + 0.2, nothing in range gives `null`, a rotated pew is reachable at
   its ends).
2. `interactionStore` (+ tests: the target changes only on a different id, the blocked counter
   goes up and down and never below 0).
3. `useNearestInteractable`: the 100 ms timer, gates from §4, cleared on unmount and when the
   connection drops. Reads `localPosition`; allocates nothing per tick.
4. `interactionActions.ts` (+ tests: register, replace, run an unregistered kind does nothing,
   `isAvailable` false hides that instance and the next nearest available one is offered, a
   custom `verb` is used, a thrown action is caught and logged without the text of any user
   input).
5. `InteractionPrompt`, `useInteractKey` and the ActionBar Interact button. `E` runs the same
   path as the button. A held key does not repeat. A prompt only shows for kinds that have a
   registered action.
6. `Modal` and the emote wheel register as blocking while open, through `useBlockInteraction`.
7. At 375 px the prompt and the action bar do not overlap each other or the chat button.

**Verify**

- Temporarily register a dev handler for every kind that logs the id (remove it afterwards).
  Walk to each prop: the right verb shows at about the reach distance, disappears when walking
  away, and `E` and a click on the prompt both log the id once.
- Stand on the edge of a pew's range and sway: no flicker.
- Open the settings modal, the emote wheel and the chat input: no prompt, and `E` typed into the
  chat box inserts the letter and triggers nothing.
- Stop the server: the prompt goes away.
- The 12-avatar and 5-tab cases of earlier specs are unchanged. No store `set` inside
  `useFrame` (search the diff). No new console errors.
- `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass.

## 7. Invariants that apply

From `architecture.md`. They must hold after each unit:

- **#4 Shared definitions:** layout, kinds, ids and reach live in `shared` only.
- **#5 Networking boundary:** this spec opens no connection. Handlers that send messages call
  `net/` helpers, never `game/`.
- **#6 Server authority:** the client range check only decides what to offer. The server checks
  again for every action it owns (Specs 23 and 25).
- **#8 Budget:** the added draw calls are measured and within §4.

Code standards to watch: one shared interaction hook (no one-off logic), no allocation and no
store `set` in `useFrame`, `<Instances>` for repeated props, 44 px targets, named exports.

## 8. Definition of done

- [ ] Units 4.1 and 4.2 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`,
      `npm test` and `npm run build` pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/architecture.md` updated: the furniture layout and interactable definitions in
      `shared`, the server's `reach + slack` rule, the interaction flow (hook → store → prompt →
      action registry)
- [ ] `context/ui-context.md` updated: interaction prompt, the Interact button in the action bar
- [ ] `context/progress-tracker.md` updated with the final layout numbers, the measured draw
      calls and the prayer wall position decision
