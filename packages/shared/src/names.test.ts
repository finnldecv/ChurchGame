import { describe, expect, it } from "vitest";
import { displayNameSchema, normalizeDisplayName } from "./names";

describe("displayNameSchema", () => {
  it.each(["Anna", "Nguyễn Văn An", "Mary-Jane", "O'Neil", "J.R_7"])("accepts %s", (name) => {
    expect(displayNameSchema.safeParse(name).success).toBe(true);
  });

  it("accepts a decomposed Vietnamese name", () => {
    expect(displayNameSchema.safeParse("Nguyễn An").success).toBe(true);
  });

  it.each([
    ["too short", "A"],
    ["too long", "A".repeat(21)],
    ["only spaces", "     "],
    ["html", "<b>x</b>"],
    ["emoji only", "🙂🙂"],
    ["control characters", "Anna\u0000\u0007"],
  ])("rejects %s", (_label, name) => {
    expect(displayNameSchema.safeParse(name).success).toBe(false);
  });

  it("turns line breaks into single spaces", () => {
    expect(displayNameSchema.parse("Anna\n\nBob")).toBe("Anna Bob");
  });

  it("returns the normalized name", () => {
    expect(displayNameSchema.parse("  Anna   Maria ")).toBe("Anna Maria");
  });
});

describe("normalizeDisplayName", () => {
  it("trims and collapses repeated spaces", () => {
    expect(normalizeDisplayName("  a   b  ")).toBe("a b");
  });
});
