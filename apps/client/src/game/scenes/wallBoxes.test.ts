import { describe, expect, it } from "vitest";
import { wallBoxes } from "./wallBoxes";

const front = { along: "x", fixed: -15, from: -10, to: 10, doors: [0] } as const;

describe("wall boxes", () => {
  it("closes a tall wall above its door from 4 m", () => {
    const boxes = wallBoxes(front, 8);
    expect(boxes).toHaveLength(3);
    expect(boxes).toContainEqual(
      expect.objectContaining({ position: [0, 6, -15], size: [3, 4, 0.4] }),
    );
  });

  it("turns the box over a door with its wall", () => {
    const side = { along: "z", fixed: 10, from: -55, to: -15, doors: [-34] } as const;
    expect(wallBoxes(side, 8)).toContainEqual(
      expect.objectContaining({ position: [10, 6, -34], size: [0.4, 4, 3] }),
    );
  });

  it("leaves the doorway open in a wall of 4 m or less", () => {
    expect(wallBoxes(front, 4)).toHaveLength(2);
    expect(wallBoxes(front, 1.2)).toHaveLength(2);
  });

  it("gives every box its own key", () => {
    const keys = wallBoxes(front, 8).map((box) => box.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
