import { ACCOUNT_LINK_PATH, accountLinkResponseSchema } from "@church/shared";
import { request } from "./api";

/** A link that never answers must end, so the player is offered guest play. */
const LINK_TIMEOUT_MS = 10_000;

/** Attaches the signed-in account to this device's guest (or finds the existing one). */
export async function requestAccountLink(
  sessionToken: string,
  guestToken: string | null,
): Promise<void> {
  await request(ACCOUNT_LINK_PATH, accountLinkResponseSchema, {
    method: "POST",
    headers: { authorization: `Bearer ${sessionToken}`, "content-type": "application/json" },
    body: JSON.stringify(guestToken === null ? {} : { guestToken }),
    signal: AbortSignal.timeout(LINK_TIMEOUT_MS),
  });
}
