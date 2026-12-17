import {
  BENCHES,
  BENCH_REACH,
  BOARD_REACH,
  CANDLE_SLOTS,
  CANDLE_SLOT_REACH,
  PEWS,
  PEW_REACH,
  PRAYER_WALL,
  WELCOME_BOARD,
  type FurnitureBox,
} from "./furniture";
import type { AreaId } from "./world";

// Things a player can use (Spec 22). Pure data and math, no Three.js: the client decides what to
// offer, the server re-checks distance with `reach + INTERACT_SERVER_SLACK` (invariant 6).

export const INTERACTABLE_KINDS = [
  "seatGroup",
  "candleSlot",
  "prayerWall",
  "welcomeBoard",
] as const;

export type InteractableKind = (typeof INTERACTABLE_KINDS)[number];

export interface Interactable {
  id: string;
  kind: InteractableKind;
  x: number;
  z: number;
  rotY: number;
  halfWidth: number;
  halfDepth: number;
  /** The prompt shows while the distance to the box is at most this, in m. */
  reach: number;
  area: AreaId;
}

function from(box: FurnitureBox, kind: InteractableKind, reach: number): Interactable {
  return {
    id: box.id,
    kind,
    x: box.x,
    z: box.z,
    rotY: box.rotY,
    halfWidth: box.halfWidth,
    halfDepth: box.halfDepth,
    reach,
    area: box.area,
  };
}

export const INTERACTABLES: readonly Interactable[] = [
  ...PEWS.map((box) => from(box, "seatGroup", PEW_REACH)),
  ...BENCHES.map((box) => from(box, "seatGroup", BENCH_REACH)),
  ...CANDLE_SLOTS.map((box) => from(box, "candleSlot", CANDLE_SLOT_REACH)),
  from(PRAYER_WALL, "prayerWall", BOARD_REACH),
  from(WELCOME_BOARD, "welcomeBoard", BOARD_REACH),
];

const BY_ID: ReadonlyMap<string, Interactable> = new Map(INTERACTABLES.map((i) => [i.id, i]));

export function interactableById(id: string): Interactable | undefined {
  return BY_ID.get(id);
}

/**
 * Distance in m on the ground plane from a point (the player's feet) to the nearest point of the
 * interactable's rotated box. 0 inside it. Allocates nothing: it runs for every candidate on every
 * tick.
 */
export function distanceToInteractable(x: number, z: number, target: Interactable): number {
  const dx = x - target.x;
  const dz = z - target.z;
  const cos = Math.cos(target.rotY);
  const sin = Math.sin(target.rotY);
  // The inverse of the rotation three.js applies to a mesh with `rotation.y = rotY`.
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  const outsideX = Math.max(Math.abs(localX) - target.halfWidth, 0);
  const outsideZ = Math.max(Math.abs(localZ) - target.halfDepth, 0);
  return Math.hypot(outsideX, outsideZ);
}
