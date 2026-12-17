import { createHmac } from "node:crypto";

const KEY_LENGTH = 22;

/**
 * The public, stable pseudonym of a guest: 22 base64url characters of
 * HMAC-SHA256(secret, "userkey:" + guestId). The same guest always gets the same key (so a
 * saved block list survives rejoining), different guests differ, and the guest id cannot be
 * recovered from it. This is the only place a guest id becomes something other players see.
 */
export function deriveUserKey(guestId: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`userkey:${guestId}`)
    .digest("base64url")
    .slice(0, KEY_LENGTH);
}
