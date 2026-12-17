import { seatById } from "@church/shared";

/** The part of the room state the service writes. `ChurchState` fits it. */
export interface SeatStateLike {
  seats: {
    has(seatId: string): boolean;
    get(seatId: string): string | undefined;
    set(seatId: string, sessionId: string): unknown;
    delete(seatId: string): unknown;
    clear(): void;
    forEach(callback: (sessionId: string, seatId: string) => void): void;
  };
  players: {
    get(sessionId: string): { seatId: string } | undefined;
    forEach(callback: (player: { seatId: string }) => void): void;
  };
}

export interface SeatService {
  /** Gives the seat to the session. False (and nothing changes) if the seat is unknown or taken, the session has no player, or it already holds a seat. */
  occupy(seatId: string, sessionId: string): boolean;
  /** Frees whatever the session holds. Returns the seat id it freed, or "" when it held none. Safe after the player is gone. */
  release(sessionId: string): string;
  /** The seat the session holds, or "". */
  seatOf(sessionId: string): string;
  isOccupied(seatId: string): boolean;
  /** Frees every seat. For the room's disposal. */
  clear(): void;
}

/**
 * The only writer of `state.seats` and `Player.seatId` (Spec 23, one writer), so the two cannot
 * disagree. A room is single threaded and every method here is synchronous, so a check and the
 * write that follows it cannot be interleaved with another message: two sessions cannot take one
 * seat.
 */
export function createSeatService(state: SeatStateLike): SeatService {
  return {
    occupy(seatId, sessionId) {
      const player = state.players.get(sessionId);
      if (!player || !seatById(seatId)) return false;
      if (player.seatId !== "" || state.seats.has(seatId)) return false;
      state.seats.set(seatId, sessionId);
      player.seatId = seatId;
      return true;
    },

    release(sessionId) {
      const player = state.players.get(sessionId);
      const held = player?.seatId ?? "";
      if (player) player.seatId = "";
      // Also sweep the map for this session, so a seat can never outlive its player.
      const owned: string[] = [];
      state.seats.forEach((owner, seatId) => {
        if (owner === sessionId) owned.push(seatId);
      });
      for (const seatId of owned) state.seats.delete(seatId);
      return held !== "" ? held : (owned[0] ?? "");
    },

    seatOf(sessionId) {
      return state.players.get(sessionId)?.seatId ?? "";
    },

    isOccupied(seatId) {
      return state.seats.has(seatId);
    },

    clear() {
      state.seats.clear();
      state.players.forEach((player) => {
        player.seatId = "";
      });
    },
  };
}
