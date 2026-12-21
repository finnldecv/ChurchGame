import { areaAt } from "@church/shared";
import { useEffect } from "react";
import { useAreaStore } from "../../stores/areaStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { localPosition } from "./localPosition";

/** The same slow beat as the audio director's area check. */
export const AREA_TRACKER_INTERVAL_MS = 500;

/**
 * Looks up the local player's area on a timer and hands it to `areaStore` (which writes only on a
 * change). Not `useFrame`: a name that changes a few times a minute needs no per-frame work.
 * Returns a function that stops the timer and clears the area.
 */
export function startAreaTracker(): () => void {
  const update = () => useAreaStore.getState().setArea(areaAt(localPosition.x, localPosition.z));
  update();
  const timer = setInterval(update, AREA_TRACKER_INTERVAL_MS);
  return () => {
    clearInterval(timer);
    useAreaStore.getState().setArea(null);
  };
}

/** Mounted once in `App`. Runs while connected (a brief reconnect keeps the last area). */
export function useAreaTracker(): void {
  const joined = useConnectionStore(
    (state) => state.status === "connected" || state.status === "reconnecting",
  );
  useEffect(() => (joined ? startAreaTracker() : undefined), [joined]);
}
