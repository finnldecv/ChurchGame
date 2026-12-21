import { hexToRgb } from "./palette";
import type { LightingMood, LightingParameters } from "../../settings/lightingMoods";
import { LIGHTING_PARAMETERS } from "../../settings/lightingMoods";

// Pure blend math for the lighting mood (Spec 36). Moods are converted to numbers once, at module
// load. `blendMood` writes into a caller-owned object, so `useFrame` allocates nothing.

type Rgb = [number, number, number];

/** A mood as plain numbers: colors are 0-1 sRGB channels. */
export interface MoodValues {
  sunColor: Rgb;
  sunIntensity: number;
  sunDirection: Rgb;
  hemisphereSky: Rgb;
  hemisphereGround: Rgb;
  hemisphereIntensity: number;
  fogColor: Rgb;
  lightmapScale: number;
  lampScale: number;
  shaftScale: number;
  skyRayleigh: number;
}

function rgb(hex: string): Rgb {
  const [r, g, b] = hexToRgb(hex);
  return [r / 255, g / 255, b / 255];
}

export function toMoodValues(p: LightingParameters): MoodValues {
  return {
    sunColor: rgb(p.sunColor),
    sunIntensity: p.sunIntensity,
    sunDirection: [p.sunDirection[0], p.sunDirection[1], p.sunDirection[2]],
    hemisphereSky: rgb(p.hemisphereSky),
    hemisphereGround: rgb(p.hemisphereGround),
    hemisphereIntensity: p.hemisphereIntensity,
    fogColor: rgb(p.fogColor),
    lightmapScale: p.lightmapScale,
    lampScale: p.lampScale,
    shaftScale: p.shaftScale,
    skyRayleigh: p.skyRayleigh,
  };
}

export const MOOD_VALUES: Record<LightingMood, MoodValues> = {
  day: toMoodValues(LIGHTING_PARAMETERS.day),
  evening: toMoodValues(LIGHTING_PARAMETERS.evening),
};

export function cloneMoodValues(v: MoodValues): MoodValues {
  return {
    ...v,
    sunColor: [...v.sunColor],
    sunDirection: [...v.sunDirection],
    hemisphereSky: [...v.hemisphereSky],
    hemisphereGround: [...v.hemisphereGround],
    fogColor: [...v.fogColor],
  };
}

function mix(a: number, b: number, t: number): number {
  return a * (1 - t) + b * t;
}

function mixRgb(a: Rgb, b: Rgb, t: number, out: Rgb): void {
  out[0] = mix(a[0], b[0], t);
  out[1] = mix(a[1], b[1], t);
  out[2] = mix(a[2], b[2], t);
}

/** Blends `a` toward `b` by `t` (clamped to 0-1) into `out`. t=0 is `a`, t=1 is `b`. */
export function blendMood(a: MoodValues, b: MoodValues, t: number, out: MoodValues): MoodValues {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  mixRgb(a.sunColor, b.sunColor, k, out.sunColor);
  out.sunIntensity = mix(a.sunIntensity, b.sunIntensity, k);
  mixRgb(a.sunDirection, b.sunDirection, k, out.sunDirection);
  mixRgb(a.hemisphereSky, b.hemisphereSky, k, out.hemisphereSky);
  mixRgb(a.hemisphereGround, b.hemisphereGround, k, out.hemisphereGround);
  out.hemisphereIntensity = mix(a.hemisphereIntensity, b.hemisphereIntensity, k);
  mixRgb(a.fogColor, b.fogColor, k, out.fogColor);
  out.lightmapScale = mix(a.lightmapScale, b.lightmapScale, k);
  out.lampScale = mix(a.lampScale, b.lampScale, k);
  out.shaftScale = mix(a.shaftScale, b.shaftScale, k);
  out.skyRayleigh = mix(a.skyRayleigh, b.skyRayleigh, k);
  return out;
}

/** The blend position (0 day, 1 evening) of a mood. */
export function moodTarget(mood: LightingMood): number {
  return mood === "evening" ? 1 : 0;
}

/**
 * Moves `current` toward `target` by at most `dt / duration`. A non-positive duration (reduced
 * motion) or a huge `dt` lands on the target at once. Never overshoots.
 */
export function stepBlend(current: number, target: number, dt: number, duration: number): number {
  if (duration <= 0) return target;
  const step = Math.max(0, dt) / duration;
  if (current < target) return Math.min(target, current + step);
  return Math.max(target, current - step);
}
