import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR } from "./avatar";
import { avatarFromStored, profileResponseSchema } from "./profile";

const avatar = { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" };

describe("avatarFromStored", () => {
  it("keeps known ids", () => {
    expect(avatarFromStored(avatar)).toEqual(avatar);
  });

  it("replaces only the field whose id no longer exists", () => {
    expect(avatarFromStored({ ...avatar, outfitColor: "neon" })).toEqual({
      ...avatar,
      outfitColor: DEFAULT_AVATAR.outfitColor,
    });
    expect(avatarFromStored({ bodyPreset: "x", outfitColor: "x", outfitStyle: "x" })).toEqual(
      DEFAULT_AVATAR,
    );
  });
});

describe("profileResponseSchema", () => {
  const data = {
    displayName: "Ann",
    avatar,
    unlockedItems: [],
    isAccount: true,
    streak: 2,
    badges: [{ id: "streak-7", earnedAt: "2026-12-25T00:00:00.000Z" }],
  };

  it("takes a full profile and an empty one", () => {
    expect(profileResponseSchema.parse({ data }).data).toEqual(data);
    const empty = { ...data, displayName: null, avatar: null, isAccount: false };
    expect(profileResponseSchema.parse({ data: empty }).data).toEqual(empty);
  });

  it("reads a removed id as the default instead of failing", () => {
    const old = { ...data, avatar: { ...avatar, outfitStyle: "outfit-99" } };
    expect(profileResponseSchema.parse({ data: old }).data.avatar).toEqual({
      ...avatar,
      outfitStyle: DEFAULT_AVATAR.outfitStyle,
    });
  });

  it("refuses a body without the fields", () => {
    expect(profileResponseSchema.safeParse({ data: { displayName: "Ann" } }).success).toBe(false);
  });
});
