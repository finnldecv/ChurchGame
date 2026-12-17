import { Callbacks, type Room } from "@colyseus/sdk";
import { isEmoteName } from "@church/shared";
import { usePlayerStore } from "../stores/playerStore";

interface EmotePlayer {
  emote: string;
}

/** Reads a state `emote` string: a known name, or "" for anything else. */
export function readEmote(value: unknown): ReturnType<typeof usePlayerStore.getState>["emote"] {
  return isEmoteName(value) ? value : "";
}

/**
 * Mirrors our own `Player.emote` from the room state into `playerStore.emote`. Nothing is set
 * optimistically: the server decides, so the local avatar follows the same path as everyone else's.
 * Returns a function that stops the mirror and clears the store.
 */
export function startOwnEmote(room: Room): () => void {
  const player = (
    room.state as { players?: { get(id: string): EmotePlayer | undefined } } | undefined
  )?.players?.get(room.sessionId);
  const set = usePlayerStore.getState().setEmote;
  if (!player) {
    set("");
    return () => undefined;
  }
  set(readEmote(player.emote));
  const stop = Callbacks.get(room).onChange(player as never, () => set(readEmote(player.emote)));
  return () => {
    stop();
    set("");
  };
}
