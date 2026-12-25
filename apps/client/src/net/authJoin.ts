import { INVALID_TOKEN_MESSAGE } from "@church/shared";

/** Where the join token comes from. */
export interface JoinIdentity {
  /** A fresh session token, or null to join as a guest. */
  accountToken(): Promise<string | null>;
  /** The stored guest token, or a new one. */
  guestToken(): Promise<string>;
  dropGuestToken(): void;
  /** Attaches the account on the server. */
  link(): Promise<void>;
}

/**
 * Joins with the right token, and tries once more when the server refuses it: an account may not
 * be linked yet, and a guest token may be old, tampered with or upgraded to an account.
 */
export async function joinWithIdentity<T>(
  join: (token: string) => Promise<T>,
  identity: JoinIdentity,
): Promise<T> {
  const account = await identity.accountToken();
  try {
    return await join(account ?? (await identity.guestToken()));
  } catch (error) {
    if (!(error instanceof Error && error.message === INVALID_TOKEN_MESSAGE)) throw error;
    if (account === null) {
      identity.dropGuestToken();
      return join(await identity.guestToken());
    }
    await identity.link();
    const again = await identity.accountToken();
    if (again === null) throw error;
    return join(again);
  }
}
