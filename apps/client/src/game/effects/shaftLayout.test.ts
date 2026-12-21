import { WORLD_AREAS } from "@church/shared";
import { describe, expect, it } from "vitest";
import { GRAPHICS_PARAMETERS, GRAPHICS_PRESETS } from "../../settings/graphicsPresets";
import { DUST_CEILING, NAVE_SHAFTS, dustPositions, seededRandom, shaftsFor } from "./shaftLayout";

const nave = WORLD_AREAS.nave;

describe("shafts", () => {
  it("sit inside the nave, from a window down to the floor", () => {
    for (const s of NAVE_SHAFTS) {
      for (const end of [s.top, s.bottom]) {
        expect(end.x).toBeGreaterThanOrEqual(nave.minX);
        expect(end.x).toBeLessThanOrEqual(nave.maxX);
        expect(end.z).toBeGreaterThanOrEqual(nave.minZ);
        expect(end.z).toBeLessThanOrEqual(nave.maxZ);
      }
      expect(s.top.y).toBeGreaterThan(s.bottom.y);
    }
  });

  it("takes the first N and never more than exist", () => {
    expect(shaftsFor(0)).toHaveLength(0);
    expect(shaftsFor(-2)).toHaveLength(0);
    expect(shaftsFor(4)).toHaveLength(4);
    expect(shaftsFor(99)).toHaveLength(NAVE_SHAFTS.length);
  });

  it("is covered by every preset's shaft count", () => {
    for (const id of GRAPHICS_PRESETS) {
      expect(GRAPHICS_PARAMETERS[id].lightShafts).toBeLessThanOrEqual(NAVE_SHAFTS.length);
    }
  });
});

describe("dust", () => {
  it("is empty for no count or no shafts", () => {
    expect(dustPositions(0, NAVE_SHAFTS)).toHaveLength(0);
    expect(dustPositions(10, [])).toHaveLength(0);
  });

  it("gives three numbers per mote, inside the nave and under the ceiling", () => {
    const dust = dustPositions(120, NAVE_SHAFTS);
    expect(dust).toHaveLength(360);
    for (let i = 0; i < 120; i++) {
      const x = dust[i * 3]!;
      const y = dust[i * 3 + 1]!;
      const z = dust[i * 3 + 2]!;
      expect(x >= nave.minX && x <= nave.maxX).toBe(true);
      expect(z >= nave.minZ && z <= nave.maxZ).toBe(true);
      expect(y >= 0 && y <= DUST_CEILING).toBe(true);
    }
  });

  it("is the same on every run", () => {
    expect(dustPositions(40, NAVE_SHAFTS)).toEqual(dustPositions(40, NAVE_SHAFTS));
    const a = seededRandom(3);
    const b = seededRandom(3);
    expect(a()).toBe(b());
  });
});

describe("effect budgets per preset", () => {
  it("gives Super light no shafts, dust or candle glow", () => {
    const p = GRAPHICS_PARAMETERS["super-light"];
    expect([p.lightShafts, p.dustMotes, p.candleGlow]).toEqual([0, 0, false]);
  });

  it("gives Beautiful at least as much as Balanced", () => {
    const b = GRAPHICS_PARAMETERS.balanced;
    const c = GRAPHICS_PARAMETERS.beautiful;
    expect(c.dustMotes).toBeGreaterThanOrEqual(b.dustMotes);
    expect(c.lightShafts).toBeGreaterThanOrEqual(b.lightShafts);
    expect(b.candleGlow && c.candleGlow).toBe(true);
  });
});
