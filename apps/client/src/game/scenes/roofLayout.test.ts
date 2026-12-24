import { describe, expect, it } from "vitest";
import { ROOF_GABLES, ROOF_HULLS, ROOF_SLOPES, isUnderRoof, triangulate } from "./roofLayout";

const all = [...ROOF_SLOPES, ...ROOF_GABLES].flat();

describe("roof layout", () => {
  it("peaks at 12 m over the nave and 10.5 m over the chapel", () => {
    expect(Math.max(...all.map(([, y]) => y))).toBe(12);
    expect(Math.max(...all.filter(([x]) => x > 10.5).map(([, y]) => y))).toBe(10.5);
  });

  it("meets the nave slope exactly where the chapel roof runs into it", () => {
    const valley = ROOF_SLOPES.flat().filter(
      ([x, , z]) => x > 3 && x < 10.5 && z <= -27 && z >= -41 && x !== 10.4 && x !== -10.4,
    );
    expect(valley.length).toBeGreaterThanOrEqual(4);
    for (const [x, y] of valley) expect(y).toBeCloseTo(8 + (4 / 10.2) * (10.2 - x), 3);
  });

  // A slope below 8 m at the outer face lets the wall top show through as a pale strip.
  it("passes over the outer top edge of every wall", () => {
    const [naveWest, naveEast, chapelNorth, chapelSouth] = ROOF_SLOPES;
    const heightAt = (slope: typeof naveWest, axis: 0 | 2, at: number) => {
      const eave = slope![0]!;
      const ridge = slope![2]!;
      return eave[1] + ((ridge[1] - eave[1]) * (at - eave[axis])) / (ridge[axis] - eave[axis]);
    };
    expect(heightAt(naveWest, 0, -10.2)).toBeGreaterThanOrEqual(8 - 1e-6);
    expect(heightAt(naveEast, 0, 10.2)).toBeGreaterThanOrEqual(8 - 1e-6);
    expect(heightAt(chapelNorth, 2, -40.2)).toBeGreaterThanOrEqual(8 - 1e-6);
    expect(heightAt(chapelSouth, 2, -27.8)).toBeGreaterThanOrEqual(8 - 1e-6);
  });

  it("closes the three gable ends from the top of the walls", () => {
    expect(ROOF_GABLES).toHaveLength(3);
    for (const gable of ROOF_GABLES) {
      expect(gable.filter(([, y]) => y === 8)).toHaveLength(2);
    }
  });

  it("keeps the camera hulls above the walls", () => {
    expect(ROOF_HULLS).toHaveLength(2);
    for (const hull of ROOF_HULLS) {
      expect(hull).toHaveLength(18);
      for (let i = 1; i < hull.length; i += 3) expect(hull[i]).toBeGreaterThanOrEqual(8);
    }
  });

  it("turns each quad into two triangles", () => {
    expect(triangulate(ROOF_SLOPES)).toHaveLength(4 * 2 * 3 * 3);
    expect(triangulate(ROOF_GABLES)).toHaveLength(3 * 3 * 3);
  });
});

describe("isUnderRoof", () => {
  it.each([
    [0, -35, true],
    [16, -34, true],
    [10, -34, true],
    [0, -15.01, true],
    // The courtyard-nave doorway line belongs to the courtyard.
    [0, -15, false],
    [0, 0, false],
    [0, 30, false],
    [23, -34, false],
  ])("(%d, %d) is %s", (x, z, inside) => {
    expect(isUnderRoof(x, z)).toBe(inside);
  });
});
