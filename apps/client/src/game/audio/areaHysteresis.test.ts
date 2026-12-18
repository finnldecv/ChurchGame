import { describe, expect, it } from "vitest";
import { musicArea } from "./areaHysteresis";

describe("musicArea", () => {
  it("takes the first area at once", () => {
    expect(musicArea(null, 0, 0)).toBe("courtyard");
  });
  it("keeps the current music outside every area", () => {
    expect(musicArea("courtyard", 0, 60)).toBe("courtyard");
  });
  it("does not switch right at a doorway, and does 1 m inside", () => {
    // courtyard/nave border is z = -15
    expect(musicArea("courtyard", 0, -15.2)).toBe("courtyard");
    expect(musicArea("courtyard", 0, -15.9)).toBe("courtyard");
    expect(musicArea("courtyard", 0, -16.1)).toBe("nave");
  });
  it("does not flicker back at the border", () => {
    expect(musicArea("nave", 0, -14.5)).toBe("nave");
    expect(musicArea("nave", 0, -13.9)).toBe("courtyard");
  });
});
