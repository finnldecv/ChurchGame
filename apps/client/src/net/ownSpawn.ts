import {
  DEFAULT_AVATAR,
  isBodyPresetId,
  isOutfitColorId,
  isOutfitStyleId,
  type Avatar,
} from "@church/shared";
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

/** A player's full pose as the server holds it. `y` is the feet height. */
export interface OwnPose extends SpawnPosition {
  rotY: number;
}

/** Like `readOwnSpawn`, plus the facing angle. Used to restore the place after a reconnect. */
export function readOwnPose(state: unknown, sessionId: string): OwnPose | null {
  const spawn = readOwnSpawn(state, sessionId);
  if (!spawn) return null;
  const players = (state as { players: PlayersLike }).players;
  const rotY = (players.get(sessionId) as { rotY?: number }).rotY;
  return { ...spawn, rotY: Number.isFinite(rotY) ? (rotY as number) : 0 };
}

/** The hall number from the room state, or undefined if missing or not a positive integer. */
export function readHall(state: unknown): number | undefined {
  const hall = (state as { hall?: unknown } | null | undefined)?.hall;
  return typeof hall === "number" && Number.isInteger(hall) && hall > 0 ? hall : undefined;
}

/**
 * The avatar the server holds for this session. Unknown or missing ids (a newer server) read as
 * the default look. Null while this player's entry has not arrived.
 */
export function readOwnAvatar(state: unknown, sessionId: string): Avatar | null {
  const players = (state as { players?: PlayersLike } | null | undefined)?.players;
  if (!players || typeof players.get !== "function") return null;
  const player = players.get(sessionId) as
    { bodyPreset?: unknown; outfitColor?: unknown; outfitStyle?: unknown } | undefined;
  if (!player) return null;
  return {
    bodyPreset: isBodyPresetId(player.bodyPreset) ? player.bodyPreset : DEFAULT_AVATAR.bodyPreset,
    outfitColor: isOutfitColorId(player.outfitColor)
      ? player.outfitColor
      : DEFAULT_AVATAR.outfitColor,
    outfitStyle: isOutfitStyleId(player.outfitStyle)
      ? player.outfitStyle
      : DEFAULT_AVATAR.outfitStyle,
  };
}
