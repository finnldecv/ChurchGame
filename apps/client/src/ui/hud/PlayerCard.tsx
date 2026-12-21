import { outfitColorFor } from "@church/shared";
import { areaLabel } from "../../settings/areaLabels";
import { useAreaStore } from "../../stores/areaStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { usePlayerStore } from "../../stores/playerStore";
import { hallLabel, isPlayerCardVisible } from "./playerCardState";

/**
 * The top-left player card: an outfit-colored badge, our display name, "Hall N" and the current
 * area. Under the connection pill, which stays a separate `role="status"` element. A plain group,
 * not a live region: the area name changes as you walk and would chatter. Names are text nodes.
 */
export function PlayerCard() {
  const status = useConnectionStore((state) => state.status);
  const hall = useConnectionStore((state) => state.hall);
  const displayName = usePlayerStore((state) => state.displayName);
  const outfitColor = usePlayerStore((state) => state.avatar.outfitColor);
  const area = useAreaStore((state) => state.area);

  if (!isPlayerCardVisible(status, displayName)) return null;
  const areaName = areaLabel(area);
  const hallName = hallLabel(hall);

  return (
    // Leaves room for the two 44 px top-right buttons at 375 px.
    <div className="pointer-events-none absolute top-[calc(3.5rem+var(--safe-top))] left-[calc(0.75rem+var(--safe-left))] z-(--z-hud) max-w-[calc(100%-9.5rem-var(--safe-left)-var(--safe-right))]">
      <div
        role="group"
        aria-label="Your character"
        className="bg-bg-hud text-text-inverse flex items-center gap-3 rounded-2xl px-3 py-2 backdrop-blur-sm"
      >
        <span
          aria-hidden="true"
          // The palette color comes from `shared` (a runtime value, like the swatches), not a token.
          style={{ backgroundColor: outfitColorFor(outfitColor).hex }}
          className="border-text-inverse h-9 w-9 shrink-0 rounded-full border-2"
        />
        <div className="min-w-0">
          <p className="truncate text-base leading-tight font-semibold">{displayName}</p>
          <p className="truncate text-sm leading-tight">
            {[hallName, areaName].filter((part) => part !== "").join(" · ")}
          </p>
        </div>
      </div>
    </div>
  );
}
