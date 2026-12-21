import {
  BENCHES,
  CANDLE_SLOTS,
  CANDLE_STAND,
  FURNITURE_FOOTPRINTS,
  PEWS,
  PRAYER_WALL,
  SEAT_SURFACE_HEIGHT,
  WELCOME_BOARD,
  candleSlotLocal,
  type FurnitureBox,
} from "@church/shared";
import type { PropType } from "../assets/assetNames";
import { FURNITURE_COLORS } from "../scenes/palette";

// Grey-box shapes for the shared furniture layout (Spec 22). Pure data: `Furniture.tsx` turns it
// into one instanced mesh and one collider per footprint.

export interface FurniturePart {
  key: string;
  /** The prop type this part belongs to: when its model is drawn, the part is not. */
  prop: PropType;
  position: readonly [number, number, number];
  rotY: number;
  size: readonly [number, number, number];
  color: string;
}

export interface FurnitureCollider {
  key: string;
  position: readonly [number, number, number];
  rotY: number;
  halfExtents: readonly [number, number, number];
}

const PEW_SEAT_HEIGHT = SEAT_SURFACE_HEIGHT;
const PEW_BACK_HEIGHT = 0.55;
const BENCH_BACK_HEIGHT = 0.3;
const BACK_THICKNESS = 0.1;
const STAND_HEIGHT = 0.9;
const SLOT_HOLDER_SIZE = 0.16;
const SLOT_HOLDER_HEIGHT = 0.06;
const BOARD_HEIGHT = 2;
const BOARD_PANEL_THICKNESS = 0.04;

/** Collider heights (m). A pew's is its backrest; a seated body is held by Spec 23. */
export const PEW_COLLIDER_HEIGHT = PEW_SEAT_HEIGHT + PEW_BACK_HEIGHT;
export const BENCH_COLLIDER_HEIGHT = PEW_SEAT_HEIGHT + BENCH_BACK_HEIGHT;
export const STAND_COLLIDER_HEIGHT = STAND_HEIGHT;
export const BOARD_COLLIDER_HEIGHT = BOARD_HEIGHT;

/** The prop type of a footprint, from the stable id prefix (`pew:`, `bench:`, ...). */
export function propTypeOf(furnitureId: string): PropType {
  if (furnitureId.startsWith("pew:")) return "pew";
  if (furnitureId.startsWith("bench:")) return "bench";
  if (furnitureId.startsWith("stand:")) return "candle-stand";
  if (furnitureId.startsWith("wall:")) return "prayer-wall";
  return "welcome-board";
}

/** A part placed by its local offset (u along the footprint's width, v along its depth). */
function place(
  box: FurnitureBox,
  name: string,
  u: number,
  y: number,
  v: number,
  size: readonly [number, number, number],
  color: string,
): FurniturePart {
  const cos = Math.cos(box.rotY);
  const sin = Math.sin(box.rotY);
  return {
    key: `${box.id}#${name}`,
    prop: propTypeOf(box.id),
    // The rotation three.js applies to a mesh with `rotation.y = rotY`.
    position: [box.x + u * cos + v * sin, y, box.z - u * sin + v * cos],
    rotY: box.rotY,
    size,
    color,
  };
}

/** A seat block with a backrest on its local -z side (people face local +z). */
function seatParts(box: FurnitureBox, backHeight: number): FurniturePart[] {
  const width = box.halfWidth * 2;
  const depth = box.halfDepth * 2;
  return [
    place(
      box,
      "base",
      0,
      PEW_SEAT_HEIGHT / 2,
      0,
      [width, PEW_SEAT_HEIGHT, depth],
      FURNITURE_COLORS.wood,
    ),
    place(
      box,
      "back",
      0,
      PEW_SEAT_HEIGHT + backHeight / 2,
      -(box.halfDepth - BACK_THICKNESS / 2),
      [width, backHeight, BACK_THICKNESS],
      FURNITURE_COLORS.woodDark,
    ),
  ];
}

/** A tall board: a grey body with a colored front face on its local +z side. */
function boardParts(box: FurnitureBox, frontColor: string): FurniturePart[] {
  const width = box.halfWidth * 2;
  return [
    place(
      box,
      "body",
      0,
      BOARD_HEIGHT / 2,
      0,
      [width, BOARD_HEIGHT, box.halfDepth * 2],
      FURNITURE_COLORS.boardBack,
    ),
    place(
      box,
      "front",
      0,
      BOARD_HEIGHT * 0.6,
      box.halfDepth + BOARD_PANEL_THICKNESS / 2,
      [width - 0.3, BOARD_HEIGHT * 0.6, BOARD_PANEL_THICKNESS],
      frontColor,
    ),
  ];
}

function standParts(): FurniturePart[] {
  const stand = CANDLE_STAND;
  const parts = [
    place(
      stand,
      "table",
      0,
      STAND_HEIGHT / 2,
      0,
      [stand.halfWidth * 2, STAND_HEIGHT, stand.halfDepth * 2],
      FURNITURE_COLORS.stand,
    ),
  ];
  CANDLE_SLOTS.forEach((slot, index) => {
    const { u, v } = candleSlotLocal(index);
    parts.push(
      place(
        stand,
        slot.id,
        u,
        STAND_HEIGHT + SLOT_HOLDER_HEIGHT / 2,
        v,
        [SLOT_HOLDER_SIZE, SLOT_HOLDER_HEIGHT, SLOT_HOLDER_SIZE],
        FURNITURE_COLORS.slotHolder,
      ),
    );
  });
  return parts;
}

export const FURNITURE_PARTS: readonly FurniturePart[] = [
  ...PEWS.flatMap((pew) => seatParts(pew, PEW_BACK_HEIGHT)),
  ...BENCHES.flatMap((bench) => seatParts(bench, BENCH_BACK_HEIGHT)),
  ...standParts(),
  ...boardParts(PRAYER_WALL, FURNITURE_COLORS.prayerFront),
  ...boardParts(WELCOME_BOARD, FURNITURE_COLORS.welcomeFront),
];

function colliderHeight(box: FurnitureBox): number {
  if (box.id.startsWith("pew:")) return PEW_COLLIDER_HEIGHT;
  if (box.id.startsWith("bench:")) return BENCH_COLLIDER_HEIGHT;
  if (box.id.startsWith("stand:")) return STAND_COLLIDER_HEIGHT;
  return BOARD_COLLIDER_HEIGHT;
}

/** One cuboid per footprint. Slots sit on the stand, so they add none. */
export const FURNITURE_COLLIDERS: readonly FurnitureCollider[] = FURNITURE_FOOTPRINTS.map((box) => {
  const height = colliderHeight(box);
  return {
    key: box.id,
    position: [box.x, height / 2, box.z],
    rotY: box.rotY,
    halfExtents: [box.halfWidth, height / 2, box.halfDepth],
  };
});

const PLACEMENTS: Record<PropType, readonly FurnitureBox[]> = {
  pew: PEWS,
  bench: BENCHES,
  "candle-stand": [CANDLE_STAND],
  "welcome-board": [WELCOME_BOARD],
  "prayer-wall": [PRAYER_WALL],
};

/** Where each copy of a prop's model stands: the shared footprints (invariant 4). */
export function propPlacements(type: PropType): readonly FurnitureBox[] {
  return PLACEMENTS[type];
}

const PARTS_BY_PROP = new Map<PropType, FurniturePart[]>();
for (const part of FURNITURE_PARTS) {
  const list = PARTS_BY_PROP.get(part.prop);
  if (list) list.push(part);
  else PARTS_BY_PROP.set(part.prop, [part]);
}

/** The grey-box parts of one prop type. */
export function partsOfProp(type: PropType): readonly FurniturePart[] {
  return PARTS_BY_PROP.get(type) ?? [];
}
