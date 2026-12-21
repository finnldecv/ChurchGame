import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR } from "@church/shared";
import { readHall, readOwnAvatar, readOwnPose, readOwnSpawn } from "./ownSpawn";

describe("readOwnSpawn", () => {
  it("is null until the state, map or entry exists", () => {
    expect(readOwnSpawn(undefined, "a")).toBeNull();
    expect(readOwnSpawn({}, "a")).toBeNull();
    expect(readOwnSpawn({ players: new Map() }, "a")).toBeNull();
  });
  it("reads this session's position", () => {
    const players = new Map([
      ["a", { x: 1, y: 0, z: 2 }],
      ["b", { x: 5, y: 0, z: 6 }],
    ]);
    expect(readOwnSpawn({ players }, "b")).toEqual({ x: 5, y: 0, z: 6 });
  });
  it("ignores non-finite values", () => {
    expect(readOwnSpawn({ players: new Map([["a", { x: NaN, y: 0, z: 0 }]]) }, "a")).toBeNull();
  });
});

describe("readOwnPose", () => {
  it("adds the facing angle", () => {
    const players = new Map([["a", { x: 1, y: 0, z: 2, rotY: 1.5 }]]);
    expect(readOwnPose({ players }, "a")).toEqual({ x: 1, y: 0, z: 2, rotY: 1.5 });
  });
  it("falls back to 0 for a bad angle and is null without an entry", () => {
    const players = new Map([["a", { x: 1, y: 0, z: 2, rotY: NaN }]]);
    expect(readOwnPose({ players }, "a")?.rotY).toBe(0);
    expect(readOwnPose({ players }, "b")).toBeNull();
  });
});

describe("readHall", () => {
  it("reads a positive integer", () => {
    expect(readHall({ hall: 2 })).toBe(2);
  });
  it("is undefined when missing, zero or not an integer", () => {
    expect(readHall(undefined)).toBeUndefined();
    expect(readHall({})).toBeUndefined();
    expect(readHall({ hall: 0 })).toBeUndefined();
    expect(readHall({ hall: 1.5 })).toBeUndefined();
    expect(readHall({ hall: "2" })).toBeUndefined();
  });
});

describe("readOwnAvatar", () => {
  it("is null until the state, map or entry exists", () => {
    expect(readOwnAvatar(undefined, "a")).toBeNull();
    expect(readOwnAvatar({}, "a")).toBeNull();
    expect(readOwnAvatar({ players: new Map() }, "a")).toBeNull();
  });

  it("reads this session's preset and color", () => {
    const players = new Map([
      ["a", { bodyPreset: "man", outfitColor: "gold", outfitStyle: "outfit-1" }],
      ["b", { bodyPreset: "child", outfitColor: "plum", outfitStyle: "outfit-3" }],
    ]);
    expect(readOwnAvatar({ players }, "b")).toEqual({
      bodyPreset: "child",
      outfitColor: "plum",
      outfitStyle: "outfit-3",
    });
  });

  it("falls back to the default look for empty or unknown ids", () => {
    const players = new Map([
      ["a", { bodyPreset: "", outfitColor: "neon", outfitStyle: "robe" }],
      ["b", {}],
    ]);
    expect(readOwnAvatar({ players }, "a")).toEqual(DEFAULT_AVATAR);
    expect(readOwnAvatar({ players }, "b")).toEqual(DEFAULT_AVATAR);
  });
});
