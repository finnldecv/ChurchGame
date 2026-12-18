import { useEffect } from "react";
import { usePrayerWallStore } from "../../stores/prayerWallStore";
import { registerInteractionAction } from "./interactionActions";

/** Registers the prayer wall action: using the wall opens the modal (fetched when it opens). */
export function registerPrayerWallAction(): () => void {
  return registerInteractionAction("prayerWall", {
    run: () => usePrayerWallStore.getState().openWall(),
  });
}

/** Mounted once in `App`. */
export function usePrayerWallAction(): void {
  useEffect(() => registerPrayerWallAction(), []);
}
