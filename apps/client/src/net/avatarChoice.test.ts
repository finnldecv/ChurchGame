import { describe, expect, it, vi } from "vitest";
import { AVATAR_STORAGE_KEY, DEFAULT_AVATAR } from "@church/shared";
import { clearSavedAvatar, readSavedAvatar, saveAvatar } from "./avatarChoice";

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(AVATAR_STORAGE_KEY, initial);
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const throwing = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("quota");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

const stored = (value: unknown) => fakeStorage(JSON.stringify(value));

describe("avatarChoice", () => {
  it("defaults when nothing is stored or storage is unavailable", () => {
    expect(readSavedAvatar(fakeStorage())).toEqual(DEFAULT_AVATAR);
    expect(readSavedAvatar(undefined)).toEqual(DEFAULT_AVATAR);
  });

  it("round-trips a valid choice", () => {
    const storage = fakeStorage();
    saveAvatar({ bodyPreset: "child", outfitColor: "forest" }, storage);
    expect(JSON.parse(storage.data.get(AVATAR_STORAGE_KEY)!)).toEqual({
      v: 1,
      bodyPreset: "child",
      outfitColor: "forest",
    });
    expect(readSavedAvatar(storage)).toEqual({ bodyPreset: "child", outfitColor: "forest" });
  });

  it("defaults on a wrong version, bad JSON or the wrong shape", () => {
    expect(readSavedAvatar(stored({ v: 2, bodyPreset: "child", outfitColor: "forest" }))).toEqual(
      DEFAULT_AVATAR,
    );
    expect(readSavedAvatar(fakeStorage("not json {"))).toEqual(DEFAULT_AVATAR);
    expect(readSavedAvatar(fakeStorage("42"))).toEqual(DEFAULT_AVATAR);
    expect(readSavedAvatar(fakeStorage("null"))).toEqual(DEFAULT_AVATAR);
    expect(readSavedAvatar(stored({ bodyPreset: "child" }))).toEqual(DEFAULT_AVATAR);
  });

  it("keeps a valid body when the color is stale, and the other way round", () => {
    expect(readSavedAvatar(stored({ v: 1, bodyPreset: "child", outfitColor: "neon" }))).toEqual({
      bodyPreset: "child",
      outfitColor: DEFAULT_AVATAR.outfitColor,
    });
    expect(readSavedAvatar(stored({ v: 1, bodyPreset: "giant", outfitColor: "forest" }))).toEqual({
      bodyPreset: DEFAULT_AVATAR.bodyPreset,
      outfitColor: "forest",
    });
    expect(readSavedAvatar(stored({ v: 1, bodyPreset: 3 }))).toEqual(DEFAULT_AVATAR);
  });

  it("ignores extra properties and does not save them", () => {
    const storage = stored({ v: 1, bodyPreset: "woman", outfitColor: "plum", extra: "x" });
    expect(readSavedAvatar(storage)).toEqual({ bodyPreset: "woman", outfitColor: "plum" });
  });

  it("clears the saved choice", () => {
    const storage = fakeStorage();
    saveAvatar({ bodyPreset: "child", outfitColor: "forest" }, storage);
    clearSavedAvatar(storage);
    expect(readSavedAvatar(storage)).toEqual(DEFAULT_AVATAR);
  });

  it("never throws when storage throws; a failed save warns once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(readSavedAvatar(throwing)).toEqual(DEFAULT_AVATAR);
    expect(() => saveAvatar(DEFAULT_AVATAR, throwing)).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(() => clearSavedAvatar(throwing)).not.toThrow();
    warn.mockRestore();
  });
});
