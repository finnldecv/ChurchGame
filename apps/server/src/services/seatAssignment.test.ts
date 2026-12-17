import { describe, expect, it } from "vitest";
import { SEAT_REACH, SEAT_RELEASE_DISTANCE, seatsOfFurniture } from "@church/shared";
import { assignSeat, shouldReleaseOnMove } from "./seatAssignment";

const PEW = seatsOfFurniture("pew:nave-L1");
const BENCH = seatsOfFurniture("bench:garden-1");
const none = () => false;
const taken = (...ids: number[]) => {
  const set = new Set(ids.map((n) => PEW[n]!.id));
  return (id: string) => set.has(id);
};

/** Standing 1 m in front of a seat. */
const before = (n: number, from: readonly (typeof PEW)[number][] = PEW) => ({
  x: from[n]!.x,
  z: from[n]!.z - 1,
});

describe("assignSeat", () => {
  it("gives the free seat nearest the player", () => {
    for (const n of [0, 1, 2, 3, 4, 5]) {
      const result = assignSeat(before(n), PEW, none);
      expect(result).toEqual({ ok: true, seat: PEW[n] });
    }
  });

  it("skips taken seats and takes the next nearest", () => {
    const result = assignSeat(before(2), PEW, taken(2));
    expect(result.ok && [1, 3].includes(PEW.indexOf(result.seat))).toBe(true);
    const walled = assignSeat(before(2), PEW, taken(1, 2, 3));
    expect(walled.ok && [0, 4].includes(PEW.indexOf(walled.seat))).toBe(true);
  });

  it("breaks an exact tie with the lower index", () => {
    // Midway between seat 2 and seat 3.
    const mid = { x: (PEW[2]!.x + PEW[3]!.x) / 2, z: PEW[2]!.z - 0.5 };
    expect(assignSeat(mid, PEW, none)).toEqual({ ok: true, seat: PEW[2] });
    // Only the two are free: still the lower one.
    expect(assignSeat(mid, PEW, taken(0, 1, 4, 5))).toEqual({ ok: true, seat: PEW[2] });
  });

  it("is full when every seat is taken, near or far", () => {
    const all = taken(0, 1, 2, 3, 4, 5);
    expect(assignSeat(before(1), PEW, all)).toEqual({ ok: false, reason: "full" });
    expect(assignSeat({ x: 100, z: 100 }, PEW, all)).toEqual({ ok: false, reason: "full" });
  });

  it("is too far when the nearest free seat is beyond the reach", () => {
    const far = { x: PEW[0]!.x, z: PEW[0]!.z - (SEAT_REACH + 0.5) };
    expect(assignSeat(far, PEW, none)).toEqual({ ok: false, reason: "too_far" });
    expect(assignSeat({ x: 10, z: 10 }, PEW, none)).toEqual({ ok: false, reason: "too_far" });
  });

  it("accepts a player exactly at the reach", () => {
    const edge = { x: BENCH[0]!.x, z: BENCH[0]!.z };
    const at = { x: edge.x + SEAT_REACH, z: edge.z };
    expect(assignSeat(at, [BENCH[0]!], none).ok).toBe(true);
    expect(assignSeat({ x: at.x + 0.01, z: at.z }, [BENCH[0]!], none)).toEqual({
      ok: false,
      reason: "too_far",
    });
  });

  it("works for a furniture of one seat", () => {
    const one = [PEW[0]!];
    expect(assignSeat(before(0), one, none)).toEqual({ ok: true, seat: PEW[0] });
    expect(assignSeat(before(0), one, () => true)).toEqual({ ok: false, reason: "full" });
  });

  it("is unknown for a furniture with no seats", () => {
    expect(assignSeat({ x: 0, z: 0 }, [], none)).toEqual({ ok: false, reason: "unknown" });
  });

  it("ignores height", () => {
    // Only the ground plane counts.
    expect(assignSeat({ x: PEW[0]!.x, z: PEW[0]!.z }, PEW, none)).toEqual({
      ok: true,
      seat: PEW[0],
    });
  });
});

describe("shouldReleaseOnMove", () => {
  const seat = PEW[0]!;

  it("keeps the seat for a small idle shift", () => {
    expect(shouldReleaseOnMove(seat, { x: seat.x + 0.1, z: seat.z }, "idle")).toBe(false);
    expect(
      shouldReleaseOnMove(seat, { x: seat.x + SEAT_RELEASE_DISTANCE - 0.01, z: seat.z }, "idle"),
    ).toBe(false);
  });

  it("releases at the distance", () => {
    expect(
      shouldReleaseOnMove(seat, { x: seat.x + SEAT_RELEASE_DISTANCE, z: seat.z }, "idle"),
    ).toBe(true);
  });

  it("releases for any move that is not idle, even on the seat", () => {
    expect(shouldReleaseOnMove(seat, { x: seat.x, z: seat.z }, "walk")).toBe(true);
    expect(shouldReleaseOnMove(seat, { x: seat.x, z: seat.z }, "run")).toBe(true);
  });
});
