import { WORLD_AREAS } from "@church/shared";

// Where the nave's light shafts and dust are (Spec 36). Pure data and math, no Three.js.
// The shafts start at the nave windows. Until the Spec 30 model names its window empties, the
// windows are three per side wall; swap `NAVE_WINDOWS` for the model's empties when they exist.

const nave = WORLD_AREAS.nave;

export const WINDOW_HEIGHT = 3.4;
export const WINDOW_WIDTH = 1.4;
/** How far in from the wall a shaft reaches the floor. */
const SHAFT_REACH = 4.5;
/** Dust lives between the floor and this height. */
export const DUST_CEILING = 3.6;

export interface Shaft {
  /** The window end. */
  top: { x: number; y: number; z: number };
  /** The floor end. */
  bottom: { x: number; y: number; z: number };
  width: number;
  /** Offset so shafts do not breathe in step. */
  phase: number;
}

const WINDOW_ZS = [-24, -35, -46] as const;

/** The nave's stained-glass windows, west and east, in the order the preset counts take them. */
export const NAVE_SHAFTS: readonly Shaft[] = WINDOW_ZS.flatMap((z, row) =>
  ([-1, 1] as const).map((side, col) => ({
    top: { x: side * (nave.maxX - 0.3), y: WINDOW_HEIGHT, z },
    bottom: { x: side * (nave.maxX - 0.3 - SHAFT_REACH), y: 0.05, z: z + 1.2 },
    width: WINDOW_WIDTH,
    phase: (row * 2 + col) * 1.3,
  })),
);

/** The first `count` shafts, alternating sides, never more than exist. */
export function shaftsFor(count: number): readonly Shaft[] {
  return NAVE_SHAFTS.slice(0, Math.max(0, Math.min(count, NAVE_SHAFTS.length)));
}

/** A small seeded generator (mulberry32), so dust is the same on every run and in tests. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Base positions (x, y, z per mote) inside the shafts of `shafts`, spread over their length and
 * width. The motes drift from here in the vertex shader. Empty when there is nothing to fill.
 */
export function dustPositions(count: number, shafts: readonly Shaft[], seed = 7): Float32Array {
  if (count <= 0 || shafts.length === 0) return new Float32Array(0);
  const out = new Float32Array(count * 3);
  const random = seededRandom(seed);
  for (let i = 0; i < count; i++) {
    const shaft = shafts[i % shafts.length]!;
    const t = random();
    const spread = (random() - 0.5) * shaft.width;
    out[i * 3] = shaft.bottom.x + (shaft.top.x - shaft.bottom.x) * t;
    out[i * 3 + 1] = shaft.bottom.y + (shaft.top.y - shaft.bottom.y) * t;
    out[i * 3 + 2] = shaft.bottom.z + (shaft.top.z - shaft.bottom.z) * t + spread;
  }
  return out;
}
