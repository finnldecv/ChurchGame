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
    saveAvatar({ bodyPreset: "child", outfitColor: "forest", outfitStyle: "outfit-3" }, storage);
    expect(JSON.parse(storage.data.get(AVATAR_STORAGE_KEY)!)).toEqual({
      v: 1,
      bodyPreset: "child",
      outfitColor: "forest",
      outfitStyle: "outfit-3",
    });
    expect(readSavedAvatar(storage)).toEqual({
      bodyPreset: "child",
      outfitColor: "forest",
      outfitStyle: "outfit-3",
    });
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
      outfitStyle: DEFAULT_AVATAR.outfitStyle,
    });
    expect(readSavedAvatar(stored({ v: 1, bodyPreset: "giant", outfitColor: "forest" }))).toEqual({
      bodyPreset: DEFAULT_AVATAR.bodyPreset,
      outfitColor: "forest",
      outfitStyle: DEFAULT_AVATAR.outfitStyle,
    });
    expect(readSavedAvatar(stored({ v: 1, bodyPreset: 3 }))).toEqual(DEFAULT_AVATAR);
  });

  it("ignores extra properties and does not save them", () => {
    const storage = stored({ v: 1, bodyPreset: "woman", outfitColor: "plum", extra: "x" });
    expect(readSavedAvatar(storage)).toEqual({
      bodyPreset: "woman",
      outfitColor: "plum",
      outfitStyle: DEFAULT_AVATAR.outfitStyle,
    });
  });

  it("keeps body and color when an old record has no outfitStyle (no version bump)", () => {
    expect(readSavedAvatar(stored({ v: 1, bodyPreset: "child", outfitColor: "forest" }))).toEqual({
      bodyPreset: "child",
      outfitColor: "forest",
      outfitStyle: DEFAULT_AVATAR.outfitStyle,
    });
  });

  it("takes the default style for a bad style value and keeps the rest", () => {
    for (const bad of ["robe", 7, null, ""]) {
      expect(
        readSavedAvatar(
          stored({ v: 1, bodyPreset: "woman", outfitColor: "sky", outfitStyle: bad }),
        ),
      ).toEqual({
        bodyPreset: "woman",
        outfitColor: "sky",
        outfitStyle: DEFAULT_AVATAR.outfitStyle,
      });
    }
  });

  it("keeps a valid style when the other fields are stale", () => {
    expect(
      readSavedAvatar(stored({ v: 1, bodyPreset: "x", outfitColor: "y", outfitStyle: "outfit-2" })),
    ).toEqual({
      bodyPreset: DEFAULT_AVATAR.bodyPreset,
      outfitColor: DEFAULT_AVATAR.outfitColor,
      outfitStyle: "outfit-2",
    });
  });

  it("clears the saved choice", () => {
    const storage = fakeStorage();
    saveAvatar({ ...DEFAULT_AVATAR, bodyPreset: "child" }, storage);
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
