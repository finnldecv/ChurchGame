import { DECOR, type DecorItem, type DecorKind } from "@church/shared";
import type { ColorMap, Part, Recipe, Vec3 } from "../types";

// Spec 44. One model per decor kind, built to the footprint of `shared/decor.ts`; the game places
// it once per item. Pivot at the floor center.

function itemOf(kind: DecorKind): DecorItem {
  const found = DECOR.find((item) => item.kind === kind);
  if (!found) throw new Error(`no ${kind} in the layout`);
  return found;
}

function decor(kind: DecorKind, parts: Part[], trim?: Recipe["trim"]): Recipe {
  const name = `decor-${kind}`;
  return { output: `decor/${name}.glb`, meshes: [{ name, parts }], trim };
}

/** Soft palette colors for the kit's bright flowers (the user's choice, 2026-12-24). */
const FLOWERS: readonly { piece: string; colors: ColorMap }[] = [
  { piece: "nature/flower_redA.glb", colors: { grass: "leafGreen", colorRed: "roseDust" } },
  { piece: "nature/flower_yellowA.glb", colors: { grass: "leafGreen", colorYellow: "goldPale" } },
  {
    piece: "nature/flower_purpleA.glb",
    colors: { grass: "leafGreen", colorPurple: "glassBluePale" },
  },
];

function fountain(): Recipe {
  const { halfWidth } = itemOf("fountain");
  return decor("fountain", [
    {
      piece: "town/fountain-round-detail.glb",
      size: [halfWidth * 2, 0.8, halfWidth * 2],
      at: [0, 0, 0],
      colors: { townStone: "stoneWarmWhite", townStoneDark: "stoneLow", Water: "glassBluePale" },
    },
  ]);
}

function tree(): Recipe {
  // Wider than in the kit, for a chunkier trunk; the crown starts above the player.
  return decor("tree", [
    {
      piece: "nature/tree_default.glb",
      size: [2.1, itemOf("tree").height, 1.8],
      at: [0, 0, 0],
      colors: { woodBark: "woodDark", leafsGreen: "leafGreen" },
    },
  ]);
}

function lantern(): Recipe {
  const { halfWidth, height } = itemOf("lantern");
  return decor(
    "lantern",
    [
      {
        piece: "town/lantern.glb",
        size: [halfWidth * 2, height, halfWidth * 2],
        at: [0, 0, 0],
        colors: { townStone: "woodBoardBack", townStoneDark: "woodBoardBack" },
      },
    ],
    // The lamp head. Not emissive: a decor file has one material.
    { above: 1.75, color: "goldPale" },
  );
}

function planter(): Recipe {
  const { halfWidth, halfDepth } = itemOf("planter");
  return decor("planter", [
    {
      piece: "nature/pot_large.glb",
      size: [halfWidth * 2, 0.35, halfDepth * 2],
      at: [0, 0, 0],
      colors: { wood: "woodWarm", woodBarkDark: "woodDark" },
    },
    {
      piece: "nature/plant_bush.glb",
      size: [halfWidth * 1.6, 0.3, halfDepth * 1.6],
      at: [0, 0.28, 0],
      colors: { grass: "leafGreen" },
    },
  ]);
}

function flowerBed(): Recipe {
  const { halfWidth, halfDepth } = itemOf("flower-bed");
  const thick = 0.12;
  const beam = (size: Vec3, at: Vec3): Part => ({
    piece: "town/planks.glb",
    size,
    at,
    colors: { townWood: "woodDark" },
  });
  const columns = 8;
  const rows = 3;
  const flowers = Array.from({ length: columns * rows }, (_, i): Part => {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const flower = FLOWERS[(column + row) % FLOWERS.length]!;
    return {
      ...flower,
      size: [0.24, 0.2, 0.26],
      at: [(column - (columns - 1) / 2) * 0.45, 0.12, (row - (rows - 1) / 2) * 0.42],
      rotY: i,
    };
  });
  return decor("flower-bed", [
    beam([halfWidth * 2, 0.18, thick], [0, 0, halfDepth - thick / 2]),
    beam([halfWidth * 2, 0.18, thick], [0, 0, -(halfDepth - thick / 2)]),
    beam([thick, 0.18, halfDepth * 2 - thick * 2], [halfWidth - thick / 2, 0, 0]),
    beam([thick, 0.18, halfDepth * 2 - thick * 2], [-(halfWidth - thick / 2), 0, 0]),
    // The soil.
    {
      box: [halfWidth * 2 - thick * 2, 0.12, halfDepth * 2 - thick * 2],
      at: [0, 0, 0],
      color: "woodBoardBack",
    },
    ...flowers,
  ]);
}

/** A plain stone table with nothing on it (art guide section 9). */
function altar(): Recipe {
  const { halfWidth, halfDepth, height } = itemOf("altar");
  return decor("altar", [
    {
      piece: "furniture/table.glb",
      size: [halfWidth * 2, height, halfDepth * 2],
      at: [0, 0, 0],
      colors: { wood: "stoneAltar" },
    },
  ]);
}

export const DECOR_RECIPES: Recipe[] = [
  fountain(),
  tree(),
  lantern(),
  planter(),
  flowerBed(),
  altar(),
];
