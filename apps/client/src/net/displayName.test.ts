import { describe, expect, it } from "vitest";
import { DISPLAY_NAME_STORAGE_KEY } from "@church/shared";
import { getStoredName, storeName } from "./displayName";

function fakeStorage(initial?: string) {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(DISPLAY_NAME_STORAGE_KEY, initial);
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

describe("remembered display name", () => {
  it("is null when missing", () => {
    expect(getStoredName(fakeStorage())).toBeNull();
  });

  it("returns a valid stored name, normalized", () => {
    expect(getStoredName(fakeStorage("  Mai   Anh "))).toBe("Mai Anh");
  });

  it("ignores invalid stored values", () => {
    expect(getStoredName(fakeStorage("<b>x</b>"))).toBeNull();
    expect(getStoredName(fakeStorage("a"))).toBeNull();
    expect(getStoredName(fakeStorage("x".repeat(21)))).toBeNull();
  });

  it("is null when storage throws", () => {
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(getStoredName(throwing)).toBeNull();
  });

  it("stores only valid names", () => {
    const storage = fakeStorage();
    storeName("<b>x</b>", storage);
    expect(storage.map.size).toBe(0);
    storeName(" Mai  Anh", storage);
    expect(storage.map.get(DISPLAY_NAME_STORAGE_KEY)).toBe("Mai Anh");
  });
});
