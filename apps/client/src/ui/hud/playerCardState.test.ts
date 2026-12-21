import { describe, expect, it } from "vitest";
import { hallLabel, isPlayerCardVisible } from "./playerCardState";

describe("isPlayerCardVisible", () => {
  it("is hidden before the join and while the creator is open", () => {
    expect(isPlayerCardVisible("idle", "Ana")).toBe(false);
    expect(isPlayerCardVisible("connecting", "Ana")).toBe(false);
    expect(isPlayerCardVisible("error", "Ana")).toBe(false);
  });

  it("is shown when connected or reconnecting with a name", () => {
    expect(isPlayerCardVisible("connected", "Ana")).toBe(true);
    expect(isPlayerCardVisible("reconnecting", "Ana")).toBe(true);
  });

  it("is hidden without a name", () => {
    expect(isPlayerCardVisible("connected", "")).toBe(false);
  });
});

describe("hallLabel", () => {
  it("formats the hall or is empty", () => {
    expect(hallLabel(3)).toBe("Hall 3");
    expect(hallLabel(undefined)).toBe("");
  });
});
