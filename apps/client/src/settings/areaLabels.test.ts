import { WORLD_AREAS, type AreaId } from "@church/shared";
import { describe, expect, it } from "vitest";
import { AREA_LABELS, areaLabel } from "./areaLabels";

describe("areaLabels", () => {
  it("has a non-empty label for every area", () => {
    for (const id of Object.keys(WORLD_AREAS) as AreaId[]) {
      expect(AREA_LABELS[id].trim()).not.toBe("");
    }
  });

  it("returns the label, or an empty string outside every area", () => {
    expect(areaLabel("nave")).toBe("Nave");
    expect(areaLabel(null)).toBe("");
  });
});
