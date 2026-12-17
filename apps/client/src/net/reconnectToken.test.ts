import { describe, expect, it } from "vitest";
import { clearReconnectToken, getReconnectToken, storeReconnectToken } from "./reconnectToken";

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("reconnect token storage", () => {
  it("stores, reads and clears the token", () => {
    const storage = memoryStorage();
    expect(getReconnectToken(storage)).toBeNull();
    storeReconnectToken("room:abc", storage);
    expect(getReconnectToken(storage)).toBe("room:abc");
    clearReconnectToken(storage);
    expect(getReconnectToken(storage)).toBeNull();
  });

  it("ignores an oversized value", () => {
    const storage = memoryStorage();
    storage.setItem("church.reconnectionToken", "x".repeat(300));
    expect(getReconnectToken(storage)).toBeNull();
  });

  it("does not throw when storage is unavailable", () => {
    expect(getReconnectToken(undefined)).toBeNull();
    expect(() => storeReconnectToken("t", undefined)).not.toThrow();
    expect(() => clearReconnectToken(undefined)).not.toThrow();
  });
});
