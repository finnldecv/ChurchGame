import type { SpawnPosition } from "../stores/playerStore";

interface PlayersLike {
  get(key: string): unknown;
}

/**
 * The server-assigned position of the player with this session id, read from the room state.
 * Null while the state, the players map or this player's entry has not arrived yet.
 */
export function readOwnSpawn(state: unknown, sessionId: string): SpawnPosition | null {
  const players = (state as { players?: PlayersLike } | null | undefined)?.players;
  if (!players || typeof players.get !== "function") return null;
  const player = players.get(sessionId) as Partial<SpawnPosition> | undefined;
  if (!player) return null;
  const { x, y, z } = player;
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  return { x: x as number, y: y as number, z: z as number };
}
