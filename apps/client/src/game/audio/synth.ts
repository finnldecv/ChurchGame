/**
 * Placeholder sounds, generated as sample arrays so nothing needs a file (Spec 28).
 *
 * These are TECHNICAL PLACEHOLDERS, not music. No tune, hymn or melody is written here. Real
 * music and effects come from the user or a later asset step and swap in through the manifest.
 * Every function is pure (a seeded generator, no `Math.random`), so tests need no audio hardware.
 */

export const SAMPLE_RATE = 22_050;

/** Loop length of the pads and the crackle, in seconds. Partials use whole cycles of it. */
export const LOOP_SECONDS = 4;

export interface PadSpec {
  /** Root pitch in Hz. Snapped so it holds whole cycles in the loop. */
  root: number;
  /** Partial ratios and their relative levels. */
  partials: readonly { ratio: number; level: number }[];
  /** Whole cycles of the slow amplitude change over one loop. */
  swell: number;
}

/** One pad per area, different pitch and brightness. Not a tune: a held, slowly breathing tone. */
export const PAD_SPECS = {
  courtyard: {
    root: 196,
    partials: [
      { ratio: 1, level: 1 },
      { ratio: 1.5, level: 0.5 },
      { ratio: 2, level: 0.3 },
    ],
    swell: 1,
  },
  nave: {
    root: 130.5,
    partials: [
      { ratio: 1, level: 1 },
      { ratio: 2, level: 0.55 },
      { ratio: 3, level: 0.3 },
      { ratio: 4, level: 0.15 },
    ],
    swell: 1,
  },
  chapel: {
    root: 110,
    partials: [
      { ratio: 1, level: 1 },
      { ratio: 2, level: 0.25 },
    ],
    swell: 2,
  },
  garden: {
    root: 261.5,
    partials: [
      { ratio: 1, level: 1 },
      { ratio: 1.25, level: 0.4 },
      { ratio: 2, level: 0.35 },
      { ratio: 3, level: 0.12 },
    ],
    swell: 2,
  },
} as const satisfies Record<string, PadSpec>;

export type PadId = keyof typeof PAD_SPECS;

/** Small seeded generator (mulberry32): the same seed gives the same noise. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A frequency moved to the nearest one that completes whole cycles in `seconds`. */
function snapToWholeCycles(freq: number, seconds: number): number {
  return Math.max(1, Math.round(freq * seconds)) / seconds;
}

/** A looping pad. Whole cycles of every partial and of the swell, so the seam has no click. */
export function generatePad(id: PadId, sampleRate = SAMPLE_RATE): Float32Array {
  const spec: PadSpec = PAD_SPECS[id];
  const length = Math.round(sampleRate * LOOP_SECONDS);
  const out = new Float32Array(length);
  const total = spec.partials.reduce((sum, p) => sum + p.level, 0);
  const freqs = spec.partials.map((p) => snapToWholeCycles(spec.root * p.ratio, LOOP_SECONDS));
  const twoPi = Math.PI * 2;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sum = 0;
    for (let p = 0; p < freqs.length; p++) {
      sum += (spec.partials[p]?.level ?? 0) * Math.sin(twoPi * (freqs[p] ?? 0) * t);
    }
    // 0.75..1 slow breathing, whole cycles per loop.
    const swell = 0.875 + 0.125 * Math.sin((twoPi * spec.swell * i) / length);
    out[i] = (sum / total) * swell * 0.9;
  }
  return out;
}

export type Surface = "stone" | "grass";

const FOOTSTEP_SECONDS = 0.14;

/** A short filtered noise burst. Grass is softer and darker than stone. `variant` is 0 or 1. */
export function generateFootstep(
  surface: Surface,
  variant: 0 | 1,
  sampleRate = SAMPLE_RATE,
): Float32Array {
  const length = Math.round(sampleRate * FOOTSTEP_SECONDS);
  const out = new Float32Array(length);
  const random = seededRandom((surface === "stone" ? 101 : 202) + variant * 17);
  // One-pole low-pass: a lower coefficient is darker.
  const smoothing =
    surface === "stone" ? (variant === 0 ? 0.35 : 0.28) : variant === 0 ? 0.12 : 0.09;
  const decay = surface === "stone" ? 38 : 26;
  const level = surface === "stone" ? 1 : 0.7;
  let state = 0;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    state += smoothing * (random() * 2 - 1 - state);
    // Fast attack so there is no click at the first sample.
    const attack = Math.min(1, i / 40);
    out[i] = state * Math.exp(-decay * t) * attack * level * 3;
    out[i] = Math.max(-1, Math.min(1, out[i] ?? 0));
  }
  return out;
}

/** A looping bed of sparse, tiny pops: a candle's crackle. */
export function generateCrackle(sampleRate = SAMPLE_RATE): Float32Array {
  const length = Math.round(sampleRate * LOOP_SECONDS);
  const out = new Float32Array(length);
  const random = seededRandom(303);
  const pops = 26;
  for (let n = 0; n < pops; n++) {
    const start = Math.floor(random() * length);
    const size = Math.floor(sampleRate * (0.002 + random() * 0.006));
    const strength = 0.25 + random() * 0.55;
    for (let i = 0; i < size && start + i < length; i++) {
      const env = Math.exp((-5 * i) / size);
      out[start + i] = (out[start + i] ?? 0) + (random() * 2 - 1) * env * strength;
    }
  }
  for (let i = 0; i < length; i++) out[i] = Math.max(-1, Math.min(1, out[i] ?? 0));
  return out;
}

/** A 16-bit mono PCM WAV file. */
export function encodeWav(samples: Float32Array, sampleRate = SAMPLE_RATE): Uint8Array {
  const dataBytes = samples.length * 2;
  const bytes = new Uint8Array(44 + dataBytes);
  const view = new DataView(bytes.buffer);
  const writeText = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeText(8, "WAVE");
  writeText(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeText(36, "data");
  view.setUint32(40, dataBytes, true);
  for (let i = 0; i < samples.length; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
  }
  return bytes;
}
