import { describe, expect, it } from "vitest";
import { CANDLE_FAILURES } from "@church/shared";
import {
  CANDLE_FAILURE_MESSAGES,
  CANDLE_PRIVATE_NOTE,
  candleSlotLabel,
  isCandleFailure,
} from "./candleText";

describe("candle text", () => {
  it("has one non-empty line for every failure reason and no extra", () => {
    expect(Object.keys(CANDLE_FAILURE_MESSAGES).sort()).toEqual([...CANDLE_FAILURES].sort());
    for (const reason of CANDLE_FAILURES) {
      expect(CANDLE_FAILURE_MESSAGES[reason].length).toBeGreaterThan(10);
    }
  });

  it("keeps the fixed private note", () => {
    expect(CANDLE_PRIVATE_NOTE).toBe("Private: other players can't see it.");
  });

  it("labels a slot by its number", () => {
    expect(candleSlotLabel(3)).toBe("Candle 3");
    expect(candleSlotLabel(0)).toBe("Candle");
  });

  it("knows its reasons", () => {
    expect(isCandleFailure("slot_taken")).toBe(true);
    expect(isCandleFailure("nope")).toBe(false);
  });
});
