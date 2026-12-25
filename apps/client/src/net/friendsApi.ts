import {
  FRIENDS_PATH,
  friendAcceptPath,
  friendAcceptResponseSchema,
  friendHallPath,
  friendHallResponseSchema,
  friendPath,
  friendRemoveResponseSchema,
  friendsResponseSchema,
  type FriendHall,
  type FriendItem,
} from "@church/shared";
import type { z } from "zod";
import { FRIENDS_UNAVAILABLE_TEXT } from "../settings/friendText";
import { useFriendStore } from "../stores/friendStore";
import { ApiError, request } from "./api";
import { authSession } from "./authSession";

// The only code that calls the friends REST API (invariant 5). Friends are for accounts, so every
// call is made with a fresh session token.

const TIMEOUT_MS = 10_000;

async function call<T>(path: string, schema: z.ZodType<T>, method: string): Promise<T> {
  const token = await authSession.freshAccountToken();
  if (!token) throw new ApiError("UNAUTHORIZED", FRIENDS_UNAVAILABLE_TEXT, 401);
  return request(path, schema, {
    method,
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function listFriends(): Promise<FriendItem[]> {
  return (await call(FRIENDS_PATH, friendsResponseSchema, "GET")).data.items;
}

export async function requestFriendHall(id: string): Promise<FriendHall> {
  return (await call(friendHallPath(id), friendHallResponseSchema, "POST")).data;
}

interface Deps {
  signedIn?: () => boolean;
  list?: () => Promise<FriendItem[]>;
}

// Only the newest request may answer.
let latest = 0;

/**
 * Reads the friends list into the store: when the panel opens, on "Refresh", after a change and on
 * entering a hall. Never on a timer. A guest has none. Never throws.
 */
export async function refreshFriends({
  signedIn = authSession.usesAccount,
  list = listFriends,
}: Deps = {}): Promise<void> {
  const mine = ++latest;
  if (!signedIn()) {
    useFriendStore.getState().reset();
    return;
  }
  useFriendStore.setState({ status: "loading" });
  // A reset (sign-out) also makes this request stale.
  const stale = () => mine !== latest || useFriendStore.getState().status !== "loading";
  try {
    const items = await list();
    if (!stale()) useFriendStore.setState({ status: "ready", items });
  } catch (error) {
    console.warn("friends not loaded", error);
    if (!stale()) useFriendStore.setState({ status: "error", items: [] });
  }
}

function setBusy(id: string, busy: boolean) {
  const busyIds = new Set(useFriendStore.getState().busyIds);
  if (busy) busyIds.add(id);
  else busyIds.delete(id);
  useFriendStore.setState({ busyIds });
}

/** Runs one change to a row and reads the list again, whether or not it went through. */
export async function changeFriend(
  id: string,
  change: () => Promise<unknown>,
  reload: () => Promise<void> = refreshFriends,
): Promise<void> {
  if (useFriendStore.getState().busyIds.has(id)) return;
  setBusy(id, true);
  useFriendStore.setState({ actionError: undefined });
  try {
    await change();
  } catch (error) {
    console.warn("friend not changed", error);
    const message = error instanceof ApiError ? error.message : FRIENDS_UNAVAILABLE_TEXT;
    useFriendStore.setState({ actionError: message });
  }
  await reload();
  setBusy(id, false);
}

export function acceptFriend(id: string): Promise<void> {
  return changeFriend(id, () => call(friendAcceptPath(id), friendAcceptResponseSchema, "POST"));
}

/** Decline, cancel or remove. */
export function removeFriend(id: string): Promise<void> {
  return changeFriend(id, () => call(friendPath(id), friendRemoveResponseSchema, "DELETE"));
}
