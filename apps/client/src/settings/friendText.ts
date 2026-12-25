import type { FriendRequestResult } from "@church/shared";

// Every line the friends feature says (Spec 53). Fixed text, never user input.

export const FRIEND_REQUEST_SENT_TEXT = "Friend request sent.";

const REQUEST_FAILED_TEXT: Record<NonNullable<FriendRequestResult["reason"]>, string> = {
  not_member: "Sign in to add friends.",
  target_not_member: "That player isn't signed in, so they can't be added.",
  not_found: "That player has left.",
  self: "That's you.",
  already: "You already sent a request, or you're already friends.",
  limit: "A friends list is full.",
  rate_limited: "Too many requests. Try again later.",
  unavailable: "Friends aren't available right now.",
};

export function friendRequestText({ ok, reason }: FriendRequestResult): string {
  return ok ? FRIEND_REQUEST_SENT_TEXT : REQUEST_FAILED_TEXT[reason ?? "unavailable"];
}

export const FRIENDS_UNAVAILABLE_TEXT = "Friends aren't available right now.";
export const HALL_FULL_TEXT = "That hall is full.";
export const FRIEND_LEFT_TEXT = "Your friend has left.";
export const ALREADY_HERE_TEXT = "You're already in that hall.";
export const HALL_FAILED_TEXT = "Couldn't join your friend. Please try again.";
