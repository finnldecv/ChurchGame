import { describe, expect, it, vi } from "vitest";
import { DEFAULT_AVATAR, type Unlock } from "@church/shared";
import { createMemoryProfileStore } from "./profileStore";
import { createMemoryProgressStore } from "./progressStore";
import { createUnlockService } from "./unlockService";

const TEST: readonly Unlock[] = [
  { itemId: "outfit-3", kind: "outfitStyle", badgeId: "streak-7" },
  { itemId: "classic", kind: "candleStyle", badgeId: "candles-10" },
];

function setup(list: readonly Unlock[] = TEST) {
  const progress = createMemoryProgressStore();
  const profiles = createMemoryProfileStore();
  const service = createUnlockService({ progress, profiles, unlocks: list });
  const stored = async () => (await profiles.find("u")).unlockedItems;
  return { progress, profiles, service, stored };
}

describe("unlock service", () => {
  it("allows a free item without asking the database", async () => {
    const { progress, profiles, service } = setup();
    progress.failAll = profiles.failAll = true;
    expect(await service.allows("u", "outfitStyle", "outfit-1")).toBe(true);
  });

  it("refuses a locked item until its badge is held", async () => {
    const { progress, service } = setup();
    expect(await service.allows("u", "outfitStyle", "outfit-3")).toBe(false);
    await progress.addBadges("u", ["streak-7"], 0);
    expect(await service.allows("u", "outfitStyle", "outfit-3")).toBe(true);
    expect(await service.allows("u", "candleStyle", "classic")).toBe(false);
  });

  it("counts a locked item as locked without a database, or when it fails", async () => {
    const { progress, profiles, service } = setup();
    await progress.addBadges("u", ["streak-7"], 0);
    progress.offline = true;
    expect(await service.allows("u", "outfitStyle", "outfit-3")).toBe(false);
    progress.offline = false;
    progress.failAll = true;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await service.allows("u", "outfitStyle", "outfit-3")).toBe(false);
    expect(profiles.failAll).toBe(false);
  });

  it("saves the items of held badges once, also for a reward added after the badge", async () => {
    const { progress, profiles, service, stored } = setup();
    await profiles.save("u", "Ann", DEFAULT_AVATAR);
    await progress.addBadges("u", ["streak-7"], 0);
    expect(await service.grant("u")).toEqual(["outfit-3"]);
    expect(await service.grant("u")).toEqual(["outfit-3"]);
    expect(await stored()).toEqual(["outfit-3"]);
  });

  it("never removes an item, whatever the list says now", async () => {
    const { profiles, service, stored } = setup([]);
    await profiles.save("u", "Ann", DEFAULT_AVATAR);
    await profiles.addUnlockedItems("u", ["from-an-older-list"]);
    expect(await service.grant("u")).toEqual(["from-an-older-list"]);
    expect(await stored()).toEqual(["from-an-older-list"]);
  });

  it("answers from the badges before any look is saved", async () => {
    const { progress, service, stored } = setup();
    await progress.addBadges("u", ["streak-7"], 0);
    expect(await service.grant("u")).toEqual(["outfit-3"]);
    expect(await stored()).toEqual([]);
  });

  it("gives nothing without a database", async () => {
    const { progress, service } = setup();
    progress.offline = true;
    expect(await service.grant("u")).toEqual([]);
  });

  it("ships an empty list", async () => {
    const progress = createMemoryProgressStore();
    const service = createUnlockService({ progress, profiles: createMemoryProfileStore() });
    await progress.addBadges("u", ["streak-7", "candles-10"], 0);
    expect(await service.grant("u")).toEqual([]);
    expect(await service.allows("u", "outfitStyle", "outfit-3")).toBe(true);
  });
});
