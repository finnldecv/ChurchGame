import { useEffect } from "react";
import { useConnectionStore } from "../../stores/connectionStore";
import { isInitialAssetPending, useAssetStore } from "../../stores/assetStore";
import { useSceneStore } from "../../stores/sceneStore";
import { createAssetScheduler, streamQueue } from "./assetScheduler";
import { warnOnce } from "./assetManifest";

/** A stuck download must not hold the queue forever. */
export const STREAM_ITEM_TIMEOUT_MS = 30000;

/** Resolves when `name` is settled (a model or a fallback), or after `timeoutMs`. */
export function waitForSettled(name: string, timeoutMs = STREAM_ITEM_TIMEOUT_MS): Promise<void> {
  return new Promise((resolve) => {
    if (useAssetStore.getState().settled[name] !== undefined) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      unsubscribe();
      warnOnce(`stream-timeout:${name}`, `${name} is slow, going on with the next asset`);
      resolve();
    }, timeoutMs);
    const unsubscribe = useAssetStore.subscribe((state) => {
      if (state.settled[name] === undefined) return;
      unsubscribe();
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Lets the streamed assets start, one at a time, once the first frame is drawn, the join is done
 * and the courtyard (the `initial` group) has settled. Mount it once, inside the canvas.
 */
export function useAssetStreaming(): void {
  const ready = useSceneStore((state) => state.ready);
  const connected = useConnectionStore((state) => state.status === "connected");
  const manifest = useAssetStore((state) => state.manifest);
  const initialPending = useAssetStore((state) =>
    isInitialAssetPending(state.manifest, state.settled),
  );

  useEffect(() => {
    if (!ready || !connected || !manifest || initialPending) return;
    const names = Object.entries(manifest.assets)
      .filter(
        ([name, entry]) =>
          entry.group === "stream" && useAssetStore.getState().settled[name] === undefined,
      )
      .map(([name]) => name);
    const scheduler = createAssetScheduler({
      queue: streamQueue(names),
      load: (name) => {
        useAssetStore.getState().release(name);
        return waitForSettled(name);
      },
    });
    void scheduler.start();
    return () => scheduler.cancel();
  }, [ready, connected, manifest, initialPending]);
}
