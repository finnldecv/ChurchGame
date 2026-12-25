// The only code that sends a friend request (invariant 5). `connection.ts` points it at the joined
// room; the People panel calls `sendFriendRequest`. The payload is a session id, nothing else.

let active: ((targetId: string) => void) | undefined;

export function setFriendRequestSend(send: ((targetId: string) => void) | undefined): void {
  active = send;
}

/** Sends a request. False (nothing sent) when not joined. */
export function sendFriendRequest(targetId: string): boolean {
  if (!active) return false;
  active(targetId);
  return true;
}
