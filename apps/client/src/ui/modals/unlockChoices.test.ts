import { describe, expect, it } from "vitest";
import type { Unlock } from "@church/shared";
import { itemLabel, unlockChoices } from "./unlockChoices";

const options = [
  { id: "classic", label: "Classic" },
  { id: "tall", label: "Tall" },
];
const TEST: readonly Unlock[] = [{ itemId: "tall", kind: "candleStyle", badgeId: "candles-10" }];

describe("unlockChoices", () => {
  it("marks nothing with the shipped list", () => {
    expect(unlockChoices("candleStyle", options, [])).toEqual(options);
  });

  it("says how to earn a locked choice, until it is unlocked", () => {
    expect(unlockChoices("candleStyle", options, [], TEST)[1]).toEqual({
      id: "tall",
      label: "Tall",
      lockedNote: "Earn: Lit 10 candles",
    });
    expect(unlockChoices("candleStyle", options, ["tall"], TEST)).toEqual(options);
  });
});

describe("itemLabel", () => {
  it("names a known item and knows no other", () => {
    expect(itemLabel("outfit-2")).toBe("Nun");
    expect(itemLabel("classic")).toBe("Classic");
    expect(itemLabel("from-a-later-version")).toBeUndefined();
  });
});
