import { SEAT_EXIT_DISTANCE } from "./constants";
import { BENCHES, PEWS, SEAT_SURFACE_HEIGHT, SEAT_WIDTH, type FurnitureBox } from "./furniture";
import type { AreaId } from "./world";

// Seats (Spec 23): one definition for the client (drawing, holding the body) and the server
// (assigning, freeing). A seat belongs to a pew or a bench from `furniture.ts`.

export interface Seat {
  /** `seat:<furnitureId>:<n>`, n from 0 along the furniture's local x axis. Stable. */
  id: string;
  furnitureId: string;
  /** Where the seated avatar's feet are: on the seat surface. */
  x: number;
  y: number;
  z: number;
  /** The way the seated avatar faces (the furniture's front). */
  rotY: number;
  /** Where `stand` puts the player: `SEAT_EXIT_DISTANCE` in front of the seat, on the floor. */
  exitX: number;
  exitZ: number;
  area: AreaId;
}

export function seatId(furnitureId: string, index: number): string {
  return `seat:${furnitureId}:${index}`;
}

function seatsOf(box: FurnitureBox, count: number): Seat[] {
  const cos = Math.cos(box.rotY);
  const sin = Math.sin(box.rotY);
  // The front of the furniture, the way a seated person looks.
  const frontX = sin;
  const frontZ = cos;
  const seats: Seat[] = [];
  for (let i = 0; i < count; i++) {
    // Offset along the furniture's width, centered. The same rotation three.js applies to a mesh.
    const u = (i - (count - 1) / 2) * SEAT_WIDTH;
    const x = box.x + u * cos;
    const z = box.z - u * sin;
    seats.push({
      id: seatId(box.id, i),
      furnitureId: box.id,
      x,
      y: SEAT_SURFACE_HEIGHT,
      z,
      rotY: box.rotY,
      exitX: x + frontX * SEAT_EXIT_DISTANCE,
      exitZ: z + frontZ * SEAT_EXIT_DISTANCE,
      area: box.area,
    });
  }
  return seats;
}

/** A pew's or bench's seat count follows its width, so the two cannot disagree. */
function seatCountOf(box: FurnitureBox): number {
  return Math.round((box.halfWidth * 2) / SEAT_WIDTH);
}

export const SEATS: readonly Seat[] = [...PEWS, ...BENCHES].flatMap((box) =>
  seatsOf(box, seatCountOf(box)),
);

const BY_FURNITURE: ReadonlyMap<string, readonly Seat[]> = (() => {
  const map = new Map<string, Seat[]>();
  for (const seat of SEATS) {
    const list = map.get(seat.furnitureId);
    if (list) list.push(seat);
    else map.set(seat.furnitureId, [seat]);
  }
  return map;
})();

const BY_ID: ReadonlyMap<string, Seat> = new Map(SEATS.map((seat) => [seat.id, seat]));

const NO_SEATS: readonly Seat[] = [];

/** The seats of a pew or bench in order. Empty for any other id. */
export function seatsOfFurniture(furnitureId: string): readonly Seat[] {
  return BY_FURNITURE.get(furnitureId) ?? NO_SEATS;
}

export function seatById(id: string): Seat | undefined {
  return BY_ID.get(id);
}
