import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migrations applied.
describe.skipIf(!testDbEnabled)("Prisma profile store", () => {
  let scope: TestDbScope;

  beforeAll(async () => {
    scope = await openTestDb();
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  async function store() {
    const { createPrismaProfileStore } = await import("./profileStore");
    return createPrismaProfileStore();
  }

  const avatar = { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" };
  const next = { bodyPreset: "child", outfitColor: "sky", outfitStyle: "outfit-3" };

  it("answers an empty profile for an unknown user", async () => {
    const s = await store();
    expect(await s.find(scope.id("nobody"))).toEqual({
      displayName: null,
      avatar: null,
      unlockedItems: [],
    });
  });

  it("makes the user row when there is none, then updates in place", async () => {
    const s = await store();
    const id = scope.id("save");
    await s.save(id, "Ann", avatar);
    expect(await s.find(id)).toEqual({ displayName: "Ann", avatar, unlockedItems: [] });
    await scope.db.avatar.update({ where: { userId: id }, data: { unlockedItems: ["item-a"] } });
    await s.save(id, "Anna", next);
    expect(await s.find(id)).toEqual({
      displayName: "Anna",
      avatar: next,
      unlockedItems: ["item-a"],
    });
  });

  it("keeps one row however many save at once", async () => {
    const s = await store();
    const id = scope.id("race");
    await Promise.all(Array.from({ length: 10 }, () => s.save(id, "Ann", avatar)));
    expect(await scope.db.avatar.count({ where: { userId: id } })).toBe(1);
  });

  it("adds unlocked items once, however many add at once", async () => {
    const s = await store();
    const id = scope.id("unlock");
    await s.addUnlockedItems(id, ["item-a"]); // no look saved yet: nothing to write to
    expect((await s.find(id)).unlockedItems).toEqual([]);
    await s.save(id, "Ann", avatar);
    await Promise.all(
      Array.from({ length: 10 }, () => s.addUnlockedItems(id, ["item-a", "item-b"])),
    );
    await s.addUnlockedItems(id, ["item-b", "item-c"]);
    expect((await s.find(id)).unlockedItems).toEqual(["item-a", "item-b", "item-c"]);
  });

  it("removes the avatar with its user", async () => {
    const s = await store();
    const id = scope.id("cascade");
    await s.save(id, "Ann", avatar);
    await scope.db.user.delete({ where: { id } });
    expect(await scope.db.avatar.count({ where: { userId: id } })).toBe(0);
  });
});
