import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaFriendStore, orderedPair } from "./friendStore";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

describe.skipIf(!testDbEnabled)("Prisma friend store", () => {
  let scope: TestDbScope;
  const store = createPrismaFriendStore();

  beforeAll(async () => {
    scope = await openTestDb();
    await scope.users("ann", "bob");
    await scope.db.user.update({ where: { id: scope.id("bob") }, data: { displayName: "Bob" } });
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  it("keeps one row per pair, names the other side, and goes with a deleted user", async () => {
    const ann = scope.id("ann");
    const bob = scope.id("bob");
    const row = await store.create({ ...orderedPair(bob, ann), requestedById: ann });
    expect(row).toMatchObject({ userLowId: ann, userHighId: bob, status: "pending" });
    expect(await store.create({ ...orderedPair(ann, bob), requestedById: bob })).toBeNull();

    await store.accept(row!.id);
    expect(await store.listFor(ann)).toEqual([
      { ...row, status: "accepted", otherId: bob, otherName: "Bob" },
    ]);
    expect((await store.listFor(bob))[0]).toMatchObject({ otherId: ann, otherName: null });

    await scope.db.user.delete({ where: { id: bob } });
    expect(await store.findById(row!.id)).toBeNull();
    // Already gone: neither throws.
    await store.accept(row!.id);
    await store.delete(row!.id);
  });
});
