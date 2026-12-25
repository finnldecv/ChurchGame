import { authTokenSchema } from "@church/shared";
import { verifyGuestToken } from "./guestToken";
import { isBanned, type UserService } from "./userService";

/** A session token's account id, or null when the sign-in provider refuses it. Never throws. */
export type VerifyAccountToken = (token: string) => Promise<string | null>;

export type Identity =
  | { ok: true; userId: string; isAccount: boolean; banned: boolean }
  | { ok: false; reason: "invalid_token" | "account_unavailable" };

export interface IdentityService {
  /** Who a token belongs to (Spec 49). The one place that decides it. Never throws. */
  resolve(token: unknown): Promise<Identity>;
}

/** A database that does not answer must not hold up a join or a request for longer than this. */
const LOOKUP_TIMEOUT_MS = 2000;

interface Options {
  secret: string;
  users: UserService;
  /** Missing when accounts are not configured. */
  verifyAccountToken?: VerifyAccountToken;
  now?: () => number;
  timeoutMs?: number;
}

const INVALID: Identity = { ok: false, reason: "invalid_token" };
const UNAVAILABLE: Identity = { ok: false, reason: "account_unavailable" };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createIdentityService({
  secret,
  users,
  verifyAccountToken,
  now = Date.now,
  timeoutMs = LOOKUP_TIMEOUT_MS,
}: Options): IdentityService {
  function lookupFailed(error: unknown) {
    console.warn(`user lookup failed (${error instanceof Error ? error.name : "error"})`);
  }

  async function guest(guestId: string): Promise<Identity> {
    const asGuest = { ok: true, userId: guestId, isAccount: false, banned: false } as const;
    if (!users.available()) return asGuest;
    try {
      const user = await withTimeout(users.findById(guestId), timeoutMs);
      // Upgraded: a copied or left-behind guest token must not open the account.
      if (user && user.authProviderId !== null) return INVALID;
      return user && isBanned(user, now()) ? { ...asGuest, banned: true } : asGuest;
    } catch (error) {
      // Guest play never depends on the database (invariant 6).
      lookupFailed(error);
      return asGuest;
    }
  }

  async function account(token: string): Promise<Identity> {
    const authId = await verifyAccountToken?.(token);
    if (!authId) return INVALID;
    if (!users.available()) return UNAVAILABLE;
    try {
      const user = await withTimeout(users.findByAuthId(authId), timeoutMs);
      // No row yet: the client links first (`POST /api/account/link`), then tries again.
      if (!user) return INVALID;
      return { ok: true, userId: user.id, isAccount: true, banned: isBanned(user, now()) };
    } catch (error) {
      lookupFailed(error);
      return UNAVAILABLE;
    }
  }

  return {
    async resolve(token) {
      const parsed = authTokenSchema.safeParse(token);
      if (!parsed.success) return INVALID;
      // A guest token has two parts (Spec 10), a session token (JWT) three.
      if (parsed.data.split(".").length !== 2) return account(parsed.data);
      const verified = verifyGuestToken(parsed.data, secret, now());
      return verified ? guest(verified.guestId) : INVALID;
    },
  };
}
