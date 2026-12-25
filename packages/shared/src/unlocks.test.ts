import { describe, expect, it } from "vitest";
import { isItemUnlocked, itemsForBadges, requirementFor, UNLOCKS, type Unlock } from "./unlocks";

const TEST: readonly Unlock[] = [
  { itemId: "outfit-3", kind: "outfitStyle", badgeId: "streak-7" },
  { itemId: "classic", kind: "candleStyle", badgeId: "candles-10" },
];

describe("unlocks", () => {
  it("ships with no rewards, so everything is free", () => {
    expect(UNLOCKS).toEqual([]);
    expect(isItemUnlocked("outfitStyle", "outfit-3", [])).toBe(true);
    expect(isItemUnlocked("candleStyle", "classic", [])).toBe(true);
  });

  it("locks a listed item until it is in the unlocked items", () => {
    expect(isItemUnlocked("outfitStyle", "outfit-3", [], TEST)).toBe(false);
    expect(isItemUnlocked("outfitStyle", "outfit-3", ["outfit-3"], TEST)).toBe(true);
    expect(isItemUnlocked("outfitStyle", "outfit-1", [], TEST)).toBe(true);
  });

  it("matches the kind as well as the id", () => {
    expect(requirementFor("candleStyle", "outfit-3", TEST)).toBeUndefined();
    expect(requirementFor("outfitStyle", "outfit-3", TEST)?.badgeId).toBe("streak-7");
  });

  it("gives the items of the badges held, ignoring unknown badges", () => {
    expect(itemsForBadges([], TEST)).toEqual([]);
    expect(itemsForBadges(["candles-10", "gone"], TEST)).toEqual(["classic"]);
    expect(itemsForBadges(["streak-7", "candles-10"], TEST)).toEqual(["outfit-3", "classic"]);
  });
});
