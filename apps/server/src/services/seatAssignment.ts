import { SEAT_RELEASE_DISTANCE, SEAT_REACH, type AnimationName, type Seat } from "@church/shared";

// Pure seat rules (Spec 23). No room, no state: the room passes in what it knows.

export type SeatAssignment =
  { ok: true; seat: Seat } | { ok: false; reason: "full" | "too_far" | "unknown" };

/** Two distances closer than this are a tie (the player stands between two seats). */
const TIE_EPSILON = 1e-9;

/**
 * Picks the free seat nearest to the player on the ground plane. Ties go to the lowest index.
 * - No seats at all: `unknown`.
 * - Every seat taken: `full`.
 * - The nearest free seat is farther than `reach`: `too_far`. (A nearer seat that is taken does
 *   not count: the player is told to come closer to the free ones.)
 */
export function assignSeat(
  player: { x: number; z: number },
  seats: readonly Seat[],
  isTaken: (seatId: string) => boolean,
  reach: number = SEAT_REACH,
): SeatAssignment {
  if (seats.length === 0) return { ok: false, reason: "unknown" };
  let best: Seat | undefined;
  let bestDistance = Infinity;
  for (const seat of seats) {
    if (isTaken(seat.id)) continue;
    const distance = Math.hypot(seat.x - player.x, seat.z - player.z);
    // Strictly nearer than the best by more than the epsilon, so an exact tie keeps the lower index.
    if (distance < bestDistance - TIE_EPSILON) {
      best = seat;
      bestDistance = distance;
    }
  }
  if (!best) return { ok: false, reason: "full" };
  if (bestDistance > reach) return { ok: false, reason: "too_far" };
  return { ok: true, seat: best };
}

/**
 * Whether an accepted `move` frees the sitter's seat: the avatar is not idle, or is at least
 * `distance` from the seat on the ground plane. Below that, physics settling and tiny corrections
 * do not stand a player up. Rejected moves never reach this.
 */
export function shouldReleaseOnMove(
  seat: Pick<Seat, "x" | "z">,
  accepted: { x: number; z: number },
  anim: AnimationName,
  distance: number = SEAT_RELEASE_DISTANCE,
): boolean {
  if (anim !== "idle") return true;
  return Math.hypot(accepted.x - seat.x, accepted.z - seat.z) >= distance;
}
