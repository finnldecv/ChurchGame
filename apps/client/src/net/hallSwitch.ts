import { API_ERROR_CODE, type FriendHall } from "@church/shared";
import {
  ALREADY_HERE_TEXT,
  FRIEND_LEFT_TEXT,
  HALL_FAILED_TEXT,
  HALL_FULL_TEXT,
} from "../settings/friendText";
import { ApiError } from "./api";

interface Deps<R> {
  /** Asks the server where the friend is. */
  requestHall: () => Promise<FriendHall>;
  currentRoomId: string;
  /** Joins that room while the current one is still joined. */
  join: (roomId: string) => Promise<R>;
  /** The new room is ready: move to it and leave the old one. */
  adopt: (joined: R) => void;
}

/** What Colyseus and the hall route say about a join that cannot happen. */
function failureText(error: unknown): string {
  if (error instanceof ApiError) {
    return error.code === API_ERROR_CODE.notFound ? FRIEND_LEFT_TEXT : HALL_FAILED_TEXT;
  }
  const message = error instanceof Error ? error.message : "";
  // A full room is locked.
  if (/is locked|already full/.test(message)) return HALL_FULL_TEXT;
  if (/not found|has been disposed/.test(message)) return FRIEND_LEFT_TEXT;
  return HALL_FAILED_TEXT;
}

/**
 * Moves to a friend's hall (Spec 53): join first, leave the old room only once that worked, so a
 * failure never leaves the player outside. Returns the line to show, or null when we moved.
 */
export async function switchHall<R>({
  requestHall,
  currentRoomId,
  join,
  adopt,
}: Deps<R>): Promise<string | null> {
  try {
    const { roomId } = await requestHall();
    if (roomId === currentRoomId) return ALREADY_HERE_TEXT;
    adopt(await join(roomId));
    return null;
  } catch (error) {
    console.warn("could not join the friend's hall", error);
    return failureText(error);
  }
}
