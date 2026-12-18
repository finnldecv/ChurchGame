import { describe, expect, it } from "vitest";
import { areaMusicCue, footstepGait } from "./directorRules";

describe("footstepGait", () => {
  it("follows walking and running", () => {
    expect(footstepGait("walk", false, false)).toBe("walk");
    expect(footstepGait("run", false, false)).toBe("run");
    expect(footstepGait("idle", false, false)).toBe("idle");
  });
  it("is silent while seated or emoting", () => {
    expect(footstepGait("walk", true, false)).toBe("idle");
    expect(footstepGait("run", false, true)).toBe("idle");
  });
});

describe("areaMusicCue", () => {
  it("maps each area and null", () => {
    expect(areaMusicCue("chapel")).toBe("music:chapel");
    expect(areaMusicCue(null)).toBeNull();
  });
});
