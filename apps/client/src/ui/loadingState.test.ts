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
});
