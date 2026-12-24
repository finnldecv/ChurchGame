import { describe, expect, it } from "vitest";
import { AVATAR_COLORS, buildMeshes, type Mesh } from "./meshes";

type ColorName = keyof typeof AVATAR_COLORS;

const channel = (hex: string, at: number) => {
  const c = parseInt(hex.slice(at, at + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const names = new Map(
  Object.entries(AVATAR_COLORS).map(([name, hex]) => [
    [1, 3, 5].map((at) => channel(hex, at).toFixed(5)).join(),
    name as ColorName,
  ]),
);

/** The color names of the vertices the player's color tints (1) or leaves alone (0). */
function colorsWithMask(mesh: Mesh, mask: 0 | 1): ColorName[] {
  const found = new Set<ColorName>();
  mesh.mask.forEach((value, vertex) => {
    if (value !== mask) return;
    const rgb = mesh.colors.slice(vertex * 3, vertex * 3 + 3);
    found.add(names.get(rgb.map((c) => c.toFixed(5)).join())!);
  });
  return [...found].sort();
}

describe("buildMeshes: what the outfit color tints", () => {
  const meshes = buildMeshes();

  it.each([
    ["outfit_1", "priest", ["grey", "hair"]],
    ["outfit_2", "nun", ["white"]],
    ["outfit_3", "everyday", ["hair", "trousers"]],
  ])("%s (%s) tints its light cloth and keeps the rest", (name, _label, fixed) => {
    expect(colorsWithMask(meshes[name]!, 1)).toEqual(["cloth"]);
    expect(colorsWithMask(meshes[name]!, 0)).toEqual(fixed);
  });

  it("tints the nun's veil, which covers the top of the head", () => {
    const nun = meshes.outfit_2!;
    const top = Math.max(...nun.positions.filter((_, i) => i % 3 === 1));
    const tintedTop = Math.max(
      ...nun.mask.map((m, v) => (m === 1 ? nun.positions[v * 3 + 1]! : 0)),
    );
    expect(tintedTop).toBeCloseTo(top, 5);
  });
});
