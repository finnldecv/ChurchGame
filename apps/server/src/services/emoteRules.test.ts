import { describe, expect, it } from "vitest";
import { EMOTE_CANCEL_DISTANCE } from "@church/shared";
import { nextEmote, shouldCancelOnMove } from "./emoteRules";

describe("nextEmote", () => {
  it("starts a timed emote", () => {
    expect(nextEmote("", "wave")).toEqual({ emote: "wave", changed: true });
  });

  it("starts a held emote", () => {
    expect(nextEmote("", "pray")).toEqual({ emote: "pray", changed: true });
  });

  it("toggles a held emote off when sent again", () => {
    expect(nextEmote("pray", "pray")).toEqual({ emote: "", changed: true });
    expect(nextEmote("kneel", "kneel")).toEqual({ emote: "", changed: true });
  });

  it("leaves a running timed emote alone when it is sent again", () => {
    expect(nextEmote("wave", "wave")).toEqual({ emote: "wave", changed: false });
  });

  it("replaces a running emote with a different one", () => {
    expect(nextEmote("kneel", "wave")).toEqual({ emote: "wave", changed: true });
    expect(nextEmote("wave", "pray")).toEqual({ emote: "pray", changed: true });
  });

  it("treats an unknown stored value as no emote", () => {
    expect(nextEmote("sit", "pray")).toEqual({ emote: "pray", changed: true });
  });
});

describe("shouldCancelOnMove", () => {
  const origin = { x: 1, y: 0.2, z: 2 };

  it("cancels at or beyond the distance", () => {
    expect(shouldCancelOnMove(origin, { x: 1 + EMOTE_CANCEL_DISTANCE, y: 0.2, z: 2 }, "idle")).toBe(
      true,
    );
    expect(shouldCancelOnMove(origin, { x: 1, y: 0.2, z: 5 }, "idle")).toBe(true);
  });

  it("does not cancel below the distance", () => {
    expect(shouldCancelOnMove(origin, { x: 1.1, y: 0.2, z: 2.1 }, "idle")).toBe(false);
    expect(shouldCancelOnMove(origin, origin, "idle")).toBe(false);
  });

  it("cancels when the animation is not idle, however small the shift", () => {
    expect(shouldCancelOnMove(origin, origin, "walk")).toBe(true);
    expect(shouldCancelOnMove(origin, origin, "run")).toBe(true);
  });
});
