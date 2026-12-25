import { z } from "zod";

/** `GET`, account only: the caller's friendships (Spec 53). */
export const FRIENDS_PATH = "/api/friends";
/** `DELETE`: decline, cancel or remove one. */
export const friendPath = (id: string) => `${FRIENDS_PATH}/${encodeURIComponent(id)}`;
/** `POST`: accept a request made to the caller. */
export const friendAcceptPath = (id: string) => `${friendPath(id)}/accept`;
/** `POST`: the room to join to be with that friend. */
export const friendHallPath = (id: string) => `${friendPath(id)}/hall`;

/** A friendship id in a route. */
export const friendshipIdSchema = z.uuid();

export const FRIENDSHIP_STATUSES = ["pending", "accepted"] as const;

export type FriendshipStatus = (typeof FRIENDSHIP_STATUSES)[number];

/** Why a friend request did not go through. One fixed client message per reason. */
export const FRIEND_FAILURES = [
  "not_member",
  "target_not_member",
  "not_found",
  "self",
  "already",
  "limit",
  "rate_limited",
  "unavailable",
] as const;

export type FriendFailure = (typeof FRIEND_FAILURES)[number];

/**
 * Client → server: "ask this player to be my friend". `targetId` is a session id; the server
 * turns it and the sender into account ids itself. The client never sends an account id.
 */
export const friendRequestMessageSchema = z
  .object({ targetId: z.string().min(1).max(64) })
  .strict();

export type FriendRequestMessage = z.infer<typeof friendRequestMessageSchema>;

/** Server → the sender only. `reason` is set when `ok` is false. */
export const friendRequestResultSchema = z.object({
  ok: z.boolean(),
  reason: z.enum(FRIEND_FAILURES).optional(),
});

export type FriendRequestResult = z.infer<typeof friendRequestResultSchema>;

/** One friendship as its owner sees it. No user ids, emails or room ids. */
export const friendItemSchema = z.object({
  /** The friendship's id. */
  id: z.string(),
  name: z.string(),
  userKey: z.string(),
  status: z.enum(FRIENDSHIP_STATUSES),
  /** A pending request made to the caller: they may accept it. */
  incoming: z.boolean(),
  /** Set only for an accepted friend who is in a hall and has no block with the caller. */
  hall: z.number().int().positive().optional(),
});

export type FriendItem = z.infer<typeof friendItemSchema>;

export const friendsResponseSchema = z.object({
  data: z.object({ items: z.array(friendItemSchema) }),
});

export const friendAcceptResponseSchema = z.object({
  data: z.object({ accepted: z.literal(true) }),
});

export const friendRemoveResponseSchema = z.object({
  data: z.object({ removed: z.literal(true) }),
});

export const friendHallResponseSchema = z.object({
  data: z.object({ roomId: z.string().min(1), hall: z.number().int().positive() }),
});

export type FriendHall = z.infer<typeof friendHallResponseSchema>["data"];
