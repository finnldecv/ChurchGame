import { GUEST_TOKEN_STORAGE_KEY, guestTokenSchema } from "@church/shared";

type TokenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): TokenStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // storage blocked (privacy settings)
  }
}

/** The stored token, or null if missing, corrupt or storage is unavailable. */
export function getStoredToken(
  storage: TokenStorage | undefined = defaultStorage(),
): string | null {
  try {
    const parsed = guestTokenSchema.safeParse(storage?.getItem(GUEST_TOKEN_STORAGE_KEY));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function storeToken(
  token: string,
  storage: TokenStorage | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(GUEST_TOKEN_STORAGE_KEY, token);
  } catch {
    // Storage full or blocked: the token only lasts for this visit.
  }
}

export function clearToken(storage: TokenStorage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(GUEST_TOKEN_STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}
