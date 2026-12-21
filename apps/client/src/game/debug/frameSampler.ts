/** One row of the Unit 5.20 measurement table. */
export interface PerfReport {
  seconds: number;
  frames: number;
  fpsAverage: number;
  /** Frame rate of the slowest 1 percent of frames (the "1 % low"). */
  fps1PercentLow: number;
  /** Highest draw-call and triangle counts seen in one frame (shadow pass included). */
  callsMax: number;
  trianglesMax: number;
  geometries: number;
  textures: number;
  /** JS heap in MB (Chromium only, 0 elsewhere). */
  heapMb: number;
}

export interface FrameSampler {
  start: () => void;
  /** Called once per frame. Allocates nothing. */
  frame: (deltaSeconds: number, calls: number, triangles: number) => void;
  finish: (memory: { geometries: number; textures: number; heapMb: number }) => PerfReport;
}

const MAX_FRAMES = 36_000; // 10 minutes at 60 fps

/**
 * Collects frame times into one preallocated buffer, so sampling never allocates inside
 * `useFrame`. Only the final report builds an object.
 */
export function createFrameSampler(): FrameSampler {
  const deltas = new Float32Array(MAX_FRAMES);
  let count = 0;
  let total = 0;
  let callsMax = 0;
  let trianglesMax = 0;
  let running = false;

  return {
    start() {
      count = 0;
      total = 0;
      callsMax = 0;
      trianglesMax = 0;
      running = true;
    },
    frame(deltaSeconds, calls, triangles) {
      if (!running || count >= MAX_FRAMES || deltaSeconds <= 0) return;
      deltas[count] = deltaSeconds;
      count += 1;
      total += deltaSeconds;
      if (calls > callsMax) callsMax = calls;
      if (triangles > trianglesMax) trianglesMax = triangles;
    },
    finish(memory) {
      running = false;
      const sorted = deltas.slice(0, count).sort();
      // Slowest 1 percent: the mean frame time of the worst `ceil(count / 100)` frames.
      const worst = Math.max(1, Math.ceil(count / 100));
      let worstTotal = 0;
      for (let i = count - worst; i < count; i += 1) worstTotal += sorted[i] ?? 0;
      const round = (n: number) => Math.round(n * 10) / 10;
      return {
        seconds: round(total),
        frames: count,
        fpsAverage: total > 0 ? round(count / total) : 0,
        fps1PercentLow: worstTotal > 0 ? round(worst / worstTotal) : 0,
        callsMax,
        trianglesMax,
        ...memory,
      };
    },
  };
}
