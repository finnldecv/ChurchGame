import { describe, expect, it } from "vitest";
import { CANDLE_SLOTS } from "./furniture";
import {
  INTERACTABLES,
  INTERACTABLE_KINDS,
  distanceToInteractable,
  interactableById,
  type Interactable,
} from "./interactables";

const box = (overrides: Partial<Interactable> = {}): Interactable => ({
  id: "test:box",
  kind: "seatGroup",
  x: 10,
  z: 20,
  rotY: 0,
  halfWidth: 2,
  halfDepth: 0.5,
  reach: 1.5,
  area: "courtyard",
  ...overrides,
});

describe("distanceToInteractable", () => {
  it("is 0 inside the box and on its edge", () => {
    expect(distanceToInteractable(10, 20, box())).toBe(0);
    expect(distanceToInteractable(11.9, 20.4, box())).toBe(0);
    expect(distanceToInteractable(12, 20.5, box())).toBe(0);
  });

  it("grows with distance from the nearest edge", () => {
    const b = box();
    expect(distanceToInteractable(10, 21.5, b)).toBeCloseTo(1);
    expect(distanceToInteractable(10, 23, b)).toBeCloseTo(2.5);
    expect(distanceToInteractable(14.5, 20, b)).toBeCloseTo(2.5);
  });

  it("measures to the nearest corner past a corner", () => {
    // 3 m beyond the +x edge and 4 m beyond the +z edge.
    expect(distanceToInteractable(15, 24.5, box())).toBeCloseTo(5);
  });

  it("follows a rotated box (a quarter turn swaps its width and depth)", () => {
    const turned = box({ rotY: Math.PI / 2 });
    // The 4 m wide side now runs along z.
    expect(distanceToInteractable(10, 22, turned)).toBe(0);
    expect(distanceToInteractable(10, 23, turned)).toBeCloseTo(1);
    expect(distanceToInteractable(10.5, 20, turned)).toBe(0);
    expect(distanceToInteractable(12, 20, turned)).toBeCloseTo(1.5);
  });

  it("is correct for a box turned 45 degrees", () => {
    const diagonal = box({ rotY: Math.PI / 4, halfWidth: 1, halfDepth: 1 });
    // A square rotated 45 degrees is a diamond with its corner sqrt(2) from the center.
    expect(distanceToInteractable(10 + Math.SQRT2, 20, diagonal)).toBeCloseTo(0);
    expect(distanceToInteractable(10 + Math.SQRT2 + 1, 20, diagonal)).toBeCloseTo(1);
    // 1.5 m east and 1.5 m south of the center is 1.5 * sqrt(2) along the diamond's local z axis.
    expect(distanceToInteractable(11.5, 21.5, diagonal)).toBeCloseTo(1.5 * Math.SQRT2 - 1);
  });
});

describe("INTERACTABLES", () => {
  it("has unique ids and valid kinds", () => {
    const ids = INTERACTABLES.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of INTERACTABLES) expect(INTERACTABLE_KINDS).toContain(i.kind);
  });

  it("covers every kind", () => {
    for (const kind of INTERACTABLE_KINDS) {
      expect(
        INTERACTABLES.some((i) => i.kind === kind),
        kind,
      ).toBe(true);
    }
  });

  it("looks an interactable up by id", () => {
    expect(interactableById("wall:prayer")?.kind).toBe("prayerWall");
    expect(interactableById("board:welcome")?.kind).toBe("welcomeBoard");
    expect(interactableById("slot:chapel-1-07")?.kind).toBe("candleSlot");
    expect(interactableById("nope")).toBeUndefined();
  });

  it("gives candle slots a shorter reach than pews", () => {
    const slot = interactableById(CANDLE_SLOTS[0]!.id)!;
    const pew = interactableById("pew:nave-L2")!;
    expect(slot.reach).toBe(1.2);
    expect(pew.reach).toBe(1.5);
    expect(pew.kind).toBe("seatGroup");
  });

  it("keeps the whole list small (under 150), as the spatial-index decision assumes", () => {
    expect(INTERACTABLES.length).toBeLessThan(150);
  });
});
