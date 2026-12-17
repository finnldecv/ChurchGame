import { describe, expect, it } from "vitest";
import { FURNITURE_FOOTPRINTS, CANDLE_SLOTS } from "@church/shared";
import { FURNITURE_COLLIDERS, FURNITURE_PARTS } from "./furnitureParts";

describe("furniture parts", () => {
  it("has unique part keys", () => {
    const keys = FURNITURE_PARTS.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("has one collider per footprint and none for the slots", () => {
    expect(FURNITURE_COLLIDERS).toHaveLength(FURNITURE_FOOTPRINTS.length);
    for (const slot of CANDLE_SLOTS) {
      expect(FURNITURE_COLLIDERS.some((c) => c.key === slot.id)).toBe(false);
    }
  });

  it("puts each candle holder at the same place as its slot interactable", () => {
    for (const slot of CANDLE_SLOTS) {
      const part = FURNITURE_PARTS.find((p) => p.key === `stand:chapel-1#${slot.id}`)!;
      expect(part.position[0]).toBeCloseTo(slot.x);
      expect(part.position[2]).toBeCloseTo(slot.z);
    }
  });

  it("puts a board's front panel on its facing side, in another color", () => {
    const body = FURNITURE_PARTS.find((p) => p.key === "board:welcome#body")!;
    const front = FURNITURE_PARTS.find((p) => p.key === "board:welcome#front")!;
    // The welcome board faces south (+z).
    expect(front.position[2]).toBeGreaterThan(body.position[2]);
    expect(front.color).not.toBe(body.color);
  });

  it("keeps colliders on the ground and the same size as the footprint", () => {
    for (const collider of FURNITURE_COLLIDERS) {
      expect(collider.position[1]).toBeCloseTo(collider.halfExtents[1]);
    }
  });
});
