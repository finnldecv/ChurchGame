import { describe, expect, it } from "vitest";
import { SEAT_EXIT_DISTANCE } from "./constants";
import {
  BENCHES,
  FURNITURE_FOOTPRINTS,
  PEWS,
  PEW_SEATS,
  BENCH_SEATS,
  SEAT_SURFACE_HEIGHT,
  type FurnitureBox,
} from "./furniture";
import { MESSAGE, sitMessageSchema, sitRejectedSchema, standMessageSchema } from "./messages";
import { PLAYER_RADIUS } from "./movement";
import { SEATS, seatById, seatsOfFurniture } from "./seats";
import { WORLD_AREAS, isInsideWorld } from "./world";

/** Distance from a point to a rotated box, 0 inside it. */
function distanceToBox(x: number, z: number, box: FurnitureBox): number {
  const dx = x - box.x;
  const dz = z - box.z;
  const cos = Math.cos(box.rotY);
  const sin = Math.sin(box.rotY);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  return Math.hypot(
    Math.max(Math.abs(localX) - box.halfWidth, 0),
    Math.max(Math.abs(localZ) - box.halfDepth, 0),
  );
}

describe("sit messages", () => {
  it("names the messages", () => {
    expect(MESSAGE.sit).toBe("sit");
    expect(MESSAGE.stand).toBe("stand");
    expect(MESSAGE.sitRejected).toBe("sitRejected");
  });

  it("accepts a furniture id from the layout", () => {
    expect(sitMessageSchema.safeParse({ furnitureId: PEWS[0]!.id }).success).toBe(true);
    expect(sitMessageSchema.safeParse({ furnitureId: BENCHES[0]!.id }).success).toBe(true);
  });

  it.each([
    ["empty id", { furnitureId: "" }],
    ["oversized id", { furnitureId: "p".repeat(65) }],
    ["missing id", {}],
    ["a number", { furnitureId: 4 }],
    ["an extra field", { furnitureId: "pew:nave-L1", seatId: "seat:pew:nave-L1:0" }],
    ["not an object", "pew:nave-L1"],
    ["null", null],
  ])("rejects %s", (_name, payload) => {
    expect(sitMessageSchema.safeParse(payload).success).toBe(false);
  });

  it("stand carries nothing", () => {
    expect(standMessageSchema.safeParse({}).success).toBe(true);
    expect(standMessageSchema.safeParse({ seatId: "x" }).success).toBe(false);
    expect(standMessageSchema.safeParse(null).success).toBe(false);
  });

  it("sitRejected has a fixed vocabulary", () => {
    for (const reason of ["full", "too_far", "unknown", "already_seated"]) {
      expect(sitRejectedSchema.safeParse({ furnitureId: "pew:nave-L1", reason }).success).toBe(
        true,
      );
    }
    expect(
      sitRejectedSchema.safeParse({ furnitureId: "pew:nave-L1", reason: "nope" }).success,
    ).toBe(false);
  });
});

describe("SEATS", () => {
  it("gives every pew and bench its seats, in order, with stable ids", () => {
    for (const pew of PEWS) expect(seatsOfFurniture(pew.id)).toHaveLength(PEW_SEATS);
    for (const bench of BENCHES) expect(seatsOfFurniture(bench.id)).toHaveLength(BENCH_SEATS);
    expect(SEATS).toHaveLength(PEWS.length * PEW_SEATS + BENCHES.length * BENCH_SEATS);
    expect(seatsOfFurniture("pew:nave-L1").map((s) => s.id)).toEqual(
      [0, 1, 2, 3, 4, 5].map((n) => `seat:pew:nave-L1:${n}`),
    );
    expect(new Set(SEATS.map((s) => s.id)).size).toBe(SEATS.length);
  });

  it("returns nothing for an id that has no seats", () => {
    expect(seatsOfFurniture("board:welcome")).toEqual([]);
    expect(seatsOfFurniture("")).toEqual([]);
    expect(seatById("seat:nope:0")).toBeUndefined();
    expect(seatById(SEATS[3]!.id)).toBe(SEATS[3]);
  });

  it("puts every seat inside its area and on top of its furniture", () => {
    for (const seat of SEATS) {
      const area = WORLD_AREAS[seat.area];
      expect(seat.x, seat.id).toBeGreaterThanOrEqual(area.minX);
      expect(seat.x, seat.id).toBeLessThanOrEqual(area.maxX);
      expect(seat.z, seat.id).toBeGreaterThanOrEqual(area.minZ);
      expect(seat.z, seat.id).toBeLessThanOrEqual(area.maxZ);
      const box = [...PEWS, ...BENCHES].find((b) => b.id === seat.furnitureId)!;
      expect(distanceToBox(seat.x, seat.z, box), seat.id).toBe(0);
      expect(seat.y).toBe(SEAT_SURFACE_HEIGHT);
      expect(seat.rotY).toBe(box.rotY);
    }
  });

  it("spaces the seats of one furniture evenly along its width", () => {
    const seats = seatsOfFurniture("pew:nave-R3");
    for (let i = 1; i < seats.length; i++) {
      const gap = Math.hypot(seats[i]!.x - seats[i - 1]!.x, seats[i]!.z - seats[i - 1]!.z);
      expect(gap).toBeCloseTo(0.55, 9);
    }
  });

  it("puts the exit point in front of the seat, inside the world and clear of all furniture", () => {
    for (const seat of SEATS) {
      expect(Math.hypot(seat.exitX - seat.x, seat.exitZ - seat.z), seat.id).toBeCloseTo(
        SEAT_EXIT_DISTANCE,
        9,
      );
      expect(isInsideWorld(seat.exitX, 0, seat.exitZ), seat.id).toBe(true);
      for (const box of FURNITURE_FOOTPRINTS) {
        expect(
          distanceToBox(seat.exitX, seat.exitZ, box),
          `${seat.id} / ${box.id}`,
        ).toBeGreaterThan(PLAYER_RADIUS);
      }
    }
  });

  it("faces nave pews toward the altar (north) and exits to the north", () => {
    const seat = seatsOfFurniture("pew:nave-L1")[0]!;
    expect(seat.exitZ).toBeCloseTo(seat.z - SEAT_EXIT_DISTANCE, 9);
    expect(seat.exitX).toBeCloseTo(seat.x, 9);
  });
});
