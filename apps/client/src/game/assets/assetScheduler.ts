// Streaming order (Spec 30): the courtyard is part of the first load; the other assets start
// after the first frame and the join, one at a time, nearest to the spawn first.

/** The avatar model (every player sees it), areas by distance from the spawn (the courtyard), then props, then decor. */
export const STREAM_ORDER: readonly string[] = [
  "avatar-base",
  "area-nave",
  "area-garden",
  "area-chapel",
  "prop-welcome-board",
  "prop-prayer-wall",
  "prop-bench",
  "prop-pew",
  "prop-candle-stand",
  "decor-fountain",
  "decor-tree",
  "decor-lantern",
  "decor-planter",
  "decor-flower-bed",
  "decor-altar",
];

/** The names to stream: the listed ones first in `STREAM_ORDER`, then any other, sorted. */
export function streamQueue(names: readonly string[]): string[] {
  const wanted = new Set(names);
  const known = STREAM_ORDER.filter((name) => wanted.has(name));
  const rest = names.filter((name) => !STREAM_ORDER.includes(name)).sort();
  return [...known, ...rest];
}

export interface AssetScheduler {
  /** Runs the queue to the end (or to `cancel`). Resolves when every asset has settled. */
  start: () => Promise<void>;
  cancel: () => void;
}

/**
 * Starts `load(name)` for each name in turn and waits for it to settle (loaded or failed, a
 * failure never stops the queue) before the next one: one download at a time.
 */
export function createAssetScheduler(options: {
  queue: readonly string[];
  load: (name: string) => Promise<unknown>;
  onSettled?: (name: string, ok: boolean) => void;
}): AssetScheduler {
  let cancelled = false;
  let running: Promise<void> | null = null;
  return {
    start() {
      running ??= (async () => {
        for (const name of options.queue) {
          if (cancelled) return;
          let ok = true;
          try {
            await options.load(name);
          } catch {
            ok = false;
          }
          options.onSettled?.(name, ok);
        }
      })();
      return running;
    },
    cancel() {
      cancelled = true;
    },
  };
}
