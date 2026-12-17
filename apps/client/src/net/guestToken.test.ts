import { describe, expect, it } from "vitest";
import { GUEST_TOKEN_MAX_LENGTH, GUEST_TOKEN_STORAGE_KEY } from "@church/shared";
import { clearToken, getStoredToken, storeToken } from "./guestToken";

function fakeStorage(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(GUEST_TOKEN_STORAGE_KEY, initial);
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("stored guest token", () => {
  it("is null when missing", () => {
    expect(getStoredToken(fakeStorage())).toBeNull();
  });

  it("is null when empty, oversized or storage throws", () => {
    expect(getStoredToken(fakeStorage(""))).toBeNull();
    expect(getStoredToken(fakeStorage("a".repeat(GUEST_TOKEN_MAX_LENGTH + 1)))).toBeNull();
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
      removeItem: () => {},
    };
    expect(getStoredToken(throwing)).toBeNull();
  });

  it("is null without any storage", () => {
    expect(getStoredToken(undefined)).toBeNull();
  });

  it("returns a valid stored value, and store and clear round-trip", () => {
    const storage = fakeStorage("abc.def");
    expect(getStoredToken(storage)).toBe("abc.def");
    storeToken("new.token", storage);
    expect(getStoredToken(storage)).toBe("new.token");
    clearToken(storage);
    expect(getStoredToken(storage)).toBeNull();
  });
});
