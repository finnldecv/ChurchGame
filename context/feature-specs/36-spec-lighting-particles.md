# Feature Spec 36 — Day/Evening Lighting and Particles (Phase 5, part 8 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.18 Lighting moods, 5.19 Particles (candle glow, dust in light beams) |
| **Estimate** | ≈ 2–3 days |
| **Status** | Not started. **Optional:** the plan marks this item "(optional)". Build it after Specs 30 and 31, and cut it first if time is short. |
| **Depends on** | Spec 30 — Church and props models (lightmaps, light shafts), Spec 25 — Candles (the glow it improves) |
| **Blocks** | Spec 37 — Performance pass (it measures these effects) |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. Spec 33 — Asset pipeline (gltf-transform): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. **Spec 36 — Day/evening lighting and particles** (this spec): units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

## 1. Goal

Two finishing touches from the plan: a second lighting mood (evening) next to the default bright
day, and particles that make the church feel alive, namely a better candle glow and dust drifting
through the light beams of the nave. Both are cosmetic, client-only, tied to the graphics presets,
and cheap enough for a phone.

**Done when:** a player can switch the lighting between Day and Evening in the graphics settings
and the world changes smoothly (sky, sun, fog, ambient light, lamp and candle strength). The
choice is remembered on the device and never sent to the server. Candles show an improved flame
and glow. The nave shows light shafts with floating dust on Balanced and Beautiful, and a static
version or nothing on Super light. Reduced-motion users get still effects. Frame rate and draw
calls stay inside the budget on every preset.

## 2. References

- `context/ui-context.md` — Theme ("bright daytime courtyard, candlelit interior"), motion rules
- `context/art-style-guide.md` — lighting mood (section 7)
- `context/code-standards.md` — React & R3F (every visual feature respects the preset, no
  allocation or `set` in `useFrame`, dispose, `<Instances>`)
- `context/architecture.md` — Candles (Spec 25 renders them from `candleStore`, three instanced
  meshes, Super light has no glow or flicker, Beautiful has one point light scaled by count),
  Storage Model (localStorage zod rules)
- `context/ai-workflow-rules.md` — do not invent product behavior; ambiguities to the tracker
- `docs/project-plan.md` §5 Phase 5 ("Day/evening lighting (optional), particles (candle glow,
  dust in light beams)"), §6 (budget), §7 (stained-glass light shafts, candlelight)
- Spec 08 (presets, `useGraphicsSettings`, bloom), Spec 25 (`Candles.tsx`), Spec 30 (baked
  lightmaps, lamps)

## 3. Scope

### In scope

- Two lighting moods, Day (default) and Evening, as data
- A Lighting choice in the Graphics tab, stored on the device
- Smooth transition between moods
- Candle flame and glow polish, lantern glow
- Light shafts (cheap additive geometry) and dust motes in the nave
- Per-preset budgets for each effect, and reduced-motion behavior

### Out of scope

- A server-synchronized time of day, or one that follows the real clock (open question)
- A second baked lightmap set for the evening (the evening uses color grading, lamp emissive and
  intensity changes on the day bake)
- Weather, a moving sun, rain, snow, seasons (post-launch roadmap)
- Particles on the avatars, footstep dust, fountain splash
- Any change to candle rules, slots, expiry or messages (Spec 25)

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Moods | `settings/lightingMoods.ts`: `LIGHTING_MOODS` = `day`, `evening`, each with the sun color, intensity and direction, hemisphere sky and ground colors and intensity, fog and sky colors, lightmap intensity multiplier, lamp and candle strength multiplier. Colors come from `palette.ts` (Spec 29). | Data, tuned in one place |
| Default | `day`, as the document says "bright daytime courtyard". | ui-context |
| Choice | A "Lighting" radio pair (Day, Evening) in the Graphics tab, saved with the graphics settings (read field by field, never throws, a bad value is `day`). Per device, not synced, not visible to others. | Plan marks it optional, so keep it a local setting |
| Real clock | Not used. An "Automatic (follow local time)" option is an open question. | Do not invent behavior |
| Transition | The mood is a pair of parameter sets; a ref holds the current blend and a `useFrame` moves it toward the target over 1.5 s by mutating light, fog and background objects (no `set`, no allocation). With reduced motion the change is instant. | Soft motion |
| Evening look | Warmer, dimmer sun, deeper sky, lamps and candles stronger, the baked interior slightly darker, stained-glass shafts weaker. Bloom (Beautiful) picks up the lamps. | "Candlelit interior" |
| Candle polish | The Spec 25 meshes stay instanced. The flame gets a soft two-layer additive sprite with a noise-driven flicker in the shader (a time uniform, no per-candle JS). The glow is a billboard quad per candle (one instanced mesh). Super light: no flicker and no glow, as in Spec 25. Beautiful: the one scaled point light remains. | No new per-candle objects |
| Light shafts | A few additive, depth-write-off cone or plane meshes per window in the nave (one instanced mesh), with a soft gradient texture and a slow fade. Positions come from the model's window empties or from `shared` decor data, whichever Spec 30 defines. | Cheap and good looking |
| Dust motes | One instanced points or quad mesh per area with shafts: Super light 0, Balanced 40, Beautiful 120 (initial values). Motes drift with a simple formula in the vertex shader from a time uniform (no per-frame JS per mote). | Zero CPU per mote |
| Super light | No dust, shafts as a static additive mesh only if the measured cost is under 1 draw call, otherwise none. No new lights. | Plan §6: ≤ 80 calls |
| Budgets | Each effect is measured and recorded in Spec 37. Initial limits: Balanced +4 draw calls and +2k triangles, Beautiful +6 and +3k, Super light +0 to +1. | Plan §6 |
| Reduced motion | `prefers-reduced-motion`: no flicker, motes still, shafts static, instant mood changes. | Accessibility |
| Pausing | Effects far from the camera (outside the area the player is in and its neighbors) are not drawn. The existing draw distance applies. | Performance |
| Lightmaps | `lightMapIntensity` is the only baked-light parameter the mood changes. | No new bake |
| Disposal | Textures, geometries and materials created here are disposed on unmount and on a preset change. | Code standards |

## 5. Files created or changed by this spec

```
apps/client/src/settings/
├─ lightingMoods.ts                   # day, evening data (+ tests)
├─ graphicsStorage.ts                 # + lighting field, read field by field (+ tests)
├─ graphicsPresets.ts                 # effect counts per preset
apps/client/src/stores/settingsStore.ts          # + lighting
apps/client/src/game/
├─ useGraphicsSettings.ts             # exposes lighting
├─ scenes/LightingRig.tsx             # applies the mood with a blend
├─ scenes/moodBlend.ts                # pure blend math (+ tests)
├─ effects/CandleGlow.tsx             # flame and glow polish
├─ effects/LightShafts.tsx            # additive shafts
├─ effects/DustMotes.tsx              # instanced motes, shader-driven
apps/client/src/ui/modals/GraphicsTab (inside SettingsModal)   # Lighting control
```

## 6. Implementation units

---

### Unit 5.18 — Lighting moods

**Boundary:** `apps/client/src/{settings,stores,game/scenes,ui/modals}/`

**Tasks**

1. `lightingMoods.ts` and `moodBlend.ts` (+ tests: blend at 0, 0.5 and 1, endpoints equal the
   moods, blending is monotonic, color blending stays in range).
2. Extend the graphics storage record with the lighting field, read field by field (+ tests: a
   record without it is `day`, a bad value is `day`, wrong version, a throwing storage).
3. `LightingRig.tsx`: moves sun, hemisphere, fog, background and the lightmap intensity toward the
   target in `useFrame` through refs and module-level scratch colors. Search the diff for `set` and
   `new` inside `useFrame`: none.
4. The Lighting control in the Graphics tab, and reduced motion.
5. Decide, with the user's art direction, the final colors of the evening. Record them.

**Verify**

- Switch Day to Evening and back in the courtyard, nave, chapel and garden: smooth, no pop, no
  flash, the interior stays readable, name tags and the UI stay readable over both.
- Reload: the choice is remembered. Edit the stored value to garbage: Day, no error.
- A second browser context on Day while the first is on Evening: neither affects the other, and
  nothing is sent to the server (the network panel shows no message).
- Preset changes keep the mood. Draw calls unchanged.
- `npm test`, `npm run typecheck`, `npm run lint` pass.

---

### Unit 5.19 — Particles: candle glow, light shafts and dust

**Boundary:** `apps/client/src/game/effects/`, `game/interactables/Candles.tsx`

**Tasks**

1. `CandleGlow.tsx`: the flame and glow polish on the existing instanced candles (shader time
   uniform; none on Super light).
2. `LightShafts.tsx` and `DustMotes.tsx` for the nave, with per-preset counts from
   `graphicsPresets.ts`. Everything is created once and disposed on unmount and on a preset change.
3. Reduced-motion rules.
4. Record the cost: draw calls, triangles and frame rate on the three presets, in the nave with 12
   avatars and in the chapel with 12 candles, with and without the effects.

**Verify**

- Chapel with 12 lit candles: a visible, calm flicker on Balanced and Beautiful, none on Super
  light, no extra lights beyond Spec 25's one on Beautiful.
- Nave: light shafts and drifting dust on Balanced and Beautiful. Stand still, walk through them: no
  popping, no z-fighting, they do not hide the avatars or the name tags.
- OS reduced motion on: still effects.
- Measured cost is inside the §4 limits. Frame rate on Super light unchanged (6× CPU throttle).
- No allocation or `set` in `useFrame` (search the diff). No console errors.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build` pass.

## 7. Invariants that apply

- **#4 Shared definitions:** none added. Lighting moods and effect counts are client-only.
- **#5 Networking boundary:** no network code and no message. The mood is never sent.
- **#8 Budget:** the effect limits in §4, measured.

Code standards to watch: every visual feature respects the active preset, no `set` or allocation
in `useFrame`, `<Instances>` or one instanced mesh for repeated effects, dispose on unmount,
tokens or `palette.ts` for colors, named exports.

## 8. Definition of done

- [ ] Units 5.18 and 5.19 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset
- [ ] `context/architecture.md` (effects and lighting, local setting) and `context/ui-context.md`
      (the Graphics tab's Lighting control) updated
- [ ] `context/progress-tracker.md` updated (final colors, counts, measured costs)
- [ ] If the item is cut for time: the plan's checkbox is left for the user to decide, and the
      reason is recorded

## 9. Open questions (defaults used)

- Should the evening follow the player's local clock, or the server's, or stay a manual choice?
  Default: manual, per device.
- Is the Evening mood used for scheduled services (Phase 7)? Default: not decided, not built.
- Which windows and fixtures cast shafts? Default: the nave's windows from the model.
- Should the evening bake get its own lightmaps later? Default: no.
