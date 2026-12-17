import { describe, expect, it } from "vitest";
import { EMOTES } from "@church/shared";
import { emoteForNumberKey, nextFocusIndex, wedgePositions } from "./emoteWheelLayout";

describe("wedgePositions", () => {
  it("places the four wedges clockwise from the top", () => {
    const wedges = wedgePositions(80);
    expect(wedges.map((wedge) => wedge.emote)).toEqual([...EMOTES]);
    expect(wedges.map((wedge) => wedge.angleDegrees)).toEqual([0, 90, 180, 270]);
    expect(wedges[0]).toMatchObject({ x: 0, y: -80 }); // wave: top
    expect(wedges[1]).toMatchObject({ x: 80, y: 0 }); // bow: right
    expect(wedges[2]).toMatchObject({ x: 0, y: 80 }); // pray: bottom
    expect(wedges[3]).toMatchObject({ x: -80, y: 0 }); // kneel: left
  });

  it("keeps every wedge the same distance from the center", () => {
    for (const wedge of wedgePositions(93)) expect(Math.hypot(wedge.x, wedge.y)).toBeCloseTo(93, 2);
  });
});

describe("nextFocusIndex", () => {
  it("moves clockwise with Right and Down, and wraps", () => {
    expect(nextFocusIndex(0, "ArrowRight")).toBe(1);
    expect(nextFocusIndex(2, "ArrowDown")).toBe(3);
    expect(nextFocusIndex(3, "ArrowRight")).toBe(0);
  });

  it("moves back with Left and Up, and wraps", () => {
    expect(nextFocusIndex(2, "ArrowLeft")).toBe(1);
    expect(nextFocusIndex(1, "ArrowUp")).toBe(0);
    expect(nextFocusIndex(0, "ArrowLeft")).toBe(3);
  });

  it("jumps to the ends with Home and End", () => {
    expect(nextFocusIndex(2, "Home")).toBe(0);
    expect(nextFocusIndex(1, "End")).toBe(3);
  });

  it("lands on a sensible wedge when none has focus", () => {
    expect(nextFocusIndex(-1, "ArrowRight")).toBe(0);
    expect(nextFocusIndex(-1, "ArrowLeft")).toBe(3);
  });

  it("visits every wedge going round once", () => {
    let index = 0;
    const seen = new Set<number>();
    for (let step = 0; step < EMOTES.length; step += 1) {
      seen.add(index);
      index = nextFocusIndex(index, "ArrowRight");
    }
    expect(seen.size).toBe(EMOTES.length);
    expect(index).toBe(0);
  });
});

describe("emoteForNumberKey", () => {
  it("maps 1 to 4 to the emotes in order", () => {
    expect(["1", "2", "3", "4"].map(emoteForNumberKey)).toEqual([...EMOTES]);
  });

  it("ignores everything else", () => {
    for (const key of ["0", "5", "9", "a", "Enter", "", "10"]) {
      expect(emoteForNumberKey(key)).toBeUndefined();
    }
  });
});
