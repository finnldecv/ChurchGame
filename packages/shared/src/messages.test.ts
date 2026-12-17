import { describe, expect, it } from "vitest";
import { MESSAGE, moveMessageSchema } from "./messages";

const valid = { x: 1, y: 0, z: -2.5, rotY: 3.14, anim: "walk" };

describe("moveMessageSchema", () => {
  it("names the move message", () => {
    expect(MESSAGE.move).toBe("move");
  });

  it("accepts a valid payload", () => {
    expect(moveMessageSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["missing field", { x: 1, y: 0, z: 0, anim: "idle" }],
    ["NaN", { ...valid, x: Number.NaN }],
    ["Infinity", { ...valid, z: Number.POSITIVE_INFINITY }],
    ["string coordinate", { ...valid, y: "0" }],
    ["unknown anim", { ...valid, anim: "fly" }],
    ["not an object", "move"],
  ])("rejects %s", (_label, payload) => {
    expect(moveMessageSchema.safeParse(payload).success).toBe(false);
  });
});
