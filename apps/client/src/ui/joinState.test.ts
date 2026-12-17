import { describe, expect, it } from "vitest";
import { canSubmit, checkName, isJoinModalVisible } from "./joinState";

describe("isJoinModalVisible", () => {
  it("is hidden while the scene loads", () => {
    expect(isJoinModalVisible({ sceneReady: false, status: "idle" })).toBe(false);
  });
  it("shows when ready and not connected", () => {
    expect(isJoinModalVisible({ sceneReady: true, status: "idle" })).toBe(true);
    expect(isJoinModalVisible({ sceneReady: true, status: "connecting" })).toBe(true);
  });
  it("hides once connected", () => {
    expect(isJoinModalVisible({ sceneReady: true, status: "connected" })).toBe(false);
  });
  it("stays hidden while reconnecting, so the player keeps their place", () => {
    expect(isJoinModalVisible({ sceneReady: true, status: "reconnecting" })).toBe(false);
  });
  it("shows again after an error", () => {
    expect(isJoinModalVisible({ sceneReady: true, status: "error" })).toBe(true);
  });
});

describe("checkName / canSubmit", () => {
  it("accepts a valid name and returns it normalized", () => {
    expect(checkName("  Mai   Anh ")).toEqual({ ok: true, name: "Mai Anh" });
  });
  it("rejects empty, short, long and markup names with a message", () => {
    for (const raw of ["", "a", "x".repeat(21), "<b>x</b>", "<img src=x onerror=alert(1)>"]) {
      const result = checkName(raw);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message.length).toBeGreaterThan(0);
    }
  });
  it("blocks submit for invalid names and while connecting", () => {
    expect(canSubmit("Mai", "idle")).toBe(true);
    expect(canSubmit("Mai", "error")).toBe(true);
    expect(canSubmit("Mai", "connecting")).toBe(false);
    expect(canSubmit("a", "idle")).toBe(false);
  });
});
