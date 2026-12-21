import { describe, expect, it } from "vitest";
import { RIGGED_AVATAR_COUNT, RIGGED_HYSTERESIS } from "../../settings/remoteSettings";
import { selectRigged, type LodCandidate } from "./lodSelection";

const at = (id: string, distance: number): LodCandidate => ({
  id,
  distanceSquared: distance * distance,
});
const none = new Set<string>();
const base = { previous: none, hysteresis: RIGGED_HYSTERESIS };

describe("selectRigged", () => {
  it("picks the nearest N, nearest first", () => {
    const candidates = [at("d", 9), at("a", 1), at("c", 5), at("b", 3)];
    expect(selectRigged(candidates, { ...base, count: 2 })).toEqual(["a", "b"]);
  });

  it("returns everyone when fewer than N are present", () => {
    expect(selectRigged([at("a", 4)], { ...base, count: 6 })).toEqual(["a"]);
    expect(selectRigged([], { ...base, count: 6 })).toEqual([]);
  });

  it("selects nobody for a count of 0", () => {
    expect(selectRigged([at("a", 1)], { ...base, count: 0 })).toEqual([]);
  });

  it("keeps a rigged avatar until another is more than 1 m closer", () => {
    const previous = new Set(["a"]);
    // b is 0.5 m closer than a: a keeps the slot.
    expect(selectRigged([at("a", 5), at("b", 4.5)], { ...base, previous, count: 1 })).toEqual([
      "a",
    ]);
    // b is 1.5 m closer: b takes it.
    expect(selectRigged([at("a", 5), at("b", 3.5)], { ...base, previous, count: 1 })).toEqual([
      "b",
    ]);
  });

  it("never flips two avatars at the same distance", () => {
    const candidates = [at("a", 5), at("b", 5)];
    const first = selectRigged(candidates, { ...base, count: 1 });
    const second = selectRigged(candidates, { ...base, previous: new Set(first), count: 1 });
    expect(second).toEqual(first);
  });

  it("never counts the local player", () => {
    expect(selectRigged([at("me", 0), at("a", 3)], { ...base, count: 1, localId: "me" })).toEqual([
      "a",
    ]);
  });

  it("leaves out hidden (blocked) players", () => {
    const hidden = new Set(["a"]);
    expect(selectRigged([at("a", 1), at("b", 8)], { ...base, count: 1, hidden })).toEqual(["b"]);
  });
});

describe("RIGGED_AVATAR_COUNT", () => {
  it("differs per preset and grows with it", () => {
    expect(RIGGED_AVATAR_COUNT).toEqual({ "super-light": 6, balanced: 12, beautiful: 16 });
  });

  it("a change of preset changes how many are chosen", () => {
    const candidates = Array.from({ length: 30 }, (_, i) => at(`p${i}`, i + 1));
    const counts = (["super-light", "balanced", "beautiful"] as const).map(
      (preset) => selectRigged(candidates, { ...base, count: RIGGED_AVATAR_COUNT[preset] }).length,
    );
    expect(counts).toEqual([6, 12, 16]);
  });
});
