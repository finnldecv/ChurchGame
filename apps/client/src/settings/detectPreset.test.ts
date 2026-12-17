import { describe, expect, it } from "vitest";
import { detectPreset } from "./detectPreset";

describe("detectPreset", () => {
  it("picks Super light for a touch device with few cores", () => {
    expect(detectPreset({ cores: 4, memoryGb: undefined, isTouch: true })).toBe("super-light");
  });

  it("picks Super light for low memory", () => {
    expect(detectPreset({ cores: 8, memoryGb: 2, isTouch: false })).toBe("super-light");
  });

  it("picks Balanced for a desktop", () => {
    expect(detectPreset({ cores: 8, memoryGb: 8, isTouch: false })).toBe("balanced");
  });

  it("picks Balanced for a capable touch device", () => {
    expect(detectPreset({ cores: 8, memoryGb: 8, isTouch: true })).toBe("balanced");
  });

  it("treats a desktop with few cores as mid-range", () => {
    expect(detectPreset({ cores: 2, memoryGb: undefined, isTouch: false })).toBe("balanced");
  });

  it("assumes mid-range when signals are unknown", () => {
    expect(detectPreset({ cores: undefined, memoryGb: undefined, isTouch: false })).toBe(
      "balanced",
    );
    expect(detectPreset({ cores: undefined, memoryGb: undefined, isTouch: true })).toBe("balanced");
  });

  it("never picks Beautiful", () => {
    expect(detectPreset({ cores: 32, memoryGb: 8, isTouch: false })).not.toBe("beautiful");
  });
});
