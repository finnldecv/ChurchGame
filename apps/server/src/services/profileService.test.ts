import { describe, expect, it } from "vitest";
import { DEFAULT_AVATAR, type Avatar } from "@church/shared";
import { createProfileService } from "./profileService";
import { createMemoryProfileStore } from "./profileStore";

const avatar: Avatar = { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" };

function setup() {
  const store = createMemoryProfileStore();
  return { store, profiles: createProfileService({ store }) };
}

describe("profile service", () => {
  it("answers an empty profile for someone who never joined", async () => {
    const { profiles } = setup();
    expect(await profiles.read("u1")).toEqual({
      displayName: null,
      avatar: null,
      unlockedItems: [],
    });
  });

  it("saves the name and look, and a later save replaces them", async () => {
    const { profiles } = setup();
    await profiles.save("u1", "Ann", DEFAULT_AVATAR);
    await profiles.save("u1", "Anna", avatar);
    expect(await profiles.read("u1")).toEqual({
      displayName: "Anna",
      avatar,
      unlockedItems: [],
    });
  });

  it("keeps unlocked items when the look is saved again", async () => {
    const { store, profiles } = setup();
    await profiles.save("u1", "Ann", avatar);
    await store.addUnlockedItems("u1", ["item-a"]);
    await profiles.save("u1", "Ann", DEFAULT_AVATAR);
    expect((await profiles.read("u1"))?.unlockedItems).toEqual(["item-a"]);
  });

  it("reads a stored id that no longer exists as the default", async () => {
    const { store, profiles } = setup();
    await store.save("u1", "Ann", { ...avatar, outfitColor: "neon" });
    expect((await profiles.read("u1"))?.avatar).toEqual({
      ...avatar,
      outfitColor: DEFAULT_AVATAR.outfitColor,
    });
  });

  it("saves nothing and reads null without a database", async () => {
    const { store, profiles } = setup();
    store.offline = true;
    await profiles.save("u1", "Ann", avatar);
    expect(await profiles.read("u1")).toBeNull();
    store.offline = false;
    expect((await profiles.read("u1"))?.displayName).toBeNull();
  });
});
