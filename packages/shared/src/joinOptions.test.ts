import { describe, expect, it } from "vitest";
import { GUEST_TOKEN_MAX_LENGTH } from "./constants";
import { joinOptionsSchema } from "./joinOptions";

describe("joinOptionsSchema", () => {
  it("accepts a token and a valid name, normalizing the name", () => {
    const result = joinOptionsSchema.parse({ token: "abc.def", name: "  Guest  " });
    expect(result).toEqual({ token: "abc.def", name: "Guest" });
  });

  it("rejects a missing, empty or oversized token", () => {
    expect(joinOptionsSchema.safeParse({ name: "Guest" }).success).toBe(false);
    expect(joinOptionsSchema.safeParse({ token: "", name: "Guest" }).success).toBe(false);
    const long = "a".repeat(GUEST_TOKEN_MAX_LENGTH + 1);
    expect(joinOptionsSchema.safeParse({ token: long, name: "Guest" }).success).toBe(false);
  });

  it("rejects a bad name and non-object options", () => {
    expect(joinOptionsSchema.safeParse({ token: "t", name: "x" }).success).toBe(false);
    expect(joinOptionsSchema.safeParse(undefined).success).toBe(false);
    expect(joinOptionsSchema.safeParse({ token: 5, name: "Guest" }).success).toBe(false);
  });
});
