import { describe, expect, it } from "vitest";
import { readOwnSpawn } from "./ownSpawn";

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
