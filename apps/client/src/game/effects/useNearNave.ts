import { useAreaStore } from "../../stores/areaStore";

/** The areas whose effects are drawn: the nave and the areas next to it. */
const NEAR_NAVE = new Set(["nave", "courtyard", "chapel"]);

/** True while the player is in the nave or beside it, so far-away effects are not drawn. */
export function useNearNave(): boolean {
  return useAreaStore((state) => state.area !== null && NEAR_NAVE.has(state.area));
}
