import { describe, expect, it } from "vitest";
import { isLoadingVisible } from "./loadingState";

describe("isLoadingVisible", () => {
  it("is visible until the first frame is ready", () => {
    expect(isLoadingVisible(false, false, 100)).toBe(true);
  });

  it("stays visible while assets are actively loading", () => {
    expect(isLoadingVisible(true, true, 40)).toBe(true);
  });

  it("hides when ready and nothing is loading", () => {
    expect(isLoadingVisible(true, false, 0)).toBe(false);
    expect(isLoadingVisible(true, false, 100)).toBe(false);
  });

  it("hides when ready and active loading has finished", () => {
    expect(isLoadingVisible(true, true, 100)).toBe(false);
  });

  it("stays visible while the courtyard model is still loading", () => {
    expect(isLoadingVisible(true, false, 0, true)).toBe(true);
    expect(isLoadingVisible(true, true, 100, true)).toBe(true);
  });

  it("hides once the courtyard has settled, even if a streamed area is downloading", () => {
    expect(isLoadingVisible(true, false, 0, false)).toBe(false);
  });
});
