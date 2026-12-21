import type { AreaId } from "@church/shared";

/**
 * What the player card shows for each area. Client display text only (Spec 34): the ids stay in
 * `@church/shared`. The wording is a content decision, still open; these are plain placeholders.
 */
export const AREA_LABELS: Record<AreaId, string> = {
  courtyard: "Courtyard",
  nave: "Nave",
  chapel: "Chapel",
  garden: "Garden",
};

/** The label for an area, or "" outside every area (no text is shown then). */
export function areaLabel(area: AreaId | null): string {
  return area === null ? "" : AREA_LABELS[area];
}
