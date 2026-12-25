import { describe, expect, it } from "vitest";
import { BADGES, badgeById, earnedBadgeIds } from "./badges";

describe("badges", () => {
  it("has exactly the plan's two", () => {
    expect(BADGES.map((badge) => [badge.id, badge.label])).toEqual([
      ["streak-7", "7 days in a row"],
      ["candles-10", "Lit 10 candles"],
    ]);
  });

  it("earns the streak badge at 7 days, not 6", () => {
    expect(earnedBadgeIds({ streak: 6, candles: 0 })).toEqual([]);
    expect(earnedBadgeIds({ streak: 7, candles: 0 })).toEqual(["streak-7"]);
  });

  it("earns the candle badge at 10 candles, not 9", () => {
    expect(earnedBadgeIds({ streak: 0, candles: 9 })).toEqual([]);
    expect(earnedBadgeIds({ streak: 0, candles: 10 })).toEqual(["candles-10"]);
  });

  it("looks a badge up by id", () => {
    expect(badgeById("streak-7")?.label).toBe("7 days in a row");
    expect(badgeById("gone")).toBeUndefined();
  });
});
