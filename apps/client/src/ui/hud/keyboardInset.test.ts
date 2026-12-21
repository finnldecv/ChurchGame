import { describe, expect, it } from "vitest";
import { keyboardInset } from "./keyboardInset";

describe("keyboardInset", () => {
  it("is the covered height when the keyboard is open (iOS: window keeps its height)", () => {
    expect(keyboardInset(800, 500, 0)).toBe(300);
  });
  it("is zero when the layout already resized (Chrome Android)", () => {
    expect(keyboardInset(500, 500, 0)).toBe(0);
  });
  it("ignores a small toolbar change", () => {
    expect(keyboardInset(800, 740, 0)).toBe(0);
  });
  it("subtracts the visual viewport offset", () => {
    expect(keyboardInset(800, 500, 100)).toBe(200);
  });
});
