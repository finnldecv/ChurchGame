import { describe, expect, it } from "vitest";
import { CANDLE_SLOT_IDS } from "@church/shared";
import {
  CANDLE_MAX,
  candleLightIntensity,
  candleLightPosition,
  candlePosition,
} from "./candleLayout";

describe("candle layout", () => {
  it("has a position for every slot and none for an unknown id", () => {
    for (const id of CANDLE_SLOT_IDS) expect(candlePosition(id)).toBeDefined();
    expect(candlePosition("slot:nowhere")).toBeUndefined();
  });

  it("gives each candle its own flicker phase", () => {
    const phases = new Set(CANDLE_SLOT_IDS.map((id) => candlePosition(id)!.phase));
    expect(phases.size).toBe(CANDLE_SLOT_IDS.length);
  });

  it("scales the single light with the candle count and caps it", () => {
    expect(candleLightIntensity(0)).toBe(0);
    expect(candleLightIntensity(6)).toBeGreaterThan(candleLightIntensity(1));
    expect(candleLightIntensity(100)).toBe(candleLightIntensity(CANDLE_MAX));
  });

  it("puts the light over the stand", () => {
    const light = candleLightPosition();
    const first = candlePosition(CANDLE_SLOT_IDS[0]!)!;
    expect(Math.hypot(light.x - first.x, light.z - first.z)).toBeLessThan(2);
    expect(light.y).toBeGreaterThan(1);
  });
});
