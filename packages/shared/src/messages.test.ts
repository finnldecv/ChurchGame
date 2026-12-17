import { describe, expect, it } from "vitest";
import { MESSAGE, moveMessageSchema, positionCorrectionSchema } from "./messages";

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

describe("move teleport flag", () => {
  it("accepts teleport: true and rejects other values", () => {
    expect(moveMessageSchema.safeParse({ ...valid, teleport: true }).success).toBe(true);
    expect(moveMessageSchema.safeParse({ ...valid, teleport: false }).success).toBe(false);
    expect(moveMessageSchema.safeParse({ ...valid, teleport: "yes" }).success).toBe(false);
  });
});

describe("positionCorrectionSchema", () => {
  it("names the correction message", () => {
    expect(MESSAGE.positionCorrection).toBe("positionCorrection");
  });

  it("accepts a pose and rejects bad numbers", () => {
    expect(positionCorrectionSchema.safeParse({ x: 1, y: 0, z: 2, rotY: 0.5 }).success).toBe(true);
    expect(positionCorrectionSchema.safeParse({ x: 1, y: 0, z: 2 }).success).toBe(false);
    expect(positionCorrectionSchema.safeParse({ x: Number.NaN, y: 0, z: 2, rotY: 0 }).success).toBe(
      false,
    );
  });
});
