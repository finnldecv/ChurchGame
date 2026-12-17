import { describe, expect, it } from "vitest";
import { INTERACTABLES, type Interactable } from "@church/shared";
import { RELEASE_MARGIN, SWITCH_MARGIN, candidatesAt, pickInteractable } from "./pickInteractable";

const item = (id: string, x: number, overrides: Partial<Interactable> = {}): Interactable => ({
  id,
  kind: "seatGroup",
  x,
  z: 0,
  rotY: 0,
  halfWidth: 0.5,
  halfDepth: 0.5,
  reach: 1.5,
  area: "courtyard",
  ...overrides,
});

describe("pickInteractable", () => {
  it("gives null when nothing is in range", () => {
    expect(pickInteractable(0, 0, [item("a", 5)], null)).toBeNull();
    expect(pickInteractable(0, 0, [], null)).toBeNull();
  });

  it("picks the nearest one in range", () => {
    // Edges at 1.0 (b) and 1.5 (a) from x = 0 (box half width 0.5).
    const a = item("a", 2);
    const b = item("b", 1.5);
    expect(pickInteractable(0, 0, [a, b], null)?.id).toBe("b");
  });

  it("breaks ties by id, whatever the list order", () => {
    const a = item("a", 2);
    const b = item("b", -2);
    expect(pickInteractable(0, 0, [b, a], null)?.id).toBe("a");
    expect(pickInteractable(0, 0, [a, b], null)?.id).toBe("a");
  });

  it("keeps the current one until another is at least 0.3 m closer", () => {
    const a = item("a", 2.0); // distance 1.5 from x = 0
    const b = item("b", -1.8); // distance 1.3 from x = 0, only 0.2 closer
    expect(pickInteractable(0, 0, [a, b], "a")?.id).toBe("a");
    const c = item("c", -1.6); // distance 1.1, 0.4 closer
    expect(pickInteractable(0, 0, [a, c], "a")?.id).toBe("c");
    expect(SWITCH_MARGIN).toBe(0.3);
  });

  it("keeps the current one just past its reach and releases beyond reach + 0.2", () => {
    const a = item("a", 2.1); // distance 1.6: 0.1 out of reach
    expect(pickInteractable(0, 0, [a], "a")?.id).toBe("a");
    const far = item("a", 2.3); // distance 1.8: 0.3 out of reach
    expect(pickInteractable(0, 0, [far], "a")).toBeNull();
    expect(RELEASE_MARGIN).toBe(0.2);
  });

  it("switches to another in range when the current one is released", () => {
    const a = item("a", 2.3);
    const b = item("b", -1.9); // distance 1.4
    expect(pickInteractable(0, 0, [a, b], "a")?.id).toBe("b");
  });

  it("does not flicker when swaying across the edge of a range", () => {
    const a = item("a", 2);
    let current: string | null = null;
    let changes = 0;
    // Sway 5 cm either side of the 1.5 m edge, many times: the box edge is at x = 1.5.
    for (let step = 0; step < 100; step++) {
      const x = step % 2 === 0 ? 0.05 : -0.05; // distance 1.45, then 1.55
      const next: string | null = pickInteractable(x, 0, [a], current)?.id ?? null;
      if (next !== current) changes++;
      current = next;
    }
    expect(changes).toBeLessThanOrEqual(1);
  });

  it("skips what isOffered hides and offers the next nearest", () => {
    const a = item("a", 1);
    const b = item("b", 2);
    expect(pickInteractable(0, 0, [a, b], null, (i) => i.id !== "a")?.id).toBe("b");
    // A hidden current one is dropped at once, not kept by hysteresis.
    expect(pickInteractable(0, 0, [a, b], "a", (i) => i.id !== "a")?.id).toBe("b");
    expect(pickInteractable(0, 0, [a, b], "a", () => false)).toBeNull();
  });

  it("reaches a rotated pew at its ends", () => {
    // A long pew along z (a quarter turn): 3.3 m long, 0.6 m deep, centered on the origin.
    const pew = item("pew", 0, { rotY: Math.PI / 2, halfWidth: 1.65, halfDepth: 0.3 });
    expect(pickInteractable(0, 3, [pew], null)?.id).toBe("pew"); // 1.35 m past the end
    expect(pickInteractable(0, 3.4, [pew], null)).toBeNull(); // 1.75 m
    expect(pickInteractable(1.9, 0, [pew], null)).toBeNull(); // 1.6 m from the long side
  });
});

describe("candidatesAt", () => {
  it("returns the area's entries plus its neighbours", () => {
    const ids = candidatesAt(0, 0).map((i) => i.id);
    expect(ids).toContain("wall:prayer");
    expect(ids).toContain("pew:nave-L1");
    expect(ids).toContain("bench:garden-1");
    expect(ids).not.toContain("slot:chapel-1-01");
  });

  it("finds the chapel stand from the chapel and the nave, and nothing outside the world", () => {
    expect(candidatesAt(16, -34).some((i) => i.id === "slot:chapel-1-01")).toBe(true);
    expect(candidatesAt(0, -30).some((i) => i.id === "slot:chapel-1-01")).toBe(true);
    expect(candidatesAt(500, 500)).toEqual([]);
  });

  it("never leaves out an interactable of the area it stands in", () => {
    for (const i of INTERACTABLES) {
      expect(
        candidatesAt(i.x, i.z).some((c) => c.id === i.id),
        i.id,
      ).toBe(true);
    }
  });
});
