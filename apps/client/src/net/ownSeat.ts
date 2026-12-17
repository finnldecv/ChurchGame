import { Callbacks, type Room } from "@colyseus/sdk";
import { seatById } from "@church/shared";
import { usePlayerStore } from "../stores/playerStore";

interface SeatPlayer {
  seatId: string;
}

/** Reads a state `seatId`: a known seat id, or "" for anything else. */
export function readSeatId(value: unknown): string {
  return typeof value === "string" && seatById(value) ? value : "";
}

/**
 * Mirrors our own `Player.seatId` from the room state into `playerStore.seatId`. Nothing is set
 * optimistically: the server picks and grants the seat, so we follow the same path as everyone
 * else. Returns a function that stops the mirror and clears the store.
 */
export function startOwnSeat(room: Room): () => void {
  const player = (
    room.state as { players?: { get(id: string): SeatPlayer | undefined } } | undefined
  )?.players?.get(room.sessionId);
  const set = usePlayerStore.getState().setSeatId;
  if (!player) {
    set("");
    return () => undefined;
  }
  set(readSeatId(player.seatId));
  const stop = Callbacks.get(room).onChange(player as never, () => set(readSeatId(player.seatId)));
  return () => {
    stop();
    set("");
  };
}
