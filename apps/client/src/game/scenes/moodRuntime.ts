import { MOOD_VALUES, cloneMoodValues } from "./moodBlend";

/**
 * The live lighting mood (Spec 36). `LightingRig` writes it every frame while a change is under
 * way; effects (candles, shafts) and the lightmap loader read it. Plain mutable module state on
 * purpose: nothing here may re-render, and `useFrame` must not allocate or call a store `set`.
 */
export const moodRuntime = {
  /** 0 is day, 1 is evening, moving through the transition. */
  blend: 0,
  /** The blended mood at `blend`. */
  values: cloneMoodValues(MOOD_VALUES.day),
};
