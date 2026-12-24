import {
  BENCHES,
  CANDLE_SLOT_COUNT,
  CANDLE_STAND,
  candleSlotLocal,
  PEWS,
  PRAYER_WALL,
  SEAT_SURFACE_HEIGHT,
  WELCOME_BOARD,
} from "@church/shared";
import type { PaletteName } from "../../../../apps/client/src/game/scenes/palette";
import type { Part, Recipe, Vec3 } from "../types";

// Spec 43. Each prop is built at its pivot (floor center, front to +z) to the footprint of
// `shared/furniture.ts`.

/** The kit bench: its seat top is 0.24 m up and its back 0.47 m. */
const KIT_BENCH_SEAT = 0.24;
const KIT_BENCH_HEIGHT = 0.47;
const BENCH_HEIGHT = (KIT_BENCH_HEIGHT * SEAT_SURFACE_HEIGHT) / KIT_BENCH_SEAT;
/** Above the seat and its rails: the backrest slats. */
const BACK_TRIM = { above: SEAT_SURFACE_HEIGHT + 0.01, color: "woodDark" as const };

/** `count` kit benches side by side, filling the footprint. */
function seat(output: string, name: string, count: number, width: number, depth: number): Recipe {
  const each = width / count;
  return {
    output,
    meshes: [
      {
        name,
        parts: Array.from({ length: count }, (_, i): Part => ({
          piece: "furniture/bench.glb",
          size: [each, BENCH_HEIGHT, depth],
          at: [(i - (count - 1) / 2) * each, 0, 0],
          colors: { wood: "woodWarm" },
        })),
      },
    ],
    trim: BACK_TRIM,
    empties: [{ name: "seat_surface", at: [0, SEAT_SURFACE_HEIGHT, 0] }],
  };
}

const STAND_HEIGHT = 0.9;
const HOLDER: Vec3 = [0.16, 0.06, 0.16];
const STAND_TABLES = 3;

function candleStand(): Recipe {
  const width = (CANDLE_STAND.halfWidth * 2) / STAND_TABLES;
  const tables = Array.from({ length: STAND_TABLES }, (_, i): Part => ({
    piece: "furniture/table.glb",
    size: [width, STAND_HEIGHT, CANDLE_STAND.halfDepth * 2],
    at: [(i - (STAND_TABLES - 1) / 2) * width, 0, 0],
    colors: { wood: "stoneAltar" },
  }));
  const holders = Array.from({ length: CANDLE_SLOT_COUNT }, (_, i): Part => {
    const { u, v } = candleSlotLocal(i);
    return { box: HOLDER, at: [u, STAND_HEIGHT, v], color: "goldPale" };
  });
  return {
    output: "prop/prop-candle-stand.glb",
    meshes: [{ name: "prop-candle-stand", parts: [...tables, ...holders] }],
  };
}

const BOARD_HEIGHT = 2;
const PANEL_BOTTOM = 0.6;
const PANEL_HEIGHT = 1.2;

/** A panel of planks stood on edge, in two layers: the front color and the back color. */
function panel(x: number, width: number, layer: number, front: PaletteName): Part[] {
  const piece = "town/planks.glb";
  const size: Vec3 = [width, PANEL_HEIGHT, layer];
  return [
    {
      piece,
      size,
      at: [x, PANEL_BOTTOM, layer / 2],
      tiltX: Math.PI / 2,
      colors: { townWood: front },
    },
    {
      piece,
      size,
      at: [x, PANEL_BOTTOM, -layer / 2],
      tiltX: -Math.PI / 2,
      colors: { townWood: "woodBoardBack" },
    },
    // The planks have gaps between them: a solid core keeps them from being see-through.
    {
      box: [width - 0.02, PANEL_HEIGHT - 0.02, layer / 2],
      at: [x, PANEL_BOTTOM + 0.01, 0],
      color: "woodBoardBack",
    },
  ];
}

function welcomeBoard(): Recipe {
  const post = WELCOME_BOARD.halfDepth * 2;
  const x = WELCOME_BOARD.halfWidth - post / 2;
  const posts = [-x, x].map((at): Part => ({
    piece: "town/pillar-wood.glb",
    size: [post, BOARD_HEIGHT, post],
    at: [at, 0, 0],
    colors: { townWood: "woodDark", townStoneDark: "woodBoardBack" },
  }));
  return {
    output: "prop/prop-welcome-board.glb",
    meshes: [
      {
        name: "prop-welcome-board",
        parts: [...posts, ...panel(0, (x - post / 2) * 2, 0.06, "glassBluePale")],
      },
    ],
  };
}

function prayerWall(): Recipe {
  const post = PRAYER_WALL.halfDepth * 2;
  const x = PRAYER_WALL.halfWidth - post / 2;
  const posts = [-x, 0, x].map((at): Part => ({
    piece: "town/pillar-stone.glb",
    size: [post, BOARD_HEIGHT, post],
    at: [at, 0, 0],
    colors: { townStone: "stoneLow", townStoneDark: "stoneAltar" },
  }));
  const width = x - post;
  const panels = [-x / 2, x / 2].flatMap((at) => panel(at, width, 0.08, "roseDust"));
  return {
    output: "prop/prop-prayer-wall.glb",
    meshes: [{ name: "prop-prayer-wall", parts: [...posts, ...panels] }],
  };
}

export const FURNITURE_RECIPES: Recipe[] = [
  seat("prop/prop-pew.glb", "prop-pew", 3, PEWS[0]!.halfWidth * 2, PEWS[0]!.halfDepth * 2),
  seat(
    "prop/prop-bench.glb",
    "prop-bench",
    1,
    BENCHES[0]!.halfWidth * 2,
    BENCHES[0]!.halfDepth * 2,
  ),
  candleStand(),
  welcomeBoard(),
  prayerWall(),
];
