// The only code that sends `sit` and `stand` (invariant 5). `connection.ts` points it at the
// joined room; `ui/` and `game/` call `sendSit` and `sendStand`. The server validates, limits and
// decides: nothing is applied here, and a seat is never named (only the pew or bench).

interface SeatSend {
  sit: (furnitureId: string) => void;
  stand: () => void;
}

let active: SeatSend | undefined;

export function setSeatSend(send: SeatSend | undefined): void {
  active = send;
}

/** Asks the server to seat us in a free seat of this pew or bench. False if not joined. */
export function sendSit(furnitureId: string): boolean {
  if (!active) return false;
  active.sit(furnitureId);
  return true;
}

/** Asks the server to stand us up at the seat's exit point. False if not joined. */
export function sendStand(): boolean {
  if (!active) return false;
  active.stand();
  return true;
}
