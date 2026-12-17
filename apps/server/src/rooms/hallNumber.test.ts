import { describe, expect, it } from "vitest";
import { lowestFreeHall } from "./hallNumber";

describe("lowestFreeHall", () => {
  it("is 1 for an empty list", () => {
    expect(lowestFreeHall([])).toBe(1);
  });

  it("fills a gap in the middle", () => {
    expect(lowestFreeHall([1, 2, 4])).toBe(3);
  });

  it("goes past a contiguous list", () => {
    expect(lowestFreeHall([1, 2, 3])).toBe(4);
  });

  it("takes 1 when only higher numbers are used", () => {
    expect(lowestFreeHall([2, 3])).toBe(1);
  });

  it("ignores duplicates", () => {
    expect(lowestFreeHall([1, 1, 2, 2])).toBe(3);
  });

  it("ignores the order of the input", () => {
    expect(lowestFreeHall([4, 2, 1, 3])).toBe(5);
    expect(lowestFreeHall([3, 1])).toBe(2);
  });
});
