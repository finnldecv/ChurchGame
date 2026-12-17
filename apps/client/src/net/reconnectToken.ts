// The SDK's reconnection token for the current room. sessionStorage, not localStorage: it
// survives a reload of this tab (so a quick reload can resume) but not a new tab or visit.
// It is short-lived on the server. Never store the guest token or the name here (invariant 9).
const KEY = "church.reconnectionToken";

type TokenStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): TokenStorage | undefined {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

export function getReconnectToken(
  storage: TokenStorage | undefined = defaultStorage(),
): string | null {
  try {
    const value = storage?.getItem(KEY);
    return typeof value === "string" && value.length > 0 && value.length <= 256 ? value : null;
  } catch {
    return null;
  }
}

export function storeReconnectToken(
  token: string,
  storage: TokenStorage | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(KEY, token);
  } catch {
    // Not available: a reload simply joins as a new player.
  }
}

export function clearReconnectToken(storage: TokenStorage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
